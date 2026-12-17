-- Database tests: schema, triggers, Row Level Security and the teacher/admin functions.
-- Run with `npm run test:db` (throwaway local PostgreSQL) after db-tests/00_supabase_stub.sql
-- and every migration have been applied. Results land in t.results.

create schema t;
create table t.results (id serial primary key, name text not null, ok boolean not null, detail text);

create function t.check(p_name text, p_ok boolean, p_detail text default null) returns void
language sql as $$ insert into t.results (name, ok, detail) values (p_name, coalesce(p_ok, false), p_detail) $$;

-- Switch to a role for the duration of one call. uid -> authenticated user; role 'anon' -> signed-out; neither -> superuser.
create function t.as_role(p_uid uuid, p_role text) returns void language plpgsql as $$
declare v_role text := coalesce(p_role, case when p_uid is not null then 'authenticated' end);
begin
  if p_uid is not null then perform set_config('request.jwt.claim.sub', p_uid::text, true); end if;
  if v_role is not null then execute format('set local role %I', v_role); end if;
end $$;

-- Run a statement; returns affected row count. Errors propagate.
create function t.exec(p_sql text, p_uid uuid default null, p_role text default null) returns int
language plpgsql as $$
declare n int;
begin
  perform t.as_role(p_uid, p_role);
  execute p_sql;
  get diagnostics n = row_count;
  reset role;
  return n;
end $$;

-- Run a statement; returns NULL on success or 'SQLSTATE: message' on failure.
create function t.try(p_sql text, p_uid uuid default null, p_role text default null) returns text
language plpgsql as $$
begin
  perform t.exec(p_sql, p_uid, p_role);
  return null;
exception when others then
  return sqlstate || ': ' || sqlerrm;
end $$;

-- First column of the first row, as text.
create function t.scalar(p_sql text, p_uid uuid default null, p_role text default null) returns text
language plpgsql as $$
declare v text;
begin
  perform t.as_role(p_uid, p_role);
  execute p_sql into v;
  reset role;
  return v;
end $$;

create function t.count(p_sql text, p_uid uuid default null, p_role text default null) returns bigint
language plpgsql as $$
declare n bigint;
begin
  perform t.as_role(p_uid, p_role);
  execute format('select count(*) from (%s) q', p_sql) into n;
  reset role;
  return n;
end $$;

do $tests$
declare
  adm  constant uuid := 'a0000000-0000-0000-0000-000000000001';
  t1   constant uuid := 'b0000000-0000-0000-0000-000000000001';
  t2   constant uuid := 'b0000000-0000-0000-0000-000000000002';
  t3   constant uuid := 'b0000000-0000-0000-0000-000000000003';
  sneaky constant uuid := 'd0000000-0000-0000-0000-000000000001';
  m1 uuid; m2 uuid; m3 uuid; a1 uuid; a2 uuid; r text; n bigint; k int;
  yesterday date := (now() at time zone 'Asia/Kolkata')::date - 1;
begin
  -- ------------------------------------------------------------ users and roles
  insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
    (adm, 'admin@test.example', '{"full_name":"Admin One"}', '{"role":"admin"}'),
    (t1, 't1@test.example', '{"full_name":"Teacher One","phone":"+91 90000 00001"}', '{"role":"teacher"}'),
    (t2, 't2@test.example', '{"full_name":"Teacher Two"}', '{"role":"teacher"}'),
    (t3, 't3@test.example', '{"full_name":"Teacher Three"}', '{"role":"teacher"}'),
    (sneaky, 'sneaky@test.example', '{"full_name":"Sneaky","role":"admin"}', '{}');
  perform t.check('a profile is created for every auth user', (select count(*) from public.profiles) = 5);
  perform t.check('app_metadata role admin gives an admin profile', (select role from public.profiles where id = adm) = 'admin');
  perform t.check('app_metadata role teacher gives a teacher profile', (select role from public.profiles where id = t1) = 'teacher');
  perform t.check('user_metadata.role = admin does NOT make an admin', (select role from public.profiles where id = sneaky) = 'teacher');
  perform t.check('full name and phone are copied from metadata', (select phone from public.profiles where id = t1) = '+91 90000 00001');

  -- ---------------------------------------------------- signed-out visitors (anon)
  foreach r in array array['profiles','training_modules','module_resources','module_assignments','completion_notes','teacher_progress'] loop
    perform t.check('signed-out visitor cannot read ' || r, t.try(format('select * from public.%I', r), null, 'anon') like '42501%');
  end loop;
  perform t.check('signed-out visitor cannot call complete_assignment',
    t.try(format('select public.complete_assignment(%L, %L)', gen_random_uuid(), 'x'), null, 'anon') like '42501%');

  -- ------------------------------------------------------------------- modules
  m1 := t.scalar(format('select public.save_module(null, %L, %L, %L, %L::jsonb)', 'Module A', 'Desc A', 'Content A',
    '[{"title":"Video","url":"https://youtu.be/abc","resource_type":"video"},{"title":"Doc","url":"https://drive.google.com/file/d/x/view","resource_type":"document"}]'), adm)::uuid;
  perform t.check('admin can create a module with two resource links', m1 is not null and (select count(*) from public.module_resources where module_id = m1) = 2);
  perform t.check('module is created by the admin and starts active', (select created_by from public.training_modules where id = m1) = adm and (select status from public.training_modules where id = m1) = 'active');
  perform t.check('resources keep their order', (select string_agg(title, ',' order by position) from public.module_resources where module_id = m1) = 'Video,Doc');

  r := t.try(format('select public.save_module(null, %L, %L, %L, %L::jsonb)', 'Bad Module', 'd', 'c', '[{"title":"Bad","url":"javascript:alert(1)","resource_type":"other"}]'), adm);
  perform t.check('a non-http resource link is rejected by the database', r like '23514%', r);
  perform t.check('a rejected module save leaves nothing behind (atomic)', (select count(*) from public.training_modules where title = 'Bad Module') = 0);

  r := t.try(format('select public.save_module(null, %L, %L, %L, %L::jsonb)', '   ', 'd', 'c', '[]'), adm);
  perform t.check('a blank title is rejected', r like '23514%', r);
  r := t.try(format('select public.save_module(null, %L, %L, %L, %L::jsonb)', E'\n\t', 'd', 'c', '[]'), adm);
  perform t.check('a title of only newlines and tabs is rejected', r like '23514%', r);
  r := t.try(format('select public.save_module(null, %L, %L, %L, %L::jsonb)', 't', 'd', '  ', '[]'), adm);
  perform t.check('blank content is rejected', r like '23514%', r);

  perform t.scalar(format('select public.save_module(%L, %L, %L, %L, %L::jsonb)', m1, 'Module A v2', 'Desc A', 'Content A v2',
    '[{"title":"Only link","url":"https://example.com/a.pdf","resource_type":"document"}]'), adm);
  perform t.check('editing a module replaces its resources', (select title from public.training_modules where id = m1) = 'Module A v2' and (select count(*) from public.module_resources where module_id = m1) = 1);
  r := t.try(format('select public.save_module(%L, %L, %L, %L, %L::jsonb)', gen_random_uuid(), 'x', 'y', 'z', '[]'), adm);
  perform t.check('editing a module that does not exist fails cleanly', r like 'P0001%', r);

  r := t.try(format('select public.save_module(null, %L, %L, %L, %L::jsonb)', 'hack', 'hack', 'hack', '[]'), t1);
  perform t.check('a teacher cannot create modules through save_module', r like 'P0001%', r);
  r := t.try(format('insert into public.training_modules (title, description, content) values (%L, %L, %L)', 'hack', 'hack', 'hack'), t1);
  perform t.check('a teacher cannot insert a module directly', r like '42501%', r);

  m2 := t.scalar(format('select public.save_module(null, %L, %L, %L, %L::jsonb)', 'Module B', 'Desc B', 'Content B', '[]'), adm)::uuid;
  m3 := t.scalar(format('select public.save_module(null, %L, %L, %L, %L::jsonb)', 'Module C', 'Desc C', 'Content C', '[]'), adm)::uuid;

  -- --------------------------------------------------------------- assignments
  a1 := t.scalar(format('insert into public.module_assignments (teacher_id, module_id, assigned_by) values (%L, %L, %L) returning id', t1, m1, adm), adm)::uuid;
  perform t.check('admin can assign a module (pending, dated automatically)', a1 is not null
    and (select status from public.module_assignments where id = a1) = 'pending'
    and (select assigned_at from public.module_assignments where id = a1) > now() - interval '1 minute');
  r := t.try(format('insert into public.module_assignments (teacher_id, module_id) values (%L, %L)', t1, m1), adm);
  perform t.check('a duplicate assignment is rejected (unique constraint)', r like '23505%', r);
  k := t.exec(format('insert into public.module_assignments (teacher_id, module_id) values (%L, %L) on conflict (teacher_id, module_id) do nothing', t1, m1), adm);
  perform t.check('bulk assignment skips pairs that already exist', k = 0);
  a2 := t.scalar(format('insert into public.module_assignments (teacher_id, module_id, assigned_by) values (%L, %L, %L) returning id', t2, m1, adm), adm)::uuid;
  perform t.check('the same module can go to another teacher', a2 is not null);
  perform t.exec(format('insert into public.module_assignments (teacher_id, module_id, assigned_by) values (%L, %L, %L)', t2, m2, adm), adm);

  perform t.exec(format('update public.training_modules set status = ''archived'' where id = %L', m3), adm);
  r := t.try(format('insert into public.module_assignments (teacher_id, module_id) values (%L, %L)', t1, m3), adm);
  perform t.check('an archived module cannot be assigned', r like 'P0001%', r);
  r := t.try(format('insert into public.module_assignments (teacher_id, module_id) values (%L, %L)', adm, m1), adm);
  perform t.check('a module cannot be assigned to an admin', r like 'P0001%', r);
  r := t.try(format('insert into public.module_assignments (teacher_id, module_id, status) values (%L, %L, ''completed'')', t3, m1), adm);
  perform t.check('a new assignment cannot start as completed', r is not null, r);
  r := t.try(format('insert into public.module_assignments (teacher_id, module_id) values (%L, %L)', t1, m2), t1);
  perform t.check('a teacher cannot assign a module to themselves', r like '42501%', r);

  -- --------------------------------------------------------------- teacher isolation
  perform t.check('teacher 1 sees only their own assignment', t.count('select id from public.module_assignments', t1) = 1);
  perform t.check('teacher 2 sees only their own assignments', t.count('select id from public.module_assignments', t2) = 2);
  perform t.check('teacher 1 sees only modules assigned to them', t.count('select id from public.training_modules', t1) = 1);
  perform t.check('teacher cannot read an unassigned module', t.count(format('select id from public.training_modules where id = %L', m2), t1) = 0);
  perform t.check('teacher cannot read an archived, unassigned module', t.count(format('select id from public.training_modules where id = %L', m3), t1) = 0);
  perform t.check('teacher reads the resources of their module', t.count('select id from public.module_resources', t1) = 1);
  perform t.check('teacher cannot read resources of other modules', t.count(format('select id from public.module_resources where module_id = %L', m2), t1) = 0);
  perform t.check('teacher can read only their own profile', t.count('select id from public.profiles', t1) = 1);
  perform t.check('teacher_progress shows a teacher only their own row', t.count('select teacher_id from public.teacher_progress', t1) = 1);
  perform t.check('a teacher with no assignments sees nothing', t.count('select id from public.module_assignments', t3) = 0);
  r := t.try(format('insert into public.module_resources (module_id, title, url) values (%L, ''x'', ''https://a.com'')', m1), t1);
  perform t.check('a teacher cannot add resources', r like '42501%', r);

  k := t.exec(format('update public.profiles set role = ''admin'' where id = %L', t1), t1);
  perform t.check('a teacher cannot change their own role', k = 0 and (select role from public.profiles where id = t1) = 'teacher');
  k := t.exec(format('update public.profiles set is_active = false where id = %L', t1), t1);
  perform t.check('a teacher cannot deactivate or edit their own profile', k = 0 and (select is_active from public.profiles where id = t1));
  k := t.exec(format('update public.module_assignments set status = ''completed'', completed_at = now() where id = %L', a1), t1);
  perform t.check('a teacher cannot set Completed directly', k = 0 and (select status from public.module_assignments where id = a1) = 'pending');
  r := t.try(format('insert into public.completion_notes (assignment_id, teacher_id, note) values (%L, %L, ''sneaky'')', a1, t1), t1);
  perform t.check('a teacher cannot insert a completion note directly', r like '42501%', r);
  k := t.exec(format('delete from public.module_assignments where id = %L', a1), t1);
  perform t.check('a teacher cannot delete assignments', k = 0);

  -- --------------------------------------------------------------- starting a module
  r := t.try(format('select public.start_assignment(%L)', a1), t2);
  perform t.check('a teacher cannot start someone else''s assignment', r like 'P0001%', r);
  r := t.try(format('select public.start_assignment(%L)', a1), adm);
  perform t.check('an admin cannot use start_assignment', r like 'P0001%', r);
  perform t.exec(format('select public.start_assignment(%L)', a1), t1);
  perform t.check('opening a module moves it to In progress', (select status from public.module_assignments where id = a1) = 'in_progress' and (select started_at from public.module_assignments where id = a1) is not null);
  perform t.exec(format('select public.start_assignment(%L)', a1), t1);
  perform t.check('starting twice is harmless', (select status from public.module_assignments where id = a1) = 'in_progress');

  -- --------------------------------------------------------------- completing: the note rule
  r := t.try(format('select public.complete_assignment(%L, %L)', a1, ''), t1);
  perform t.check('completion with an empty note is rejected', r like 'P0001%', r);
  r := t.try(format('select public.complete_assignment(%L, %L)', a1, E'   \n\t  '), t1);
  perform t.check('completion with a whitespace-only note is rejected', r like 'P0001%', r);
  r := t.try(format('select public.complete_assignment(%L, %L)', a1, E'\u00a0\u2003 \n\r\t\ufeff'), t1);
  perform t.check('completion with Unicode-whitespace-only text is rejected', r like 'P0001%', r);
  r := t.try(format('select public.complete_assignment(%L, NULL)', a1), t1);
  perform t.check('completion with a NULL note is rejected', r like 'P0001%', r);
  r := t.try(format('select public.complete_assignment(%L, %L)', a1, repeat('x', 5001)), t1);
  perform t.check('a note over 5000 characters is rejected', r like 'P0001%', r);
  perform t.check('nothing changed after the rejected attempts', (select status from public.module_assignments where id = a1) = 'in_progress'
    and (select completed_at from public.module_assignments where id = a1) is null
    and (select count(*) from public.completion_notes) = 0);

  r := t.try(format('update public.module_assignments set status = ''completed'', completed_at = now() where id = %L', a1));
  perform t.check('even a privileged write cannot complete without a note (trigger)', r like 'P0001%', r);
  r := t.try(format('update public.module_assignments set status = ''completed'', completed_at = now() where id = %L', a1), adm);
  perform t.check('an admin cannot complete an assignment without a note', r like 'P0001%', r);
  r := t.try(format('update public.module_assignments set status = ''completed'' where id = %L', a1));
  perform t.check('Completed without a completed_at is rejected (check constraint)', r is not null, r);

  r := t.try(format('select public.complete_assignment(%L, %L)', a1, 'Not my module'), t2);
  perform t.check('a teacher cannot complete a module assigned to someone else', r like 'P0001%', r);
  r := t.try(format('select public.complete_assignment(%L, %L)', a1, 'I have no assignments'), t3);
  perform t.check('a teacher with no assignment cannot submit a note', r like 'P0001%', r);
  r := t.try(format('select public.complete_assignment(%L, %L)', a1, 'Admins cannot do this'), adm);
  perform t.check('an admin cannot submit a teacher''s completion note', r like 'P0001%', r);
  r := t.try(format('select public.complete_assignment(%L, %L)', gen_random_uuid(), 'No such assignment'), t1);
  perform t.check('completing an assignment that does not exist fails', r like 'P0001%', r);
  r := t.try(format('insert into public.completion_notes (assignment_id, teacher_id, note) values (%L, %L, ''forged'')', a1, t2));
  perform t.check('a note cannot be stored under another teacher''s assignment (trigger)', r like 'P0001%', r);

  r := t.try(format('select public.complete_assignment(%L, %L)', a1, E'\n  I learned to ask open questions.  \t\n'), t1);
  perform t.check('completion with a valid note succeeds', r is null, r);
  perform t.check('status is Completed with a completion timestamp', (select status from public.module_assignments where id = a1) = 'completed' and (select completed_at from public.module_assignments where id = a1) is not null);
  perform t.check('the note is stored trimmed, with teacher, assignment and timestamp',
    (select note from public.completion_notes where assignment_id = a1) = 'I learned to ask open questions.'
    and (select teacher_id from public.completion_notes where assignment_id = a1) = t1
    and (select submitted_at from public.completion_notes where assignment_id = a1) is not null);
  perform t.check('completed_at equals the note''s submission time', (select completed_at from public.module_assignments where id = a1) = (select submitted_at from public.completion_notes where assignment_id = a1));
  r := t.try(format('select public.complete_assignment(%L, %L)', a1, 'Twice'), t1);
  perform t.check('a module cannot be completed twice', r like 'P0001%', r);
  r := t.try(format('update public.completion_notes set note = ''edited'' where assignment_id = %L', a1));
  perform t.check('completion notes cannot be edited', r like 'P0001%', r);
  r := t.try(format('update public.module_assignments set status = ''pending'', completed_at = null where id = %L', a1));
  perform t.check('a completed assignment cannot be reopened', r like 'P0001%', r);
  k := t.exec(format('delete from public.module_assignments where id = %L', a1), adm);
  perform t.check('an admin cannot remove a completed assignment', k = 0);

  -- --------------------------------------------------------------- who reads the note
  perform t.check('the teacher can read their own note', t.count('select id from public.completion_notes', t1) = 1);
  perform t.check('another teacher cannot read it', t.count('select id from public.completion_notes', t2) = 0);
  perform t.check('the admin can read it', t.count('select id from public.completion_notes', adm) = 1);

  -- --------------------------------------------------------------- progress view
  perform t.check('progress: 1 of 1 completed = 100 %', (select (total_assigned, completed, pending, completion_percent) from public.teacher_progress where teacher_id = t1) = row(1, 1, 0, 100));
  perform t.check('progress: 0 of 2 completed = 0 %', (select (total_assigned, completed, pending, completion_percent) from public.teacher_progress where teacher_id = t2) = row(2, 0, 2, 0));
  perform t.check('progress: nothing assigned = 0 % (no division by zero)', (select (total_assigned, completed, pending, completion_percent) from public.teacher_progress where teacher_id = t3) = row(0, 0, 0, 0));
  perform t.check('progress view lists teachers only, not admins', (select count(*) from public.teacher_progress) = 4 and not exists (select 1 from public.teacher_progress where teacher_id = adm));
  perform t.exec(format('select public.start_assignment(%L)', a2), t2);
  perform t.check('progress: in progress counts as pending and is also shown separately', (select (pending, in_progress) from public.teacher_progress where teacher_id = t2) = row(2, 1));
  perform t.exec(format('insert into public.module_assignments (teacher_id, module_id, assigned_by) values (%L, %L, %L)', t1, m2, adm));
  perform t.check('progress: 1 of 2 completed = 50 %', (select (total_assigned, completed, completion_percent) from public.teacher_progress where teacher_id = t1) = row(2, 1, 50));
  perform t.exec(format('update public.module_assignments set due_date = %L where teacher_id = %L and module_id = %L', yesterday, t1, m2));
  perform t.check('progress: unfinished work past its due date is overdue', (select overdue from public.teacher_progress where teacher_id = t1) = 1);
  perform t.exec(format('update public.module_assignments set due_date = %L where teacher_id = %L and module_id = %L', yesterday, t1, m1));
  perform t.check('progress: completed work is never overdue', (select overdue from public.teacher_progress where teacher_id = t1) = 1);
  perform t.check('the admin sees every teacher in teacher_progress', t.count('select teacher_id from public.teacher_progress', adm) = 4);
  perform t.check('the admin sees every profile', t.count('select id from public.profiles', adm) = 5);
  perform t.check('the admin sees archived modules too', t.count(format('select id from public.training_modules where id = %L', m3), adm) = 1);

  -- --------------------------------------------------------------- deactivation
  perform t.exec(format('update public.profiles set is_active = false where id = %L', t2), adm);
  perform t.check('a deactivated teacher can read nothing', t.count('select id from public.module_assignments', t2) = 0 and t.count('select id from public.training_modules', t2) = 0 and t.count('select id from public.completion_notes', t2) = 0);
  r := t.try(format('select public.complete_assignment(%L, %L)', a2, 'Should not work'), t2);
  perform t.check('a deactivated teacher cannot complete modules', r like 'P0001%', r);
  r := t.try(format('insert into public.module_assignments (teacher_id, module_id) values (%L, %L)', t2, m3), adm);
  perform t.check('modules cannot be assigned to an inactive teacher', r like 'P0001%', r);
  perform t.exec(format('update public.profiles set is_active = true where id = %L', t2), adm);
  perform t.check('reactivating restores access', t.count('select id from public.module_assignments', t2) = 2);

  -- --------------------------------------------------------------- unassign / delete rules
  k := t.exec(format('delete from public.module_assignments where id = %L', a2), adm);
  perform t.check('an admin can remove an unfinished assignment', k = 1);
  r := t.try(format('delete from public.training_modules where id = %L', m1), adm);
  perform t.check('a module with assignments cannot be deleted (archive instead)', r like '23001%' or r like '23503%', r);
  k := t.exec(format('delete from public.training_modules where id = %L', m3), adm);
  perform t.check('a module with no assignments can be deleted', k = 1);
  k := t.exec(format('delete from public.training_modules where id = %L', m2), t1);
  perform t.check('a teacher cannot delete modules', k = 0);

  -- --------------------------------------------------------------- cascades
  delete from auth.users where id = t1;
  perform t.check('deleting a user removes their profile, assignments and notes',
    (select count(*) from public.profiles where id = t1) = 0
    and (select count(*) from public.module_assignments where teacher_id = t1) = 0
    and (select count(*) from public.completion_notes where teacher_id = t1) = 0);

  -- --------------------------------------------------------------- admin-only writes
  k := t.exec(format('update public.profiles set full_name = ''Renamed'' where id = %L', t3), adm);
  perform t.check('an admin can edit a teacher profile', k = 1 and (select full_name from public.profiles where id = t3) = 'Renamed');
  r := t.try(format('insert into public.profiles (id, full_name, email) values (%L, ''x'', ''x@y.z'')', gen_random_uuid()), adm);
  perform t.check('profiles cannot be inserted from the client, even by an admin', r is not null, r);

  -- --------------------------------------------------------------- uploaded files on a module
  declare mf text; fp text := 'modules/123e4567-e89b-42d3-a456-426614174000/slides.pdf';
  begin
    mf := t.scalar(format('select public.save_module(null, %L, %L, %L, %L::jsonb)', 'With files', 'd', 'c',
      format('[{"title":"Slides","storage_path":%s,"mime_type":"application/pdf","size_bytes":1000,"resource_type":"document"},{"title":"Video","url":"https://youtu.be/x","resource_type":"video"}]', to_json(fp))), adm);
    perform t.check('a module can hold an uploaded file next to a link',
      (select count(*) from public.module_resources where module_id = mf::uuid) = 2
      and (select count(*) from public.module_resources where module_id = mf::uuid and storage_path = fp and url is null) = 1);
    r := t.try(format('select public.save_module(null, %L, %L, %L, %L::jsonb)', 'Bad path', 'd', 'c',
      '[{"title":"X","storage_path":"../other/secret.pdf","resource_type":"document"}]'), adm);
    perform t.check('a file path outside modules/<id>/ is refused', r is not null, r);
    r := t.try(format('select public.save_module(null, %L, %L, %L, %L::jsonb)', 'Both', 'd', 'c',
      format('[{"title":"X","url":"https://a.b","storage_path":%s,"resource_type":"document"}]', to_json(fp))), adm);
    perform t.check('a resource cannot be both a link and a file', r is not null, r);
    r := t.try(format('select public.save_module(null, %L, %L, %L, %L::jsonb)', 'Neither', 'd', 'c', '[{"title":"X","resource_type":"document"}]'), adm);
    perform t.check('a resource must be a link or a file', r is not null, r);
    r := t.try(format('select public.save_module(null, %L, %L, %L, %L::jsonb)', 'Image', 'd', 'c',
      format('[{"title":"Pic","storage_path":%s,"resource_type":"image"}]', to_json(replace(fp, 'slides.pdf', 'pic.png')))), adm);
    perform t.check('an image resource can be saved', r is null, r);
  end;

  -- --------------------------------------------------------------- module assignment text
  declare ma text;
  begin
    ma := t.scalar(format('select public.save_module(null, %L, %L, %L, %L::jsonb, %L)', 'With task', 'd', 'c', '[]', E'  ## Task\n1. Why?  '), adm);
    perform t.check('a module can carry an assignment, trimmed', (select assignment_text from public.training_modules where id = ma::uuid) = E'## Task\n1. Why?');
    ma := t.scalar(format('select public.save_module(%L, %L, %L, %L, %L::jsonb, %L)', ma, 'With task', 'd', 'c', '[]', '   '), adm);
    perform t.check('a blank assignment is stored as none', (select assignment_text from public.training_modules where id = ma::uuid) is null);
    r := t.try(format('select public.save_module(null, %L, %L, %L, %L::jsonb, %L)', 'Long', 'd', 'c', '[]', repeat('x', 20001)), adm);
    perform t.check('an assignment over 20,000 characters is refused', r is not null, r);
    r := t.try(format('select public.save_module(null, %L, %L, %L, %L::jsonb, %L)', 'T', 'd', 'c', '[]', 'x'), t2);
    perform t.check('a teacher cannot save a module with an assignment', r is not null, r);
  end;
end
$tests$;
