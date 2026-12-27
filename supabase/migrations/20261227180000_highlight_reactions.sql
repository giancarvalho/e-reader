-- Reactions to a highlight itself, next to the reactions to replies. A row is about exactly one of the two, and
-- everything else (who may read and write, the derived id, the sync cursor) stays as it was.
alter table public.reactions
  alter column comment_id drop not null,
  add column annotation_id uuid,
  add constraint reactions_one_target check (num_nonnulls(comment_id, annotation_id) = 1),
  add foreign key (annotation_id, group_id, book_id)
    references public.annotations(id, group_id, book_id) on delete cascade,
  add unique (annotation_id, author_id, emoji);

grant insert (annotation_id), update (annotation_id) on public.reactions to authenticated;

drop policy reactions_add on public.reactions;
create policy reactions_add on public.reactions for insert to authenticated
with check (
  private.has_membership(group_id) and author_id = (select auth.uid())
  and (
    exists (
      select 1 from public.comments c
      where c.id = reactions.comment_id and c.group_id = reactions.group_id
        and c.book_id = reactions.book_id and c.deleted_at is null
    )
    or exists (
      select 1 from public.annotations a
      where a.id = reactions.annotation_id and a.group_id = reactions.group_id
        and a.book_id = reactions.book_id and a.deleted_at is null
    )
  )
);

-- The id of a highlight reaction is derived the same way, from the highlight instead of the reply.
create or replace function private.stamp_reaction()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.id <> private.reaction_id(coalesce(new.comment_id, new.annotation_id), new.author_id, new.emoji) then
      raise check_violation using message = 'A reaction id must come from its reply, author and emoji';
    end if;
  else
    if (new.id, new.comment_id, new.annotation_id, new.group_id, new.book_id, new.author_id, new.emoji)
      is distinct from (old.id, old.comment_id, old.annotation_id, old.group_id, old.book_id, old.author_id, old.emoji) then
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
