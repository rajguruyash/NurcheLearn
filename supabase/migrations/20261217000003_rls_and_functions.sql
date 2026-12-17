-- Row Level Security, role helpers, the two teacher RPCs and the progress view.

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and is_active);
$$;
create function public.is_active_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'teacher' and is_active);
$$;

alter table public.profiles            enable row level security;
alter table public.training_modules    enable row level security;
alter table public.module_resources    enable row level security;
alter table public.module_assignments  enable row level security;
alter table public.completion_notes    enable row level security;

-- profiles: everyone reads their own row; admins read and edit all. Nobody inserts or
-- deletes from the client (rows come from the auth trigger / service role), and teachers
-- have no update policy, so a teacher can never change their own role.
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_admin_update on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- training_modules: admins manage; a teacher reads only modules assigned to them.
create policy modules_select on public.training_modules for select to authenticated
  using (public.is_admin() or (public.is_active_teacher() and exists (
    select 1 from public.module_assignments a
    where a.module_id = training_modules.id and a.teacher_id = auth.uid())));
create policy modules_admin_insert on public.training_modules for insert to authenticated
  with check (public.is_admin());
create policy modules_admin_update on public.training_modules for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy modules_admin_delete on public.training_modules for delete to authenticated
  using (public.is_admin());

create policy resources_select on public.module_resources for select to authenticated
  using (public.is_admin() or (public.is_active_teacher() and exists (
    select 1 from public.module_assignments a
    where a.module_id = module_resources.module_id and a.teacher_id = auth.uid())));
create policy resources_admin_write on public.module_resources for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- module_assignments: teachers read their own and change nothing directly
-- (they use start_assignment / complete_assignment). Admins can unassign unfinished work.
create policy assignments_select on public.module_assignments for select to authenticated
  using (public.is_admin() or (teacher_id = auth.uid() and public.is_active_teacher()));
create policy assignments_admin_insert on public.module_assignments for insert to authenticated
  with check (public.is_admin());
create policy assignments_admin_update on public.module_assignments for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy assignments_admin_delete on public.module_assignments for delete to authenticated
  using (public.is_admin() and status <> 'completed');

-- completion_notes: read-only from the client. Rows are written only by complete_assignment().
create policy notes_select on public.completion_notes for select to authenticated
  using (public.is_admin() or (teacher_id = auth.uid() and public.is_active_teacher()));

-- ------------------------------------------------------------- teacher RPCs
-- Teacher opens a module: Pending -> In Progress. No-op if already started.
create function public.start_assignment(p_assignment_id uuid) returns public.module_assignments
language plpgsql security definer set search_path = '' as $$
declare v_row public.module_assignments;
begin
  if not public.is_active_teacher() then
    raise exception 'Only active teachers can start training.' using errcode = 'P0001';
  end if;
  update public.module_assignments
     set status = 'in_progress', started_at = coalesce(started_at, now())
   where id = p_assignment_id and teacher_id = auth.uid() and status = 'pending'
   returning * into v_row;
  if v_row.id is null then
    select * into v_row from public.module_assignments
     where id = p_assignment_id and teacher_id = auth.uid();
    if v_row.id is null then
      raise exception 'This module is not assigned to you.' using errcode = 'P0001';
    end if;
  end if;
  return v_row;
end;
$$;

-- Teacher completes a module. One transaction: validate -> store note -> mark completed.
create function public.complete_assignment(p_assignment_id uuid, p_note text) returns public.completion_notes
language plpgsql security definer set search_path = '' as $$
declare
  v_note text := public.trim_text(coalesce(p_note, ''));
  v_assignment public.module_assignments;
  v_result public.completion_notes;
begin
  if not public.is_active_teacher() then
    raise exception 'Only active teachers can complete training.' using errcode = 'P0001';
  end if;
  if v_note = '' then
    raise exception 'A completion note is required.' using errcode = 'P0001';
  end if;
  if length(v_note) > 5000 then
    raise exception 'The completion note is too long (5000 characters maximum).' using errcode = 'P0001';
  end if;
  select * into v_assignment from public.module_assignments
   where id = p_assignment_id and teacher_id = auth.uid() for update;
  if v_assignment.id is null then
    raise exception 'This module is not assigned to you.' using errcode = 'P0001';
  end if;
  if v_assignment.status = 'completed' then
    raise exception 'This module is already completed.' using errcode = 'P0001';
  end if;
  insert into public.completion_notes (assignment_id, teacher_id, note)
  values (p_assignment_id, auth.uid(), v_note) returning * into v_result;
  update public.module_assignments
     set status = 'completed', completed_at = v_result.submitted_at,
         started_at = coalesce(started_at, v_result.submitted_at)
   where id = p_assignment_id;
  return v_result;
end;
$$;

-- ------------------------------------------------------------ progress view
-- One row per teacher. Runs with the caller's rights, so RLS still applies.
-- "pending" means not completed yet (pending + in progress). 0 assignments -> 0 %.
create view public.teacher_progress with (security_invoker = true) as
select
  p.id as teacher_id,
  p.full_name,
  p.email,
  p.phone,
  p.is_active,
  p.created_at,
  count(a.id)::int                                              as total_assigned,
  (count(a.id) filter (where a.status = 'completed'))::int      as completed,
  (count(a.id) filter (where a.status <> 'completed'))::int     as pending,
  (count(a.id) filter (where a.status = 'in_progress'))::int    as in_progress,
  (count(a.id) filter (where a.status <> 'completed' and a.due_date < (now() at time zone 'Asia/Kolkata')::date))::int as overdue,
  case when count(a.id) = 0 then 0
       else round(100.0 * count(a.id) filter (where a.status = 'completed') / count(a.id))::int
  end as completion_percent
from public.profiles p
left join public.module_assignments a on a.teacher_id = p.id
where p.role = 'teacher'
group by p.id;

-- ------------------------------------------------------------------ grants
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon, public;
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant execute on function public.is_admin(), public.is_active_teacher(), public.is_blank(text), public.trim_text(text),
  public.start_assignment(uuid), public.complete_assignment(uuid, text) to authenticated;
grant execute on all functions in schema public to service_role;
