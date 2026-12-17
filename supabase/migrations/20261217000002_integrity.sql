-- Integrity triggers: the rules that must hold no matter which client writes.

-- New assignments: only for active teachers, only for active modules, always start as pending.
create function public.check_assignment_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'pending' or new.completed_at is not null then
    raise exception 'A new assignment must start as pending.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.profiles where id = new.teacher_id and role = 'teacher' and is_active) then
    raise exception 'Modules can only be assigned to active teachers.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.training_modules where id = new.module_id and status = 'active') then
    raise exception 'Archived modules cannot be assigned.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger module_assignments_before_insert before insert on public.module_assignments
  for each row execute function public.check_assignment_insert();

-- Status changes: Completed needs a note on file, and Completed is final.
-- teacher_id / module_id never change after the assignment is made.
create function public.check_assignment_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.teacher_id <> old.teacher_id or new.module_id <> old.module_id then
    raise exception 'An assignment cannot be moved to another teacher or module.' using errcode = 'P0001';
  end if;
  if old.status = 'completed' and (new.status <> 'completed' or new.completed_at is distinct from old.completed_at) then
    raise exception 'A completed assignment cannot be changed.' using errcode = 'P0001';
  end if;
  if new.status = 'completed' and old.status <> 'completed'
     and not exists (select 1 from public.completion_notes where assignment_id = new.id) then
    raise exception 'A completion note is required before a module can be completed.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger module_assignments_before_update before update on public.module_assignments
  for each row execute function public.check_assignment_update();

-- A note must belong to an assignment of the same teacher, and is never edited.
create function public.check_completion_note() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    raise exception 'Completion notes cannot be edited.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.module_assignments where id = new.assignment_id and teacher_id = new.teacher_id) then
    raise exception 'This module is not assigned to you.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger completion_notes_before_write before insert or update on public.completion_notes
  for each row execute function public.check_completion_note();
