-- Phase 2 Stage A: database foundation for Customers + Utang ledger.
--
-- Scope: schema, constraints, indexes, the derived balance view, and RLS
-- only. No checkout/UI/interest-calculation logic — that's later stages.
-- Does not modify 0001_phase1_init.sql or any existing table/policy/RPC.

-- ---------------------------------------------------------------------
-- CUSTOMERS
-- ---------------------------------------------------------------------
create table customers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  name text not null,
  phone text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index customers_store_id_idx on customers(store_id);
create index customers_store_name_idx on customers(store_id, name);
create index customers_store_phone_idx on customers(store_id, phone);

-- Lets (customer_id, store_id) be used as a composite FK target below —
-- the mechanism that enforces a utang_transactions row can never point at
-- a customer belonging to a different store than the transaction itself.
alter table customers add constraint customers_id_store_id_key unique (id, store_id);

-- ---------------------------------------------------------------------
-- UPDATED_AT TRIGGER
-- Phase 1 has no existing trigger pattern (products.updated_at is set
-- manually inline in application/RPC code). This is the simplest standard
-- Postgres approach, scoped only to the tables in this migration that need
-- it — it does not touch products or any Phase 1 table.
-- ---------------------------------------------------------------------
create or replace function set_phase2_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger customers_set_updated_at
before update on customers
for each row execute function set_phase2_updated_at();

-- ---------------------------------------------------------------------
-- UTANG TRANSACTIONS (the ledger — append-only, source of truth)
-- ---------------------------------------------------------------------

-- Lets (sale_id, store_id) be used as a composite FK target below, the
-- same way customers_id_store_id_key does for customer_id. This is a
-- migration-only change to the *existing* sales table (0001_phase1_init.sql
-- itself is not edited): purely additive, and trivially satisfied by every
-- existing row, since sales.id is already a primary key on its own —
-- adding store_id alongside it can never create a conflict.
alter table sales add constraint sales_id_store_id_key unique (id, store_id);

create table utang_transactions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  customer_id uuid not null,
  type text not null check (type in ('utang', 'payment', 'interest')),
  amount numeric(12, 2) not null check (amount > 0),
  sale_id uuid,
  description text,
  period_start date,
  period_end date,
  created_at timestamptz not null default now(),

  constraint utang_transactions_customer_store_fk
    foreign key (customer_id, store_id) references customers(id, store_id) on delete cascade,

  constraint utang_transactions_sale_store_fk
    foreign key (sale_id, store_id) references sales(id, store_id),

  constraint utang_transactions_interest_period_check
    check (
      (type = 'interest' and period_start is not null and period_end is not null)
      or
      (type <> 'interest' and period_start is null and period_end is null)
    )
);

create index utang_transactions_store_id_idx on utang_transactions(store_id);
create index utang_transactions_customer_id_idx on utang_transactions(customer_id);
create index utang_transactions_customer_created_idx on utang_transactions(customer_id, created_at);
create index utang_transactions_sale_id_idx on utang_transactions(sale_id);

create unique index utang_transactions_interest_period_uidx
  on utang_transactions(customer_id, period_start, period_end)
  where type = 'interest';

-- ---------------------------------------------------------------------
-- CUSTOMER BALANCES — derived, never stored. security_invoker = true
-- makes this view run with the querying user's own RLS, not the view
-- owner's, so it can never become an RLS bypass.
-- ---------------------------------------------------------------------
create view customer_balances
with (security_invoker = true)
as
select
  c.id as customer_id,
  c.store_id,
  coalesce(
    sum(
      case
        when t.type in ('utang', 'interest') then t.amount
        when t.type = 'payment' then -t.amount
        else 0
      end
    ),
    0
  )::numeric(12, 2) as balance
from customers c
left join utang_transactions t on t.customer_id = c.id
group by c.id, c.store_id;

-- ---------------------------------------------------------------------
-- INTEREST SETTINGS — store-wide default (customer_id null) or
-- per-customer override (customer_id set).
-- ---------------------------------------------------------------------
create table interest_settings (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  customer_id uuid,
  enabled boolean not null default false,
  interest_type text not null check (interest_type in ('percentage', 'fixed')),
  rate numeric(12, 2) not null check (rate >= 0),
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly')),
  grace_period_days integer not null default 0 check (grace_period_days >= 0),
  compounding boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint interest_settings_customer_store_fk
    foreign key (customer_id, store_id) references customers(id, store_id) on delete cascade
);

create unique index interest_settings_store_default_uidx
  on interest_settings(store_id)
  where customer_id is null;

create unique index interest_settings_customer_override_uidx
  on interest_settings(store_id, customer_id)
  where customer_id is not null;

create trigger interest_settings_set_updated_at
before update on interest_settings
for each row execute function set_phase2_updated_at();

-- ---------------------------------------------------------------------
-- ROW LEVEL SECURITY — same shape as every Phase 1 policy:
-- store_id in (select my_store_ids()). my_store_ids() already exists
-- from 0001_phase1_init.sql and is reused as-is.
-- ---------------------------------------------------------------------
alter table customers enable row level security;
alter table utang_transactions enable row level security;
alter table interest_settings enable row level security;

create policy "customers_select" on customers
  for select using (store_id in (select my_store_ids()));

create policy "customers_insert" on customers
  for insert with check (store_id in (select my_store_ids()));

create policy "customers_update" on customers
  for update using (store_id in (select my_store_ids()));

-- No update/delete policy on utang_transactions: with RLS enabled and no
-- matching policy, Postgres denies those operations outright, making the
-- ledger append-only at the database level.
create policy "utang_transactions_select" on utang_transactions
  for select using (store_id in (select my_store_ids()));

create policy "utang_transactions_insert" on utang_transactions
  for insert with check (store_id in (select my_store_ids()));

create policy "interest_settings_select" on interest_settings
  for select using (store_id in (select my_store_ids()));

create policy "interest_settings_insert" on interest_settings
  for insert with check (store_id in (select my_store_ids()));

create policy "interest_settings_update" on interest_settings
  for update using (store_id in (select my_store_ids()));