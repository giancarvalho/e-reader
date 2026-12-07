-- Emoji reactions to a reply. A reaction is one row per (reply, person, emoji). Which emojis the app offers is a
-- client list; the database only checks that the value is a short, non-blank token, so growing the list needs no
-- migration. Removing a reaction marks `deleted_at`, and reacting again with the same emoji revives the same row.
alter table public.comments add unique (id, group_id, book_id);

create table public.reactions (
  id uuid primary key,
  comment_id uuid not null,
  group_id uuid not null,
  book_id text not null,
  author_id uuid not null references auth.users(id),
  emoji text not null check (char_length(emoji) between 1 and 16 and emoji !~ '[[:space:][:cntrl:]]'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (comment_id, group_id, book_id) references public.comments(id, group_id, book_id) on delete cascade,
  unique (comment_id, author_id, emoji)
);

create index reactions_book_cursor_idx on public.reactions (group_id, book_id, updated_at, id);
create index reactions_comment_idx on public.reactions (comment_id);

alter table public.reactions enable row level security;
revoke all on public.reactions from anon, authenticated;
grant select on public.reactions to authenticated;
grant insert (id, comment_id, group_id, book_id, author_id, emoji, deleted_at),
  update (id, comment_id, group_id, book_id, author_id, emoji, deleted_at)
on public.reactions to authenticated;

create policy reactions_read on public.reactions for select to authenticated
using (private.has_membership(group_id));

create policy reactions_add on public.reactions for insert to authenticated
with check (
  private.has_membership(group_id) and author_id = (select auth.uid())
  and exists (
    select 1 from public.comments c
    where c.id = comment_id and c.group_id = reactions.group_id
      and c.book_id = reactions.book_id and c.deleted_at is null
  )
);

create policy reactions_edit on public.reactions for update to authenticated
using (private.has_membership(group_id) and author_id = (select auth.uid()))
with check (private.has_membership(group_id) and author_id = (select auth.uid()));

-- The id is derived from what the row is about, so the same person reacting twice to the same reply with the same
-- emoji (two devices, or a retry) always targets one row and never collides with the unique constraint. The client
-- computes it the same way: the first 128 bits of SHA-256("<comment>:<author>:<emoji>"), written as a UUID.
create function private.reaction_id(target_comment uuid, target_author uuid, target_emoji text)
returns uuid
language sql immutable
set search_path = ''
as $$
  select (
    pg_catalog.substr(h, 1, 8) || '-' || pg_catalog.substr(h, 9, 4) || '-' || pg_catalog.substr(h, 13, 4) || '-'
    || pg_catalog.substr(h, 17, 4) || '-' || pg_catalog.substr(h, 21, 12)
  )::uuid
  from (
    select pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to(target_comment::text || ':' || target_author::text || ':' || target_emoji, 'UTF8')),
      'hex'
    ) as h
  ) hashed;
$$;

revoke all on function private.reaction_id(uuid, uuid, text) from public;

create function private.stamp_reaction()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.id <> private.reaction_id(new.comment_id, new.author_id, new.emoji) then
      raise check_violation using message = 'A reaction id must come from its reply, author and emoji';
    end if;
  else
    if (new.id, new.comment_id, new.group_id, new.book_id, new.author_id, new.emoji)
      is distinct from (old.id, old.comment_id, old.group_id, old.book_id, old.author_id, old.emoji) then
      raise check_violation using message = 'A reaction can only be removed or restored';
    end if;
    new.created_at := old.created_at;
    -- Sending the same state again changes nothing, so it is not announced to the other devices.
    if (new.deleted_at is not null) = (old.deleted_at is not null) then
      new.deleted_at := old.deleted_at;
      new.updated_at := old.updated_at;
      return new;
    end if;
  end if;

  insert into private.annotation_timestamps as stamps (group_id, last_stamp)
  values (new.group_id, pg_catalog.clock_timestamp())
  on conflict (group_id) do update set
    last_stamp = greatest(pg_catalog.clock_timestamp(), stamps.last_stamp + interval '1 microsecond')
  returning last_stamp into new.updated_at;

  if tg_op = 'INSERT' then
    new.created_at := new.updated_at;
  end if;
  if new.deleted_at is not null then
    new.deleted_at := new.updated_at;
  end if;
  return new;
end;
$$;

revoke all on function private.stamp_reaction() from public;
create trigger stamp_reaction before insert or update on public.reactions
for each row execute function private.stamp_reaction();

create function public.list_reaction_changes(
  target_group uuid, target_book text, after_stamp timestamptz default null,
  after_id uuid default null, page_size integer default 100
)
returns setof public.reactions
language sql stable security invoker
set search_path = ''
as $$
  select r.*
  from public.reactions r
  where r.group_id = target_group and r.book_id = target_book
    and (after_stamp is null or (r.updated_at, r.id) >
      (after_stamp, coalesce(after_id, '00000000-0000-0000-0000-000000000000'::uuid)))
  order by r.updated_at, r.id
  limit greatest(1, least(coalesce(page_size, 100), 200));
$$;

revoke all on function public.list_reaction_changes(uuid, text, timestamptz, uuid, integer)
from public, anon, authenticated;
grant execute on function public.list_reaction_changes(uuid, text, timestamptz, uuid, integer)
to authenticated;
