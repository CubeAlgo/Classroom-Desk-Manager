begin;

create or replace function public.deskly_class_teachers(class_id_input uuid) returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  teacher_id uuid := public.deskly_require_teacher();
  class_owner uuid;
begin
  select c.owner_id into class_owner from public.classes c where c.id = class_id_input;
  if class_owner is null or (class_owner <> teacher_id and not exists (
    select 1 from public.deskly_class_members m where m.class_id = class_id_input and m.user_id = teacher_id
  )) then
    raise exception 'Class teacher access required' using errcode = '42501';
  end if;

  return (
    select jsonb_agg(jsonb_build_object(
      'id', u.id,
      'email', coalesce(u.email, ''),
      'name', coalesce(nullif(btrim(profile.details ->> 'full_name'), ''), nullif(btrim(profile.details ->> 'name'), '')),
      'avatarUrl', coalesce(nullif(btrim(profile.details ->> 'avatar_url'), ''), nullif(btrim(profile.details ->> 'picture'), '')),
      'role', case when u.id = class_owner then 'owner' else 'teacher' end
    ) order by (u.id = class_owner) desc, u.email, u.id)
    from auth.users u
    left join lateral (
      select i.identity_data as details
      from auth.identities i
      where i.user_id = u.id and i.provider = 'google'
        and i.identity_data -> 'email_verified' = 'true'::jsonb
      order by (lower(i.identity_data ->> 'email') = lower(u.email)) desc nulls last,
        i.last_sign_in_at desc nulls last, i.id
      limit 1
    ) profile on true
    where u.id = class_owner or exists (
      select 1 from public.deskly_class_members m where m.class_id = class_id_input and m.user_id = u.id
    )
  );
end;
$$;

commit;
