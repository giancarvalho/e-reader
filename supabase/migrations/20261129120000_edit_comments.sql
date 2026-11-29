-- A reply's author may now rewrite its text. The edit gets a new server stamp so it reaches the other devices
-- (they pull by updated_at). A deleted reply stays deleted and frozen, so a late edit replayed from an
-- offline device is absorbed instead of blocking that device's outbox forever.
create or replace function private.stamp_comment()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if (new.id, new.annotation_id, new.group_id, new.book_id, new.author_id)
      is distinct from (old.id, old.annotation_id, old.group_id, old.book_id, old.author_id) then
      raise check_violation using message = 'A posted comment can only change its text or be deleted';
    end if;
    new.created_at := old.created_at;
    if old.deleted_at is not null then
      new.deleted_at := old.deleted_at;
      new.text := old.text;
    end if;
    if (new.deleted_at is not null) = (old.deleted_at is not null) and new.text = old.text then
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
  if new.deleted_at is not null and (tg_op = 'INSERT' or old.deleted_at is null) then
    new.deleted_at := new.updated_at;
  end if;
  return new;
end;
$$;
