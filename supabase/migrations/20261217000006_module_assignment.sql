-- An optional assignment on a module: instructions, questions and links, written in the same simple text as the content.
-- Teachers answer in their completion note.
alter table public.training_modules
  add column assignment_text text check (assignment_text is null or length(assignment_text) <= 20000);

-- save_module gains a sixth argument. The old five-argument version is dropped so calls are never ambiguous.
drop function public.save_module(uuid, text, text, text, jsonb);

create function public.save_module(
  p_id uuid, p_title text, p_description text, p_content text, p_resources jsonb, p_assignment text default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid := p_id;
        v_assignment text := nullif(public.trim_text(coalesce(p_assignment, '')), '');
begin
  if not public.is_admin() then
    raise exception 'Only admins can manage training modules.' using errcode = 'P0001';
  end if;
  if v_id is null then
    insert into public.training_modules (title, description, content, assignment_text, created_by)
    values (public.trim_text(p_title), public.trim_text(p_description), public.trim_text(p_content), v_assignment, auth.uid())
    returning id into v_id;
  else
    update public.training_modules
       set title = public.trim_text(p_title), description = public.trim_text(p_description),
           content = public.trim_text(p_content), assignment_text = v_assignment
     where id = v_id;
    if not found then
      raise exception 'Module not found.' using errcode = 'P0001';
    end if;
  end if;
  delete from public.module_resources where module_id = v_id;
  insert into public.module_resources (module_id, title, url, storage_path, mime_type, size_bytes, resource_type, position)
  select v_id,
         public.trim_text(r ->> 'title'),
         nullif(public.trim_text(r ->> 'url'), ''),
         nullif(r ->> 'storage_path', ''),
         nullif(r ->> 'mime_type', ''),
         nullif(r ->> 'size_bytes', '')::int,
         (r ->> 'resource_type')::public.resource_type,
         (ord - 1)::int
  from jsonb_array_elements(coalesce(p_resources, '[]'::jsonb)) with ordinality as t(r, ord);
  return v_id;
end;
$$;
revoke all on function public.save_module(uuid, text, text, text, jsonb, text) from public, anon;
grant execute on function public.save_module(uuid, text, text, text, jsonb, text) to authenticated, service_role;
