-- Schools, their people, rosters and attendance.
-- Every row belongs to one school. Row level security keeps schools apart:
--   admin        everything in their own school
--   teacher, cr  reads the school's setup, and works only with assigned classes

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Tables ---------------------------------------------------------------------

create table public.schools (
  id bigint generated always as identity primary key,
  name text not null check (length(trim(name)) between 1 and 120),
  created_at timestamptz not null default now()
);

create table public.members (
  school_id bigint not null references public.schools on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  role text not null check (role in ('admin', 'teacher', 'cr')),
  created_at timestamptz not null default now(),
  primary key (school_id, user_id)
);
create index members_user_idx on public.members (user_id);

create table public.classes (
  id bigint generated always as identity primary key,
  school_id bigint not null references public.schools on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  unique (school_id, id)
);
create unique index classes_name_idx on public.classes (school_id, lower(trim(name)));

create table public.class_staff (
  school_id bigint not null,
  class_id bigint not null,
  user_id uuid not null,
  primary key (class_id, user_id),
  foreign key (school_id, class_id) references public.classes (school_id, id) on delete cascade,
  foreign key (school_id, user_id) references public.members (school_id, user_id) on delete cascade
);
create index class_staff_member_idx on public.class_staff (school_id, user_id);

create table public.subjects (
  id bigint generated always as identity primary key,
  school_id bigint not null references public.schools on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  unique (school_id, id)
);
create unique index subjects_name_idx on public.subjects (school_id, lower(trim(name)));

create table public.terms (
  id bigint generated always as identity primary key,
  school_id bigint not null references public.schools on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (school_id, id)
);
create unique index terms_name_idx on public.terms (school_id, lower(trim(name)));

create table public.students (
  id bigint generated always as identity primary key,
  school_id bigint not null references public.schools on delete cascade,
  class_id bigint not null,
  name text not null check (length(trim(name)) between 1 and 120),
  student_code text check (length(trim(student_code)) between 1 and 60),
  active boolean not null default true,
  foreign key (school_id, class_id) references public.classes (school_id, id)
);
create index students_class_idx on public.students (school_id, class_id);
create unique index students_code_idx on public.students (school_id, lower(trim(student_code)));

-- One row per class, subject and day keeps storage small. `marks` maps a student
-- id to p (present), a (absent), l (late) or e (excused). Students without a mark
-- are not counted for that session.
create table public.sessions (
  id bigint generated always as identity primary key,
  school_id bigint not null references public.schools on delete cascade,
  class_id bigint not null,
  term_id bigint not null,
  subject_id bigint not null,
  date date not null,
  marks jsonb not null,
  version integer not null default 1,
  updated_by uuid references auth.users on delete set null,
  updated_at timestamptz not null default now(),
  unique (class_id, term_id, subject_id, date),
  foreign key (school_id, class_id) references public.classes (school_id, id),
  foreign key (school_id, term_id) references public.terms (school_id, id),
  foreign key (school_id, subject_id) references public.subjects (school_id, id)
);
create index sessions_school_idx on public.sessions (school_id);

create table public.invites (
  code text primary key default upper(left(replace(gen_random_uuid()::text, '-', ''), 12)),
  school_id bigint not null references public.schools on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  role text not null check (role in ('admin', 'teacher', 'cr')),
  class_ids bigint[] not null default '{}',
  expires_at timestamptz not null default now() + interval '7 days'
);
create index invites_school_idx on public.invites (school_id);

-- Access helpers -------------------------------------------------------------
-- These run as their owner so that policies do not recurse into each other.

create function private.is_member(p_school bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.school_id = p_school and m.user_id = (select auth.uid())
  );
$$;

create function private.is_admin(p_school bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.school_id = p_school and m.user_id = (select auth.uid()) and m.role = 'admin'
  );
$$;

create function private.can_use_class(p_school bigint, p_class bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin(p_school) or exists (
    select 1 from public.class_staff s
    where s.school_id = p_school and s.class_id = p_class and s.user_id = (select auth.uid())
  );
$$;

-- A school must keep at least one admin, unless the school or account is deleted.
create function private.keep_an_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin') then
    perform 1 from public.schools where id = old.school_id for update;
    if found
      and exists (select 1 from auth.users where id = old.user_id)
      and not exists (
        select 1 from public.members
        where school_id = old.school_id and role = 'admin' and user_id <> old.user_id
      )
    then
      raise exception 'A school needs at least one admin.';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger keep_an_admin before update or delete on public.members
for each row execute function private.keep_an_admin();

revoke all on all functions in schema private from public;
grant execute on function
  private.is_member(bigint), private.is_admin(bigint), private.can_use_class(bigint, bigint)
to authenticated;

-- Row level security ---------------------------------------------------------

alter table public.schools enable row level security;
alter table public.members enable row level security;
alter table public.classes enable row level security;
alter table public.class_staff enable row level security;
alter table public.subjects enable row level security;
alter table public.terms enable row level security;
alter table public.students enable row level security;
alter table public.sessions enable row level security;
alter table public.invites enable row level security;

revoke all on
  public.schools, public.members, public.classes, public.class_staff, public.subjects,
  public.terms, public.students, public.sessions, public.invites
from anon, authenticated;

grant select on
  public.schools, public.members, public.classes, public.class_staff, public.subjects,
  public.terms, public.students, public.sessions, public.invites
to authenticated;
grant update (name) on public.schools to authenticated;
grant update (name, role), delete on public.members to authenticated;
grant insert (school_id, name), update (name), delete on public.classes to authenticated;
grant insert, delete on public.class_staff to authenticated;
grant insert (school_id, name), update (name), delete on public.subjects to authenticated;
grant insert (school_id, name), update (name, closed_at), delete on public.terms to authenticated;
grant insert (school_id, class_id, name, student_code),
  update (class_id, name, student_code, active), delete on public.students to authenticated;
grant delete on public.invites to authenticated;

create policy "members read their school" on public.schools
  for select to authenticated using (private.is_member(id));
create policy "admins rename their school" on public.schools
  for update to authenticated using (private.is_admin(id)) with check (private.is_admin(id));

create policy "people read themselves, admins read everyone" on public.members
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin(school_id));
create policy "admins change members" on public.members
  for update to authenticated
  using (private.is_admin(school_id)) with check (private.is_admin(school_id));
create policy "admins remove members, people can leave" on public.members
  for delete to authenticated
  using (user_id = (select auth.uid()) or private.is_admin(school_id));

create policy "staff read their classes" on public.classes
  for select to authenticated using (private.can_use_class(school_id, id));
create policy "admins add classes" on public.classes
  for insert to authenticated with check (private.is_admin(school_id));
create policy "admins change classes" on public.classes
  for update to authenticated
  using (private.is_admin(school_id)) with check (private.is_admin(school_id));
create policy "admins delete classes" on public.classes
  for delete to authenticated using (private.is_admin(school_id));

create policy "people read their assignments" on public.class_staff
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin(school_id));
create policy "admins assign staff" on public.class_staff
  for insert to authenticated with check (private.is_admin(school_id));
create policy "admins unassign staff" on public.class_staff
  for delete to authenticated using (private.is_admin(school_id));

create policy "members read subjects" on public.subjects
  for select to authenticated using (private.is_member(school_id));
create policy "admins add subjects" on public.subjects
  for insert to authenticated with check (private.is_admin(school_id));
create policy "admins change subjects" on public.subjects
  for update to authenticated
  using (private.is_admin(school_id)) with check (private.is_admin(school_id));
create policy "admins delete subjects" on public.subjects
  for delete to authenticated using (private.is_admin(school_id));

create policy "members read terms" on public.terms
  for select to authenticated using (private.is_member(school_id));
create policy "admins add terms" on public.terms
  for insert to authenticated with check (private.is_admin(school_id));
create policy "admins change terms" on public.terms
  for update to authenticated
  using (private.is_admin(school_id)) with check (private.is_admin(school_id));
create policy "admins delete terms" on public.terms
  for delete to authenticated using (private.is_admin(school_id));

create policy "staff read students in their classes" on public.students
  for select to authenticated using (private.can_use_class(school_id, class_id));
create policy "admins add students" on public.students
  for insert to authenticated with check (private.is_admin(school_id));
create policy "admins change students" on public.students
  for update to authenticated
  using (private.is_admin(school_id)) with check (private.is_admin(school_id));
create policy "admins delete students" on public.students
  for delete to authenticated using (private.is_admin(school_id));

-- Sessions are written only through save_session.
create policy "staff read sessions of their classes" on public.sessions
  for select to authenticated using (private.can_use_class(school_id, class_id));

create policy "admins read invites" on public.invites
  for select to authenticated using (private.is_admin(school_id));
create policy "admins cancel invites" on public.invites
  for delete to authenticated using (private.is_admin(school_id));

-- Actions the app calls ------------------------------------------------------

create function public.create_school(p_school_name text, p_admin_name text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_school bigint;
begin
  if v_user is null then raise exception 'Sign in first.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  if (select count(*) from public.members where user_id = v_user and role = 'admin') >= 5 then
    raise exception 'An account can run at most 5 schools.';
  end if;
  insert into public.schools (name) values (trim(p_school_name)) returning id into v_school;
  insert into public.members (school_id, user_id, name, role)
  values (v_school, v_user, trim(p_admin_name), 'admin');
  return v_school;
end;
$$;

-- Returns a single-use code that the admin shares with the person.
create function public.create_invite(
  p_school bigint, p_name text, p_role text, p_class_ids bigint[] default '{}'
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_code text;
begin
  if not private.is_admin(p_school) then raise exception 'Only an admin can invite people.'; end if;
  if exists (
    select 1 from unnest(p_class_ids) as c(id)
    where not exists (select 1 from public.classes k where k.id = c.id and k.school_id = p_school)
  ) then
    raise exception 'Choose classes from this school.';
  end if;
  insert into public.invites (school_id, name, role, class_ids)
  values (p_school, trim(p_name), p_role, coalesce(p_class_ids, '{}'))
  returning code into v_code;
  return v_code;
end;
$$;

create function public.redeem_invite(p_code text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_invite public.invites;
begin
  if v_user is null then raise exception 'Sign in first.'; end if;
  delete from public.invites
  where code = upper(trim(p_code)) and expires_at > now()
  returning * into v_invite;
  if not found then raise exception 'This invite code is not valid or has expired.'; end if;
  if exists (
    select 1 from public.members where school_id = v_invite.school_id and user_id = v_user
  ) then
    raise exception 'You already belong to this school.';
  end if;
  insert into public.members (school_id, user_id, name, role)
  values (v_invite.school_id, v_user, v_invite.name, v_invite.role);
  insert into public.class_staff (school_id, class_id, user_id)
  select k.school_id, k.id, v_user from public.classes k
  where k.school_id = v_invite.school_id and k.id = any (v_invite.class_ids);
  return v_invite.school_id;
end;
$$;

-- p_expected_version is the version the phone last saw, or 0 for a new session.
-- If someone else saved in between, this fails instead of overwriting their work.
-- Repeating a save that already succeeded is safe, so offline phones can retry.
create function public.save_session(
  p_class bigint, p_term bigint, p_subject bigint, p_date date, p_marks jsonb,
  p_expected_version integer default 0
) returns public.sessions
language plpgsql security definer set search_path = '' as $$
declare
  v_school bigint;
  v_closed timestamptz;
  v_old public.sessions;
  v_saved public.sessions;
begin
  select school_id into v_school from public.classes where id = p_class;
  if v_school is null or not private.can_use_class(v_school, p_class) then
    raise exception 'You are not assigned to this class.';
  end if;

  select closed_at into v_closed from public.terms
  where id = p_term and school_id = v_school for share;
  if not found then raise exception 'Choose a term from this school.'; end if;
  if v_closed is not null then raise exception 'This term is closed.'; end if;
  if not exists (
    select 1 from public.subjects where id = p_subject and school_id = v_school
  ) then
    raise exception 'Choose a subject from this school.';
  end if;
  -- One day of slack covers time zones ahead of the server.
  if p_date is null or p_date > current_date + 1 then
    raise exception 'Attendance cannot be saved for a future date.';
  end if;
  if p_marks is null or jsonb_typeof(p_marks) <> 'object' or p_marks = '{}'::jsonb then
    raise exception 'Mark at least one student.';
  end if;

  select * into v_old from public.sessions
  where class_id = p_class and term_id = p_term and subject_id = p_subject and date = p_date
  for update;

  if exists (
    select 1 from jsonb_each_text(p_marks) as m(student, mark)
    where m.mark is null or m.mark not in ('p', 'a', 'l', 'e')
      or not (
        coalesce(v_old.marks ? m.student, false)
        or exists (
          select 1 from public.students s where s.id::text = m.student and s.class_id = p_class
        )
      )
  ) then
    raise exception 'The marks include an unknown student or status.';
  end if;

  if v_old.id is null then
    if coalesce(p_expected_version, 0) <> 0 then
      raise exception 'This session no longer exists.' using errcode = 'PT409';
    end if;
    insert into public.sessions
      (school_id, class_id, term_id, subject_id, date, marks, updated_by)
    values (v_school, p_class, p_term, p_subject, p_date, p_marks, auth.uid())
    on conflict (class_id, term_id, subject_id, date) do nothing
    returning * into v_saved;
    if v_saved.id is null then
      raise exception 'Someone else changed this session.' using errcode = 'PT409';
    end if;
    return v_saved;
  end if;

  if v_old.updated_by = auth.uid() and v_old.marks @> p_marks then return v_old; end if;
  if v_old.version is distinct from p_expected_version then
    raise exception 'Someone else changed this session.' using errcode = 'PT409';
  end if;

  -- Merging keeps the marks of students who have since left the class.
  update public.sessions
  set marks = v_old.marks || p_marks, version = v_old.version + 1,
      updated_by = auth.uid(), updated_at = now()
  where id = v_old.id
  returning * into v_saved;
  return v_saved;
end;
$$;

revoke all on function
  public.create_school(text, text),
  public.create_invite(bigint, text, text, bigint[]),
  public.redeem_invite(text),
  public.save_session(bigint, bigint, bigint, date, jsonb, integer)
from public, anon;
grant execute on function
  public.create_school(text, text),
  public.create_invite(bigint, text, text, bigint[]),
  public.redeem_invite(text),
  public.save_session(bigint, bigint, bigint, date, jsonb, integer)
to authenticated;
