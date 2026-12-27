-- Money is stored in whole cents. Every table is locked down first, then opened column by column.

create table public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  category text not null default 'ropa' check (category in ('ropa', 'zapatos', 'movil', 'casa', 'bolso', 'otro')),
  paid_cents integer not null check (paid_cents between 0 and 10000000),
  bought_from text not null default '' check (char_length(bought_from) <= 80),
  place text not null default '' check (char_length(place) <= 80),
  bought_on date not null default current_date,
  photo_path text check (photo_path is null or photo_path ~ ('^' || user_id::text || '/[0-9a-f-]{36}\.jpg$')),
  sold_on date,
  platform text check (platform in ('wallapop', 'vinted', 'other')),
  sale_cents integer check (sale_cents between 1 and 10000000),
  fee_cents integer check (fee_cents between 0 and 10000000),
  ship_cents integer check (ship_cents between 0 and 10000000),
  created_at timestamptz not null default now(),
  constraint sale_is_complete check (
    num_nonnulls(sold_on, platform, sale_cents, fee_cents, ship_cents) in (0, 5)
  ),
  constraint sold_after_bought check (sold_on is null or sold_on >= bought_on)
);
create index items_user_idx on public.items (user_id, created_at desc);

-- Only the server writes here, so nobody can give themselves a paid plan.
create table public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  paid_until timestamptz not null,
  last_event_at timestamptz not null
);

-- History of important changes. Users can read their own, and cannot edit it.
create table public.activity (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  action text not null,
  item_name text not null,
  at timestamptz not null default now()
);
create index activity_user_idx on public.activity (user_id, at desc);

alter table public.items enable row level security;
alter table public.subscriptions enable row level security;
alter table public.activity enable row level security;

revoke all on public.items, public.subscriptions, public.activity from anon, authenticated;
grant select, delete on public.items to authenticated;
grant insert (id, name, category, paid_cents, bought_from, place, bought_on, photo_path) on public.items to authenticated;
grant update (name, category, paid_cents, bought_from, place, bought_on, photo_path,
  sold_on, platform, sale_cents, fee_cents, ship_cents) on public.items to authenticated;
grant select on public.subscriptions, public.activity to authenticated;

create policy "read own items" on public.items for select to authenticated using (user_id = (select auth.uid()));
create policy "add own items" on public.items for insert to authenticated with check (user_id = (select auth.uid()));
create policy "change own items" on public.items for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete own items" on public.items for delete to authenticated using (user_id = (select auth.uid()));
create policy "read own plan" on public.subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy "read own activity" on public.activity for select to authenticated using (user_id = (select auth.uid()));

-- Functions that need more power than the user live in a schema the API does not expose.
create schema private;
revoke all on schema private from public, anon, authenticated;

create function private.enforce_free_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.sold_on is not null or (tg_op = 'UPDATE' and old.sold_on is null) then
    return new;
  end if;
  -- One at a time per user, so many requests at once cannot pass the limit.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  if exists (select 1 from public.subscriptions s where s.user_id = new.user_id and s.paid_until > now()) then
    return new;
  end if;
  if (select count(*) from public.items i where i.user_id = new.user_id and i.sold_on is null and i.id <> new.id) >= 20 then
    raise exception 'free_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger enforce_free_limit before insert or update on public.items
  for each row execute function private.enforce_free_limit();

create function private.log_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.items := case when tg_op = 'DELETE' then old else new end;
begin
  -- When an account is being deleted, its items go too and there is nobody to log for.
  if not exists (select 1 from auth.users u where u.id = r.user_id) then return null; end if;
  insert into public.activity (user_id, action, item_name) values (r.user_id,
    case when tg_op = 'INSERT' then 'added' when tg_op = 'DELETE' then 'deleted'
         when old.sold_on is null and new.sold_on is not null then 'sold'
         when old.sold_on is not null and new.sold_on is null then 'unsold' else 'changed' end, r.name);
  return null;
end $$;
create trigger log_activity after insert or update or delete on public.items
  for each row execute function private.log_activity();
revoke all on all functions in schema private from public, anon, authenticated;

-- A user can delete their own account and nothing else.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Called only by the payment webhook. Old or repeated events are ignored.
create function public.apply_subscription(p_user uuid, p_paid_until timestamptz, p_event_at timestamptz) returns void
language sql security definer set search_path = '' as $$
  insert into public.subscriptions (user_id, paid_until, last_event_at)
  select u.id, p_paid_until, p_event_at from auth.users u where u.id = p_user
  on conflict (user_id) do update
    set paid_until = excluded.paid_until, last_event_at = excluded.last_event_at
    where public.subscriptions.last_event_at < excluded.last_event_at;
$$;
revoke all on function public.apply_subscription(uuid, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.apply_subscription(uuid, timestamptz, timestamptz) to service_role;

-- Photos: private, JPEG only, 2 MB at most, one folder per user.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2097152, array['image/jpeg']);
create policy "read own photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "add own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
