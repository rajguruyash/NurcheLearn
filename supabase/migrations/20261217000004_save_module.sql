-- Atomic create/update of a module together with its resource links.
-- SECURITY INVOKER: Row Level Security applies, so only admins can use it successfully.
create function public.save_module(
  p_id uuid, p_title text, p_description text, p_content text, p_resources jsonb
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid := p_id;
begin
  if not public.is_admin() then
    raise exception 'Only admins can manage training modules.' using errcode = 'P0001';
  end if;
  if v_id is null then
    insert into public.training_modules (title, description, content, created_by)
    values (public.trim_text(p_title), public.trim_text(p_description), public.trim_text(p_content), auth.uid())
    returning id into v_id;
  else
    update public.training_modules
       set title = public.trim_text(p_title), description = public.trim_text(p_description), content = public.trim_text(p_content)
     where id = v_id;
    if not found then
      raise exception 'Module not found.' using errcode = 'P0001';
    end if;
  end if;
  delete from public.module_resources where module_id = v_id;
  insert into public.module_resources (module_id, title, url, resource_type, position)
  select v_id, public.trim_text(r ->> 'title'), public.trim_text(r ->> 'url'), (r ->> 'resource_type')::public.resource_type, (ord - 1)::int
  from jsonb_array_elements(coalesce(p_resources, '[]'::jsonb)) with ordinality as t(r, ord);
  return v_id;
end;
$$;
revoke all on function public.save_module(uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.save_module(uuid, text, text, text, jsonb) to authenticated, service_role;
