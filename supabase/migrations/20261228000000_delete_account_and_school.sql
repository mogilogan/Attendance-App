-- Lets people delete their account, and admins delete their school.

create function public.delete_school(p_school bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin(p_school) then
    raise exception 'Only an admin can delete the school.';
  end if;
  delete from public.schools where id = p_school;
end;
$$;

-- Schools where the person is alone go with the account. A school that others
-- still use needs another admin first, or has to be deleted by itself.
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_school text;
begin
  if v_user is null then raise exception 'Sign in first.'; end if;

  -- Wait for anyone joining or changing roles in these schools at the same time.
  perform 1 from public.schools s
  join public.members m on m.school_id = s.id
  where m.user_id = v_user and m.role = 'admin'
  order by s.id for update of s;

  select s.name into v_school from public.schools s
  join public.members m on m.school_id = s.id
  where m.user_id = v_user and m.role = 'admin'
    and exists (
      select 1 from public.members o where o.school_id = s.id and o.user_id <> v_user
    )
    and not exists (
      select 1 from public.members o
      where o.school_id = s.id and o.user_id <> v_user and o.role = 'admin'
    )
  limit 1;
  if found then
    raise exception 'You are the only admin of %. Make someone else an admin, or delete the school first.', v_school;
  end if;

  delete from public.schools s
  where exists (
    select 1 from public.members m
    where m.school_id = s.id and m.user_id = v_user and m.role = 'admin'
  )
  and not exists (
    select 1 from public.members o where o.school_id = s.id and o.user_id <> v_user
  );
  delete from auth.users where id = v_user;
end;
$$;

revoke all on function public.delete_school(bigint), public.delete_account() from public, anon;
grant execute on function public.delete_school(bigint), public.delete_account() to authenticated;
