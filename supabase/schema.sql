-- Run once in the Supabase SQL editor.
-- The table is locked (RLS on, no policies); the browser can only call the two functions below.
create extension if not exists pgcrypto with schema extensions;

create table if not exists profiles (
  name text primary key check (name ~ '^[a-z0-9][a-z0-9-]{0,38}$'),
  accounts text[] not null check (cardinality(accounts) between 1 and 50),
  key_hash text not null,
  updated_at timestamptz not null default now()
);
alter table profiles enable row level security;

create or replace function get_profile(p_name text) returns text[]
language sql security definer set search_path = public as $$
  select accounts from profiles where name = lower(p_name)
$$;

-- Creates the profile if the name is free; updates it only when p_key matches the key used at creation.
create or replace function save_profile(p_name text, p_accounts text[], p_key text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  existing text;
  hashed text := encode(digest(p_key, 'sha256'), 'hex');
begin
  if lower(p_name) !~ '^[a-z0-9][a-z0-9-]{0,38}$' then raise exception 'bad name'; end if;
  if cardinality(p_accounts) not between 1 and 50
     or exists (select 1 from unnest(p_accounts) a where a !~ '^[A-Za-z0-9][A-Za-z0-9-]{0,38}$') then
    raise exception 'bad accounts';
  end if;
  select key_hash into existing from profiles where name = lower(p_name);
  if existing is null then
    insert into profiles(name, accounts, key_hash) values (lower(p_name), p_accounts, hashed);
    return 'created';
  elsif existing = hashed then
    update profiles set accounts = p_accounts, updated_at = now() where name = lower(p_name);
    return 'updated';
  end if;
  return 'forbidden';
end $$;

grant execute on function get_profile(text), save_profile(text, text[], text) to anon;
