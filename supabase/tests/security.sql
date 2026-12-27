\set ON_ERROR_STOP on
\set A '\'11111111-1111-4111-8111-111111111111\''
\set B '\'22222222-2222-4222-8222-222222222222\''
insert into auth.users values (:A,'a@example.com'),(:B,'b@example.com');
create schema t; grant usage on schema t to public;
create function t.as_user(u uuid) returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claims', json_build_object('sub',u)::text, false); end $$;
create function t.fails(q text, want text, label text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then
    if sqlstate = want or sqlerrm = want then raise notice 'ok   %', label; return; end if;
    raise exception 'WRONG ERROR % (% %)', label, sqlstate, sqlerrm; end;
  raise exception 'NOT BLOCKED %', label; end $$;
create function t.is(got anyelement, want anyelement, label text) returns void language plpgsql as $$ begin
  if got is distinct from want then raise exception 'FAILED % got % want %', label, got, want; end if;
  raise notice 'ok   %', label; end $$;

set role authenticated; select t.as_user(:A);
insert into items (name, paid_cents) values ('Jacket', 800);
insert into storage.objects (bucket_id,name) values ('photos','11111111-1111-4111-8111-111111111111/x.jpg');
select t.is((select count(*) from items), 1::bigint, 'owner sees own item');
select t.fails($$insert into items (name,paid_cents,user_id) values ('x',1,'22222222-2222-4222-8222-222222222222')$$,'42501','cannot create items for someone else');
select t.fails($$update items set user_id='22222222-2222-4222-8222-222222222222'$$,'42501','cannot give an item to someone else');
select t.fails($$insert into items (name,paid_cents) values ('  ',1)$$,'23514','empty name refused');
select t.fails($$insert into items (name,paid_cents) values ('x',-5)$$,'23514','negative price refused');
select t.fails($$update items set sale_cents=100$$,'23514','half-finished sale refused');
select t.fails($$update items set photo_path='22222222-2222-4222-8222-222222222222/33333333-3333-4333-8333-333333333333.jpg'$$,'23514','cannot point to another user photo');
select t.fails($$insert into subscriptions values ('11111111-1111-4111-8111-111111111111','2099-01-01',now())$$,'42501','cannot give myself a paid plan');
select t.fails($$select apply_subscription('11111111-1111-4111-8111-111111111111','2099-01-01',now())$$,'42501','cannot call the payment function');
select t.fails($$delete from activity$$,'42501','cannot erase the history');
select t.fails($$select private.log_activity()$$,'42501','private functions closed');
select t.fails($$truncate items$$,'42501','cannot truncate');

select t.as_user(:B);
select t.is((select count(*) from items), 0::bigint, 'other user sees nothing');
select t.is((select count(*) from activity), 0::bigint, 'other user sees no history');
select t.is((select count(*) from storage.objects), 0::bigint, 'other user sees no photos');
select t.fails($$insert into storage.objects (bucket_id,name) values ('photos','11111111-1111-4111-8111-111111111111/y.jpg')$$,'42501','cannot upload into another folder');
update items set name='hacked'; delete from items; delete from storage.objects;
reset role;
select t.is((select name from items), 'Jacket', 'other user could not change or delete');
select t.is((select count(*) from storage.objects), 1::bigint, 'other user could not delete photos');

set role anon; select set_config('request.jwt.claims','',false);
select t.fails('select * from items','42501','visitor without login cannot read items');
select t.fails('select * from subscriptions','42501','visitor cannot read plans');
select t.fails('select delete_my_account()','42501','visitor cannot call delete');
reset role;

set role authenticated; select t.as_user(:B);
insert into items (name,paid_cents) select 'i'||g,100 from generate_series(1,20) g;
select t.fails($$insert into items (name,paid_cents) values ('21',1)$$,'free_limit','free plan stops at 20');
update items set sold_on=current_date,platform='vinted',sale_cents=500,fee_cents=0,ship_cents=0 where name='i1';
insert into items (name,paid_cents) values ('i21',100);
select t.fails($$update items set sold_on=null,platform=null,sale_cents=null,fee_cents=null,ship_cents=null where name='i1'$$,'free_limit','cannot pass the limit by undoing a sale');
reset role; set role service_role;
select apply_subscription(:B, now()+interval '30 days', '2026-01-02');
select apply_subscription(:B, now()-interval '1 day', '2026-01-01');
select apply_subscription('99999999-9999-4999-8999-999999999999', now(), now());
reset role;
select t.is((select paid_until>now() from subscriptions), true, 'old payment event ignored, unknown user ignored');
set role authenticated; select t.as_user(:B);
insert into items (name,paid_cents) values ('i22',100);
select t.is((select count(*) from items where sold_on is null), 21::bigint, 'paid plan has no limit');
reset role; set role service_role; select apply_subscription(:B, now()-interval '1 second', '2026-01-03'); reset role;
set role authenticated; select t.as_user(:B);
select t.fails($$insert into items (name,paid_cents) values ('i23',1)$$,'free_limit','limit returns when plan ends');
update items set name='still editable' where name='i22';
select delete_my_account();
reset role;
select t.is((select count(*) from items), 1::bigint, 'deleting an account removes only its data');
select t.is((select count(*) from auth.users), 1::bigint, 'the other account is untouched');
select t.is((select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and relkind='r' and not relrowsecurity), 0::bigint, 'every table has row security');
