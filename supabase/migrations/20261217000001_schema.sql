-- Nurche Learn: core schema
-- Tables: profiles, training_modules, module_resources, module_assignments, completion_notes

create type public.user_role as enum ('admin', 'teacher');
create type public.module_status as enum ('active', 'archived');
create type public.assignment_status as enum ('pending', 'in_progress', 'completed');
create type public.resource_type as enum ('video', 'document', 'other');

-- Keeps updated_at honest on every table that has the column.
create function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Text helpers. btrim() only strips plain spaces, so a note made of newlines or tabs would pass as "not empty".
-- These treat every common Unicode whitespace character as blank (the set JavaScript's trim() removes),
-- so the database enforces the same rule as the app.
create function public.is_blank(p_text text) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select p_text is null or p_text !~ '[^\s\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]'
$$;
create function public.trim_text(p_text text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select regexp_replace(p_text, '^[\s\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+|[\s\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+$', '', 'g')
$$;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null check (not public.is_blank(full_name)),
  email       text not null check (not public.is_blank(email)),
  phone       text,
  role        public.user_role not null default 'teacher',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index profiles_email_key on public.profiles (lower(email));
create index profiles_role_idx on public.profiles (role);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- A profile row is created for every auth user. The role comes ONLY from
-- raw_app_meta_data, which only the service role can set, so a self-signup can
-- never become an admin even if public sign-ups were switched on by mistake.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, email, phone, role)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    new.email,
    nullif(btrim(new.raw_user_meta_data ->> 'phone'), ''),
    case when new.raw_app_meta_data ->> 'role' = 'admin'
         then 'admin'::public.user_role else 'teacher'::public.user_role end
  );
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------- training_modules
create table public.training_modules (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (not public.is_blank(title)),
  description text not null check (not public.is_blank(description)),
  content     text not null check (not public.is_blank(content)),
  status      public.module_status not null default 'active',
  is_demo     boolean not null default false,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index training_modules_status_idx on public.training_modules (status);
create index training_modules_created_at_idx on public.training_modules (created_at desc);
create trigger training_modules_updated_at before update on public.training_modules
  for each row execute function public.set_updated_at();

-- --------------------------------------------------------- module_resources
create table public.module_resources (
  id            uuid primary key default gen_random_uuid(),
  module_id     uuid not null references public.training_modules (id) on delete cascade,
  title         text not null check (not public.is_blank(title)),
  url           text not null check (url ~* '^https?://[^\s]+$'),
  resource_type public.resource_type not null default 'other',
  position      integer not null default 0,
  created_at    timestamptz not null default now()
);
create index module_resources_module_idx on public.module_resources (module_id, position);

-- ------------------------------------------------------ module_assignments
create table public.module_assignments (
  id           uuid primary key default gen_random_uuid(),
  teacher_id   uuid not null references public.profiles (id) on delete cascade,
  -- RESTRICT: a module that has assignments can be archived but not deleted.
  module_id    uuid not null references public.training_modules (id) on delete restrict,
  assigned_by  uuid references public.profiles (id) on delete set null,
  assigned_at  timestamptz not null default now(),
  due_date     date,
  status       public.assignment_status not null default 'pending',
  started_at   timestamptz,
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint module_assignments_teacher_module_key unique (teacher_id, module_id),
  constraint module_assignments_completed_at_matches_status
    check ((status = 'completed') = (completed_at is not null))
);
create index module_assignments_teacher_idx on public.module_assignments (teacher_id, status);
create index module_assignments_module_idx on public.module_assignments (module_id);
create index module_assignments_assigned_at_idx on public.module_assignments (assigned_at desc);
create trigger module_assignments_updated_at before update on public.module_assignments
  for each row execute function public.set_updated_at();

-- -------------------------------------------------------- completion_notes
create table public.completion_notes (
  id            uuid primary key default gen_random_uuid(),
  assignment_id uuid not null unique references public.module_assignments (id) on delete cascade,
  teacher_id    uuid not null references public.profiles (id) on delete cascade,
  note          text not null check (not public.is_blank(note) and length(note) <= 5000),
  submitted_at  timestamptz not null default now()
);
create index completion_notes_teacher_idx on public.completion_notes (teacher_id);
