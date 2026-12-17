-- Files (images and documents) attached to a module, kept in a private Storage bucket.
-- The app uploads and signs links on the server with the service role; there are no Storage policies,
-- so nothing can read or write the bucket directly from a browser.
alter type public.resource_type add value if not exists 'image';

insert into storage.buckets (id, name, public, file_size_limit)
values ('module-files', 'module-files', false, 10485760)
on conflict (id) do nothing;

alter table public.module_resources
  add column storage_path text,
  add column mime_type    text,
  add column size_bytes   integer,
  alter column url drop not null;

-- A resource is either a web link or an uploaded file, never both and never neither.
alter table public.module_resources drop constraint module_resources_url_check;
alter table public.module_resources add constraint module_resources_source_check check (
  (url is not null and storage_path is null and url ~* '^https?://[^\s]+$')
  or (url is null and coalesce(storage_path ~ '^modules/[0-9a-f-]{36}/[A-Za-z0-9._-]+$', false))
);

create or replace function public.save_module(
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
