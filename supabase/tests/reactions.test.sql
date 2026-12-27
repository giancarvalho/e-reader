begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(19);

insert into auth.users(id) values ('50000000-0000-0000-0000-000000000001'),
  ('50000000-0000-0000-0000-000000000002'), ('50000000-0000-0000-0000-000000000003');
insert into public.groups(id,name) values ('50000000-0000-0000-0000-000000000010','Reaction group');
insert into public.memberships(group_id,user_id) values
  ('50000000-0000-0000-0000-000000000010','50000000-0000-0000-0000-000000000001'),
  ('50000000-0000-0000-0000-000000000010','50000000-0000-0000-0000-000000000002');
insert into public.books(group_id,id,title)
values ('50000000-0000-0000-0000-000000000010',repeat('a',64),'Reaction test');
insert into public.annotations(id,group_id,book_id,author_id,cfi,color,quote_text) values
  ('50000000-0000-0000-0000-000000000020','50000000-0000-0000-0000-000000000010',repeat('a',64),
   '50000000-0000-0000-0000-000000000001','epubcfi(/6/4)','amber','Shared quote');
insert into public.comments(id,annotation_id,group_id,book_id,author_id,text) values
  ('50000000-0000-0000-0000-000000000021','50000000-0000-0000-0000-000000000020',
   '50000000-0000-0000-0000-000000000010',repeat('a',64),'50000000-0000-0000-0000-000000000001','A reply');

-- The server-side id of a reaction, readable by the test role through a helper that is dropped with the rollback.
create function public.reaction_id_for(c uuid, a uuid, e text) returns uuid
language sql security definer as $$ select private.reaction_id(c, a, e) $$;
grant execute on function public.reaction_id_for(uuid, uuid, text) to authenticated;

set local role authenticated;
set local request.jwt.claim.sub = '50000000-0000-0000-0000-000000000002';
select lives_ok($$ insert into public.reactions(id,comment_id,group_id,book_id,author_id,emoji)
  values (public.reaction_id_for('50000000-0000-0000-0000-000000000021','50000000-0000-0000-0000-000000000002','❤️'),
  '50000000-0000-0000-0000-000000000021','50000000-0000-0000-0000-000000000010',repeat('a',64),auth.uid(),'❤️') $$,
  'a member can react to another member’s reply');
select throws_ok($$ insert into public.reactions(id,comment_id,group_id,book_id,author_id,emoji)
  values (gen_random_uuid(),'50000000-0000-0000-0000-000000000021','50000000-0000-0000-0000-000000000010',
  repeat('a',64),auth.uid(),'👍') $$, '23514',
  'A reaction id must come from its reply, author and emoji','a reaction id cannot be invented');
select throws_ok($$ insert into public.reactions(id,comment_id,group_id,book_id,author_id,emoji)
  values (public.reaction_id_for('50000000-0000-0000-0000-000000000021','50000000-0000-0000-0000-000000000001','👍'),
  '50000000-0000-0000-0000-000000000021','50000000-0000-0000-0000-000000000010',repeat('a',64),
  '50000000-0000-0000-0000-000000000001','👍') $$, '42501', null, 'nobody reacts on another person’s behalf');
select throws_ok($$ insert into public.reactions(id,comment_id,group_id,book_id,author_id,emoji)
  values (public.reaction_id_for('50000000-0000-0000-0000-000000000021','50000000-0000-0000-0000-000000000002',' '),
  '50000000-0000-0000-0000-000000000021','50000000-0000-0000-0000-000000000010',repeat('a',64),auth.uid(),' ') $$,
  '23514', null, 'a blank emoji is refused');
select throws_ok($$ update public.reactions set emoji = '😂' $$, '23514',
  'A reaction can only be removed or restored','a reaction cannot become another emoji');

select lives_ok($$ update public.reactions set deleted_at = '2000-01-01' $$, 'the author removes the reaction');
select ok((select deleted_at = updated_at and created_at < updated_at from public.reactions),
  'the server stamps the removal separately from the creation');
select lives_ok($$ update public.reactions set deleted_at = null $$, 'the same reaction can be restored');
select ok((select deleted_at is null and created_at < updated_at from public.reactions),
  'a restored reaction is announced again and keeps its row');

set local request.jwt.claim.sub = '50000000-0000-0000-0000-000000000001';
select is((select emoji from public.list_reaction_changes('50000000-0000-0000-0000-000000000010',repeat('a',64))),
  '❤️', 'another member reads the reaction');
with changed as (update public.reactions set deleted_at = now() returning 1)
select is((select count(*) from changed), 0::bigint, 'nobody removes another person’s reaction');

set local request.jwt.claim.sub = '50000000-0000-0000-0000-000000000003';
select is((select count(*) from public.list_reaction_changes('50000000-0000-0000-0000-000000000010',repeat('a',64))),
  0::bigint, 'an outsider reads nothing');
select throws_ok($$ insert into public.reactions(id,comment_id,group_id,book_id,author_id,emoji)
  values (public.reaction_id_for('50000000-0000-0000-0000-000000000021','50000000-0000-0000-0000-000000000003','👍'),
  '50000000-0000-0000-0000-000000000021','50000000-0000-0000-0000-000000000010',repeat('a',64),auth.uid(),'👍') $$,
  '42501', null, 'an outsider cannot react');

reset role;
update public.comments set deleted_at = now() where id = '50000000-0000-0000-0000-000000000021';
set local role authenticated;
set local request.jwt.claim.sub = '50000000-0000-0000-0000-000000000002';
select throws_ok($$ insert into public.reactions(id,comment_id,group_id,book_id,author_id,emoji)
  values (public.reaction_id_for('50000000-0000-0000-0000-000000000021','50000000-0000-0000-0000-000000000002','😮'),
  '50000000-0000-0000-0000-000000000021','50000000-0000-0000-0000-000000000010',repeat('a',64),auth.uid(),'😮') $$,
  '42501', null, 'nobody reacts to a deleted reply');
-- Reactions to the highlight itself.
select lives_ok($$ insert into public.reactions(id,annotation_id,group_id,book_id,author_id,emoji)
  values (public.reaction_id_for('50000000-0000-0000-0000-000000000020','50000000-0000-0000-0000-000000000002','❤️'),
  '50000000-0000-0000-0000-000000000020','50000000-0000-0000-0000-000000000010',repeat('a',64),auth.uid(),'❤️') $$, 'a member can react to another member’s highlight');
select throws_ok($$ insert into public.reactions(id,annotation_id,comment_id,group_id,book_id,author_id,emoji)
  values (public.reaction_id_for('50000000-0000-0000-0000-000000000020','50000000-0000-0000-0000-000000000002','👍'),
  '50000000-0000-0000-0000-000000000020','50000000-0000-0000-0000-000000000021','50000000-0000-0000-0000-000000000010',repeat('a',64),auth.uid(),'👍') $$,
  '23514', null, 'a reaction is about a reply or a highlight, never both');
set local request.jwt.claim.sub = '50000000-0000-0000-0000-000000000001';
select is((select count(*) from public.list_reaction_changes('50000000-0000-0000-0000-000000000010',repeat('a',64)) where annotation_id = '50000000-0000-0000-0000-000000000020'),
  1::bigint, 'another member reads the highlight reaction');
set local request.jwt.claim.sub = '50000000-0000-0000-0000-000000000003';
select throws_ok($$ insert into public.reactions(id,annotation_id,group_id,book_id,author_id,emoji)
  values (public.reaction_id_for('50000000-0000-0000-0000-000000000020','50000000-0000-0000-0000-000000000003','👍'),
  '50000000-0000-0000-0000-000000000020','50000000-0000-0000-0000-000000000010',repeat('a',64),auth.uid(),'👍') $$, '42501', null, 'an outsider cannot react to a highlight');
reset role;
update public.annotations set deleted_at = now() where id = '50000000-0000-0000-0000-000000000020';
set local role authenticated;
set local request.jwt.claim.sub = '50000000-0000-0000-0000-000000000002';
select throws_ok($$ insert into public.reactions(id,annotation_id,group_id,book_id,author_id,emoji)
  values (public.reaction_id_for('50000000-0000-0000-0000-000000000020','50000000-0000-0000-0000-000000000002','😮'),
  '50000000-0000-0000-0000-000000000020','50000000-0000-0000-0000-000000000010',repeat('a',64),auth.uid(),'😮') $$, '42501', null, 'nobody reacts to a deleted highlight');
select * from finish();
rollback;
