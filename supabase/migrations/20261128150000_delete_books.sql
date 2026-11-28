-- Deleting a book hides it and removes its files, but keeps the row: highlights, comments and reading progress
-- reference it with `on delete cascade`, so a hard delete would erase them for the whole group. Publishing the same
-- EPUB again brings the book, and everything attached to it, back.
alter table public.books add column deleted_at timestamptz;

drop policy books_read on public.books;
create policy books_read on public.books for select to authenticated
using (deleted_at is null and private.has_membership(group_id));

-- The organizer removes the files of a deleted book through the Storage API.
create policy epub_objects_delete on storage.objects for delete to authenticated
using (
  bucket_id = 'books'
  and exists (
    select 1 from public.memberships m
    where m.user_id = (select auth.uid())
      and m.role = 'organizer'
      and m.group_id::text = split_part(name, '/', 1)
  )
);

create or replace function public.publish_book(target_group uuid, book_hash text, book_title text,
  book_author text, book_language text, has_cover boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not private.has_membership(target_group, 'organizer') then
    raise insufficient_privilege;
  end if;

  perform 1 from public.groups where id = target_group for update;
  if not found or not private.has_membership(target_group, 'organizer') then
    raise insufficient_privilege;
  end if;

  if not exists (
    select 1 from storage.objects
    where bucket_id = 'books' and name = target_group::text || '/' || book_hash || '.epub'
  ) then
    raise check_violation using message = 'EPUB upload is missing';
  end if;

  if has_cover and not exists (
    select 1 from storage.objects
    where bucket_id = 'books' and name = target_group::text || '/' || book_hash || '.cover'
      and metadata ->> 'mimetype' in ('image/jpeg', 'image/png', 'image/webp', 'image/gif')
  ) then
    raise check_violation using message = 'Cover upload is missing or invalid';
  end if;

  insert into public.books (group_id, id, title, author, language, cover_path, position, is_current)
  values (
    target_group, book_hash, book_title, book_author, book_language,
    case when has_cover then target_group::text || '/' || book_hash || '.cover' end,
    coalesce((select max(b.position) + 1 from public.books b where b.group_id = target_group), 0),
    not exists (select 1 from public.books b where b.group_id = target_group and b.is_current)
  )
  on conflict (group_id, id) do update
  set deleted_at = null, title = excluded.title, author = excluded.author, language = excluded.language,
    cover_path = excluded.cover_path, position = excluded.position, is_current = excluded.is_current
  where public.books.deleted_at is not null;
end;
$$;

create or replace function public.set_current_book(target_group uuid, book_hash text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not private.has_membership(target_group, 'organizer') then
    raise insufficient_privilege;
  end if;

  perform 1 from public.groups where id = target_group for update;
  if not found or not private.has_membership(target_group, 'organizer') then
    raise insufficient_privilege;
  end if;

  if not exists (
    select 1 from public.books b where b.group_id = target_group and b.id = book_hash and b.deleted_at is null
  ) then
    raise no_data_found;
  end if;

  update public.books set is_current = false where group_id = target_group and is_current;
  update public.books set is_current = true where group_id = target_group and id = book_hash;
end;
$$;

create or replace function public.move_book(target_group uuid, book_hash text, direction integer)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  source_position integer;
  neighbor public.books%rowtype;
begin
  if not private.has_membership(target_group, 'organizer') then
    raise insufficient_privilege;
  end if;

  perform 1 from public.groups where id = target_group for update;
  if not found or not private.has_membership(target_group, 'organizer') then
    raise insufficient_privilege;
  end if;
  if direction is null or direction not in (-1, 1) then
    raise invalid_parameter_value;
  end if;

  select b.position into strict source_position
  from public.books b where b.group_id = target_group and b.id = book_hash and b.deleted_at is null;

  select b.* into neighbor from public.books b
  where b.group_id = target_group and b.deleted_at is null and
    ((direction = -1 and b.position < source_position) or (direction = 1 and b.position > source_position))
  order by case when direction = 1 then b.position else -b.position end
  limit 1;

  if found then
    update public.books set position = case when id = book_hash then neighbor.position else source_position end
    where group_id = target_group and id in (book_hash, neighbor.id);
  end if;
end;
$$;

create function public.delete_book(target_group uuid, book_hash text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not private.has_membership(target_group, 'organizer') then
    raise insufficient_privilege;
  end if;

  perform 1 from public.groups where id = target_group for update;
  if not found or not private.has_membership(target_group, 'organizer') then
    raise insufficient_privilege;
  end if;

  update public.books set deleted_at = now(), is_current = false
  where group_id = target_group and id = book_hash and deleted_at is null;
  if not found then
    raise no_data_found;
  end if;

  -- If the current book went away, the first one left on the shelf takes its place.
  if not exists (select 1 from public.books b where b.group_id = target_group and b.is_current) then
    update public.books set is_current = true
    where group_id = target_group and id = (
      select b.id from public.books b
      where b.group_id = target_group and b.deleted_at is null
      order by b.position, b.id limit 1
    );
  end if;
end;
$$;

revoke all on function public.delete_book(uuid, text) from public, anon, authenticated;
grant execute on function public.delete_book(uuid, text) to authenticated;
