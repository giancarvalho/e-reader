begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(12);

insert into auth.users(id) values ('40000000-0000-0000-0000-000000000001'),
  ('40000000-0000-0000-0000-000000000002'), ('40000000-0000-0000-0000-000000000003');
insert into public.groups(id, name) values ('40000000-0000-0000-0000-000000000010', 'Delete books test');
insert into public.memberships(group_id,user_id,role) values
  ('40000000-0000-0000-0000-000000000010','40000000-0000-0000-0000-000000000001','organizer'),
  ('40000000-0000-0000-0000-000000000010','40000000-0000-0000-0000-000000000002','member');

set local role authenticated;
set local request.jwt.claim.sub = '40000000-0000-0000-0000-000000000001';
insert into storage.objects(bucket_id,name) values
  ('books','40000000-0000-0000-0000-000000000010/' || repeat('a',64) || '.epub'),
  ('books','40000000-0000-0000-0000-000000000010/' || repeat('b',64) || '.epub');
select lives_ok($$ select public.publish_book('40000000-0000-0000-0000-000000000010',repeat(hash,64),title,null,null,false)
  from (values ('a','First'),('b','Second')) b(hash,title) $$, 'organizer publishes two books');

-- A highlight on the first book, written by the organizer.
insert into public.annotations(id,group_id,book_id,author_id,cfi,color,quote_text)
values ('40000000-0000-0000-0000-000000000020','40000000-0000-0000-0000-000000000010',repeat('a',64),
  '40000000-0000-0000-0000-000000000001','epubcfi(/6/4)','amber','Kept quote');

set local request.jwt.claim.sub = '40000000-0000-0000-0000-000000000002';
select throws_ok($$ select public.delete_book('40000000-0000-0000-0000-000000000010',repeat('a',64)) $$,
  '42501',null,'member cannot delete a book');
select is((select count(*) from public.books), 2::bigint, 'the book is still on the shelf');

set local request.jwt.claim.sub = '40000000-0000-0000-0000-000000000001';
select lives_ok($$ select public.delete_book('40000000-0000-0000-0000-000000000010',repeat('a',64)) $$,
  'organizer deletes a book');
select throws_ok($$ select public.delete_book('40000000-0000-0000-0000-000000000010',repeat('a',64)) $$,
  'P0002',null,'a deleted book cannot be deleted twice');
select is((select title from public.books where is_current), 'Second',
  'the first book left becomes the current one');
select is((select count(*) from public.books), 1::bigint, 'the deleted book leaves the shelf');
select throws_ok($$ select public.set_current_book('40000000-0000-0000-0000-000000000010',repeat('a',64)) $$,
  'P0002',null,'a deleted book cannot become current');

-- Everything attached to the book is kept.
reset role;
select is((select count(*) from public.annotations where book_id = repeat('a',64)), 1::bigint,
  'highlights of a deleted book are kept');

-- Publishing the same EPUB again restores the book. (Removing the files goes through the Storage API, which the
-- integration test covers; deleting from storage.objects by SQL is blocked by Supabase.)
set local role authenticated;
set local request.jwt.claim.sub = '40000000-0000-0000-0000-000000000001';
select lives_ok($$ select public.publish_book('40000000-0000-0000-0000-000000000010',repeat('a',64),'First again',null,null,false) $$,
  'publishing the same EPUB again brings the book back');
select is((select title from public.books where id = repeat('a',64)), 'First again', 'the restored book is on the shelf');
select is((select count(*) from public.books where is_current), 1::bigint, 'there is still exactly one current book');

select * from finish();
rollback;
