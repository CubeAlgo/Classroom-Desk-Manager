begin;

-- Add the columns before setting defaults so existing rows stay unowned.
-- To opt in legacy data, map the class, its students, then its constraints and
-- arrangements to the same owner in an admin transaction.
alter table public.classes add column owner_id uuid references auth.users(id);
alter table public.classes alter column owner_id set default auth.uid();
alter table public.classes add unique (id, owner_id);

do $$
declare
  planner_table text;
  existing_policy record;
begin
  foreach planner_table in array array['classes', 'students', 'constraints', 'arrangements']
  loop
    if planner_table <> 'classes' then
      execute format('alter table public.%I add column owner_id uuid', planner_table);
      execute format('alter table public.%I alter column owner_id set default auth.uid()', planner_table);
      execute format('alter table public.%I add foreign key (class_id, owner_id)
        references public.classes (id, owner_id) on delete cascade', planner_table);
    end if;

    for existing_policy in
      select policyname from pg_catalog.pg_policies
      where schemaname = 'public' and tablename = planner_table and permissive = 'PERMISSIVE'
    loop
      execute format('drop policy %I on public.%I', existing_policy.policyname, planner_table);
    end loop;

    execute format('alter table public.%I enable row level security', planner_table);
    execute format('revoke all on public.%I from public, anon, authenticated', planner_table);
    execute format('grant select, insert, delete on public.%I to authenticated', planner_table);
    execute format('create policy deskly_owner_access on public.%I for all to authenticated
      using (owner_id = (select auth.uid()) and
        (select auth.jwt() ->> ''is_anonymous'') is distinct from ''true'')', planner_table);
  end loop;
end;
$$;

grant update (name, layout, teacher_desk_position, created_at) on public.classes to authenticated;
grant update (name, visibility, behavior, sort_order, near_teacher, notes, hearing, esl, avatar, created_at)
  on public.students to authenticated;
grant update (student_a_id, student_b_id, strength, created_at) on public.constraints to authenticated;
grant update (name, score, groups_data, rotations_data, locked_ids, created_at)
  on public.arrangements to authenticated;

alter table public.students add unique (class_id, id);
alter table public.students add unique (class_id, id, owner_id);

-- Keep same-class cascades for unowned rows. Old cross-class rows can remain
-- quarantined, but the owner-aware keys prevent mapping them until repaired.
alter table public.constraints
  drop constraint constraints_student_a_id_fkey,
  drop constraint constraints_student_b_id_fkey,
  add foreign key (class_id, student_a_id) references public.students (class_id, id) on delete cascade not valid,
  add foreign key (class_id, student_b_id) references public.students (class_id, id) on delete cascade not valid,
  add foreign key (class_id, student_a_id, owner_id)
    references public.students (class_id, id, owner_id) on delete cascade,
  add foreign key (class_id, student_b_id, owner_id)
    references public.students (class_id, id, owner_id) on delete cascade;

create function public.deskly_check_arrangement_students() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.owner_id is null then return new; end if;

  if exists (
    select 1
    from (
      select seat.student_id
      from jsonb_array_elements(new.groups_data) as groups(seats)
      cross join lateral jsonb_array_elements_text(groups.seats) as seat(student_id)
      union all
      select jsonb_array_elements_text(new.locked_ids)
    ) refs
    where not exists (
      select 1 from public.students s
      where s.id = refs.student_id::uuid and s.class_id = new.class_id and s.owner_id = new.owner_id
    )
  ) then
    raise exception 'Arrangement students must belong to this class and owner' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger deskly_check_arrangement_students
before insert or update of class_id, owner_id, groups_data, locked_ids on public.arrangements
for each row execute function public.deskly_check_arrangement_students();

create table public.deskly_class_members (
  class_id uuid not null references public.classes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (class_id, user_id)
);
create index deskly_class_members_by_user on public.deskly_class_members (user_id, class_id);

create table public.deskly_class_invites (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  email text not null,
  accepted_by uuid references auth.users(id) on delete cascade
);
create index deskly_class_invites_by_class on public.deskly_class_invites (class_id);
create unique index deskly_pending_invites_by_email on public.deskly_class_invites (email, class_id)
  where accepted_by is null;

create table public.deskly_class_codes (
  code_hash bytea primary key,
  class_id uuid not null references public.classes(id) on delete cascade,
  expires_at timestamptz not null default (clock_timestamp() + interval '24 hours'),
  used_by uuid references auth.users(id) on delete cascade
);
create index deskly_class_codes_by_class on public.deskly_class_codes (class_id);

alter table public.deskly_class_members enable row level security;
alter table public.deskly_class_invites enable row level security;
alter table public.deskly_class_codes enable row level security;
revoke all on public.deskly_class_members, public.deskly_class_invites,
  public.deskly_class_codes from public, anon, authenticated, service_role;

create function public.deskly_require_teacher() returns uuid
language plpgsql stable
set search_path = ''
as $$
begin
  if auth.uid() is null or (auth.jwt() ->> 'role') is distinct from 'authenticated'
      or auth.jwt() ->> 'is_anonymous' = 'true' then
    raise exception 'Teacher sign-in required' using errcode = '42501';
  end if;
  return auth.uid();
end;
$$;

create function public.deskly_require_class_owner(target_class uuid, teacher_id uuid) returns void
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.classes c where c.id = target_class and c.owner_id = teacher_id for key share;
  if not found then
    raise exception 'Class owner access required' using errcode = '42501';
  end if;
end;
$$;

create function public.deskly_verified_google_emails(teacher_id uuid) returns setof text
language sql stable
set search_path = ''
as $$
  select lower(btrim(i.identity_data ->> 'email'))
  from auth.identities i
  where i.user_id = teacher_id and i.provider = 'google'
    and i.identity_data -> 'email_verified' = 'true'::jsonb;
$$;

create function public.deskly_class_teachers(class_id_input uuid) returns jsonb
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
    select jsonb_agg(jsonb_build_object('id', u.id, 'email', coalesce(u.email, ''),
      'role', case when u.id = class_owner then 'owner' else 'teacher' end)
      order by (u.id = class_owner) desc, u.email, u.id)
    from auth.users u
    where u.id = class_owner or exists (
      select 1 from public.deskly_class_members m where m.class_id = class_id_input and m.user_id = u.id
    )
  );
end;
$$;

create function public.deskly_invite_teacher(class_id_input uuid, email_input text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  teacher_id uuid := public.deskly_require_teacher();
  normalized_email text := lower(btrim(email_input));
begin
  perform public.deskly_require_class_owner(class_id_input, teacher_id);
  if normalized_email is null or char_length(normalized_email) > 254
      or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+$' then
    raise exception 'Enter a valid email address' using errcode = '22023';
  end if;

  insert into public.deskly_class_invites (class_id, email)
  values (class_id_input, normalized_email)
  on conflict (email, class_id) where accepted_by is null do nothing;
end;
$$;

create function public.deskly_create_class_code(class_id_input uuid) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  teacher_id uuid := public.deskly_require_teacher();
  random_uuid text;
  new_code text;
begin
  perform public.deskly_require_class_owner(class_id_input, teacher_id);
  loop
    -- Use 64 random bits from a v4 UUID, skipping its version and variant fields.
    random_uuid := gen_random_uuid()::text;
    new_code := upper(left(random_uuid, 8) || substr(random_uuid, 10, 4) || right(random_uuid, 4));
    insert into public.deskly_class_codes (code_hash, class_id)
    values (sha256(convert_to(new_code, 'UTF8')), class_id_input)
    on conflict (code_hash) do nothing;
    if found then return new_code; end if;
  end loop;
end;
$$;

create function public.deskly_join_class(code_input text) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  teacher_id uuid := public.deskly_require_teacher();
  normalized_code text := upper(btrim(code_input));
  input_hash bytea;
  target_class uuid;
begin
  if normalized_code ~ '^[0-9A-F]{16}$' then
    input_hash := sha256(convert_to(normalized_code, 'UTF8'));
    select c.id into target_class
    from public.deskly_class_codes k join public.classes c on c.id = k.class_id
    where k.code_hash = input_hash and c.owner_id <> teacher_id
      and (k.used_by = teacher_id or (k.used_by is null and k.expires_at > clock_timestamp()))
    for key share of c;
    if found then
      update public.deskly_class_codes k set used_by = teacher_id
      where k.code_hash = input_hash and k.used_by is null and k.expires_at > clock_timestamp();
      if found then
        insert into public.deskly_class_members (class_id, user_id)
        values (target_class, teacher_id) on conflict do nothing;
        return target_class;
      end if;
      if exists (
        select 1 from public.deskly_class_codes k
        join public.deskly_class_members m on m.class_id = k.class_id and m.user_id = k.used_by
        where k.code_hash = input_hash and k.used_by = teacher_id
      ) then return target_class; end if;
    end if;
  end if;

  -- The RPC client expects an error. Rejected calls roll back attempt counters.
  raise exception 'Class code unavailable' using errcode = '22023';
end;
$$;

create function public.deskly_teacher_invites() returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  teacher_id uuid := public.deskly_require_teacher();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', i.id, 'className', c.name) order by c.name, i.id)
    from public.deskly_class_invites i join public.classes c on c.id = i.class_id
    where i.accepted_by is null and c.owner_id <> teacher_id
      and i.email in (select public.deskly_verified_google_emails(teacher_id))
  ), '[]'::jsonb);
end;
$$;

create function public.deskly_accept_teacher_invite(invite_id uuid) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  teacher_id uuid := public.deskly_require_teacher();
  target_class uuid;
begin
  select c.id into target_class
  from public.deskly_class_invites i join public.classes c on c.id = i.class_id
  where i.id = invite_id and c.owner_id <> teacher_id
    and i.email in (select public.deskly_verified_google_emails(teacher_id))
  for key share of c;

  if found then
    update public.deskly_class_invites i set accepted_by = teacher_id
    where i.id = invite_id and i.accepted_by is null;
    if found then
      insert into public.deskly_class_members (class_id, user_id)
      values (target_class, teacher_id) on conflict do nothing;
      return target_class;
    end if;
    if exists (
      select 1 from public.deskly_class_invites i
      join public.deskly_class_members m on m.class_id = i.class_id and m.user_id = i.accepted_by
      where i.id = invite_id and i.accepted_by = teacher_id
    ) then return target_class; end if;
  end if;

  raise exception 'Teacher invitation unavailable' using errcode = '42501';
end;
$$;

create function public.deskly_joined_classes() returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  teacher_id uuid := public.deskly_require_teacher();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name, c.id)
    from public.deskly_class_members m join public.classes c on c.id = m.class_id
    where m.user_id = teacher_id and c.owner_id <> teacher_id
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.deskly_check_arrangement_students(), public.deskly_require_teacher(),
  public.deskly_require_class_owner(uuid, uuid), public.deskly_verified_google_emails(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.deskly_class_teachers(uuid), public.deskly_invite_teacher(uuid, text),
  public.deskly_create_class_code(uuid), public.deskly_join_class(text), public.deskly_teacher_invites(),
  public.deskly_accept_teacher_invite(uuid), public.deskly_joined_classes()
  from public, anon, authenticated, service_role;
grant execute on function public.deskly_class_teachers(uuid), public.deskly_invite_teacher(uuid, text),
  public.deskly_create_class_code(uuid), public.deskly_join_class(text), public.deskly_teacher_invites(),
  public.deskly_accept_teacher_invite(uuid), public.deskly_joined_classes() to authenticated;

commit;
