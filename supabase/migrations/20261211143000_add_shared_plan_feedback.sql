begin;

create table public.deskly_feedback_shares (
  id uuid primary key,
  snapshot text not null check (char_length(snapshot) between 1 and 12000),
  owner_digest text not null check (owner_digest ~ '^[0-9a-f]{64}$'),
  guest_digest text not null check (guest_digest ~ '^[0-9a-f]{64}$' and guest_digest <> owner_digest),
  created_at timestamptz not null default now()
);

create table public.deskly_feedback_notes (
  share_id uuid not null references public.deskly_feedback_shares on delete cascade,
  id uuid not null,
  author text not null check (char_length(author) <= 80),
  note text not null check (char_length(note) between 1 and 2000),
  created_at timestamptz not null default now(),
  primary key (share_id, id)
);

create index deskly_feedback_notes_by_date on public.deskly_feedback_notes (share_id, created_at desc);

alter table public.deskly_feedback_shares enable row level security;
alter table public.deskly_feedback_notes enable row level security;
revoke all on public.deskly_feedback_shares, public.deskly_feedback_notes from public, anon, authenticated;
grant select, insert, update on public.deskly_feedback_shares, public.deskly_feedback_notes to service_role;

create function public.deskly_create_feedback_share(
  share_id uuid, room_snapshot text, owner_hash text, guest_hash text
) returns boolean
language plpgsql
set search_path = ''
as $$
begin
  insert into public.deskly_feedback_shares (id, snapshot, owner_digest, guest_digest)
  values (share_id, room_snapshot, owner_hash, guest_hash)
  on conflict (id) do nothing;

  return exists (
    select 1 from public.deskly_feedback_shares s
    where s.id = share_id and s.snapshot = room_snapshot
      and s.owner_digest = owner_hash and s.guest_digest = guest_hash
  );
end;
$$;

create function public.deskly_read_feedback_share(
  share_id uuid, credential_hash text
) returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'role', case when s.owner_digest = credential_hash then 'owner' else 'guest' end,
    'snapshot', s.snapshot,
    'notes', case when s.owner_digest = credential_hash then coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', n.id, 'author', n.author, 'note', n.note, 'createdAt', n.created_at
      ) order by n.created_at desc, n.id)
      from public.deskly_feedback_notes n where n.share_id = s.id
    ), '[]'::jsonb) else '[]'::jsonb end
  )
  from public.deskly_feedback_shares s
  where s.id = share_id and credential_hash in (s.owner_digest, s.guest_digest);
$$;

create function public.deskly_post_feedback_note(
  target_id uuid, credential_hash text, note_id uuid, author_name text, note_text text
) returns text
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.deskly_feedback_shares s
  where s.id = target_id and s.guest_digest = credential_hash
  for update;
  if not found then return 'missing'; end if;

  if exists (select 1 from public.deskly_feedback_notes n where n.share_id = target_id and n.id = note_id) then
    if exists (
      select 1 from public.deskly_feedback_notes n
      where n.share_id = target_id and n.id = note_id and n.author = author_name and n.note = note_text
    ) then return 'saved'; end if;
    return 'conflict';
  end if;

  if (select count(*) from public.deskly_feedback_notes n where n.share_id = target_id
      and n.created_at >= now() - interval '1 minute') >= 12 then return 'limited'; end if;
  if (select count(*) from public.deskly_feedback_notes n where n.share_id = target_id) >= 500 then return 'full'; end if;

  insert into public.deskly_feedback_notes (share_id, id, author, note)
  values (target_id, note_id, author_name, note_text);
  return 'saved';
end;
$$;

revoke all on function public.deskly_create_feedback_share(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.deskly_read_feedback_share(uuid, text) from public, anon, authenticated;
revoke all on function public.deskly_post_feedback_note(uuid, text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.deskly_create_feedback_share(uuid, text, text, text) to service_role;
grant execute on function public.deskly_read_feedback_share(uuid, text) to service_role;
grant execute on function public.deskly_post_feedback_note(uuid, text, uuid, text, text) to service_role;

commit;
