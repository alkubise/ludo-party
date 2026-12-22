begin;
create table public.ludo_wallets (
  owner uuid primary key references auth.users(id) on delete cascade,
  source_guest text unique,
  revision bigint not null check (revision >= 0),
  wallet jsonb not null check (jsonb_typeof(wallet)='object' and (wallet->>'revision')::bigint=revision)
);
alter table public.ludo_wallets enable row level security;
revoke all on public.ludo_wallets from public, anon, authenticated;
grant select,insert,update on public.ludo_wallets to service_role;
commit;
