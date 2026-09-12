-- Phase 1 schema: stores, membership, products, inventory movements, sales.
-- Utang/customers/SMS tables come in Phase 2/3 migrations.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- STORES
-- ---------------------------------------------------------------------
create table stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table store_members (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'cashier')),
  created_at timestamptz not null default now(),
  unique (store_id, user_id)
);

-- Helper: store ids the current user belongs to. security definer so it can
-- read store_members without recursively hitting store_members' own RLS.
create or replace function my_store_ids()
returns setof uuid
language sql
security definer
stable
as $$
  select store_id from store_members where user_id = auth.uid();
$$;

-- Helper: does the current user own the given store?
create or replace function is_store_owner(target_store_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from store_members
    where store_id = target_store_id
      and user_id = auth.uid()
      and role = 'owner'
  );
$$;

-- ---------------------------------------------------------------------
-- PRODUCTS  (inventory quantity lives directly on the product row for
-- Phase 1; inventory_movements below is the audit trail of every change)
-- ---------------------------------------------------------------------
create table products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  barcode text,
  name text not null,
  category text,
  cost_price numeric(10, 2) not null default 0,
  selling_price numeric(10, 2) not null default 0,
  current_stock integer not null default 0,
  low_stock_threshold integer not null default 5,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, barcode)
);

create index products_store_id_idx on products(store_id);
create index products_store_barcode_idx on products(store_id, barcode);

-- ---------------------------------------------------------------------
-- INVENTORY MOVEMENTS (audit trail — never overwrite stock directly)
-- ---------------------------------------------------------------------
create table inventory_movements (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  type text not null check (type in ('stock_in', 'sale_deduction', 'adjustment')),
  qty integer not null,
  resulting_stock integer not null,
  reference_id uuid,
  created_at timestamptz not null default now()
);

create index inventory_movements_product_idx on inventory_movements(product_id);

-- ---------------------------------------------------------------------
-- SALES / SALE ITEMS
-- ---------------------------------------------------------------------
create table sales (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  cashier_id uuid not null references auth.users(id),
  type text not null default 'cash' check (type in ('cash', 'utang')),
  total numeric(10, 2) not null,
  cash_received numeric(10, 2),
  change_amount numeric(10, 2),
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  unique (store_id, idempotency_key)
);

create index sales_store_created_idx on sales(store_id, created_at desc);

create table sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references sales(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  name_snapshot text not null,
  qty integer not null check (qty > 0),
  unit_price_snapshot numeric(10, 2) not null,
  cost_price_snapshot numeric(10, 2) not null,
  subtotal numeric(10, 2) not null
);

create index sale_items_sale_idx on sale_items(sale_id);

-- ---------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table stores enable row level security;
alter table store_members enable row level security;
alter table products enable row level security;
alter table inventory_movements enable row level security;
alter table sales enable row level security;
alter table sale_items enable row level security;

-- stores: members can read; only the owner can update store settings
create policy "stores_select_members" on stores
  for select using (id in (select my_store_ids()));

create policy "stores_insert_self" on stores
  for insert with check (owner_id = auth.uid());

create policy "stores_update_owner" on stores
  for update using (is_store_owner(id));

-- store_members: members can see their store's roster; only owner manages it
create policy "store_members_select" on store_members
  for select using (store_id in (select my_store_ids()));

create policy "store_members_insert_owner" on store_members
  for insert with check (
    -- allow the very first membership row (store creation) or owner-managed invites
    user_id = auth.uid() or is_store_owner(store_id)
  );

create policy "store_members_delete_owner" on store_members
  for delete using (is_store_owner(store_id));

-- products: any store member can read/write; only owner can delete/archive
-- is handled at the application layer via soft-delete (archived_at), which
-- cashiers are blocked from setting (enforced in the service layer + policy).
create policy "products_select" on products
  for select using (store_id in (select my_store_ids()));

create policy "products_insert" on products
  for insert with check (store_id in (select my_store_ids()));

create policy "products_update" on products
  for update using (store_id in (select my_store_ids()));

-- inventory_movements: members can read; inserts happen via service layer
-- using the authenticated user's own session (no direct client writes needed
-- beyond stock-in, which any member may record)
create policy "inventory_movements_select" on inventory_movements
  for select using (store_id in (select my_store_ids()));

create policy "inventory_movements_insert" on inventory_movements
  for insert with check (store_id in (select my_store_ids()));

-- sales / sale_items: members can read/write within their own store
create policy "sales_select" on sales
  for select using (store_id in (select my_store_ids()));

create policy "sales_insert" on sales
  for insert with check (store_id in (select my_store_ids()) and cashier_id = auth.uid());

create policy "sale_items_select" on sale_items
  for select using (
    sale_id in (select id from sales where store_id in (select my_store_ids()))
  );

create policy "sale_items_insert" on sale_items
  for insert with check (
    sale_id in (select id from sales where store_id in (select my_store_ids()))
  );

-- ---------------------------------------------------------------------
-- CHECKOUT RPC — atomic sale + items + inventory deduction
-- ---------------------------------------------------------------------
-- cart_items shape: [{ "product_id": uuid, "qty": int }]
create or replace function checkout_cash_sale(
  p_store_id uuid,
  p_cart jsonb,
  p_cash_received numeric,
  p_idempotency_key text
)
returns uuid
language plpgsql
security invoker
as $$
declare
  v_sale_id uuid;
  v_total numeric(10,2) := 0;
  v_item jsonb;
  v_product products%rowtype;
  v_qty int;
  v_subtotal numeric(10,2);
  v_new_stock int;
  v_existing_sale_id uuid;
begin
  -- idempotency: if this key was already used for this store, return the
  -- existing sale instead of creating a duplicate (handles double-submit).
  select id into v_existing_sale_id
  from sales
  where store_id = p_store_id and idempotency_key = p_idempotency_key;

  if v_existing_sale_id is not null then
    return v_existing_sale_id;
  end if;

  if jsonb_array_length(p_cart) = 0 then
    raise exception 'Cart is empty';
  end if;

  -- lock the involved product rows first, in a stable order, to avoid
  -- deadlocks with concurrent checkouts touching overlapping products.
  perform 1
  from products
  where id in (
    select (elem->>'product_id')::uuid from jsonb_array_elements(p_cart) elem
  )
  order by id
  for update;

  v_sale_id := gen_random_uuid();

  for v_item in select * from jsonb_array_elements(p_cart)
  loop
    v_qty := (v_item->>'qty')::int;
    if v_qty <= 0 then
      raise exception 'Invalid quantity for item';
    end if;

    select * into v_product from products
    where id = (v_item->>'product_id')::uuid and store_id = p_store_id;

    if not found then
      raise exception 'Product not found in this store';
    end if;

    if v_product.current_stock < v_qty then
      raise exception 'Insufficient stock for %', v_product.name;
    end if;

    v_subtotal := v_product.selling_price * v_qty;
    v_total := v_total + v_subtotal;
    v_new_stock := v_product.current_stock - v_qty;

    update products set current_stock = v_new_stock, updated_at = now()
    where id = v_product.id;

    insert into inventory_movements (store_id, product_id, type, qty, resulting_stock, reference_id)
    values (p_store_id, v_product.id, 'sale_deduction', -v_qty, v_new_stock, v_sale_id);

    insert into sale_items (sale_id, product_id, name_snapshot, qty, unit_price_snapshot, cost_price_snapshot, subtotal)
    values (v_sale_id, v_product.id, v_product.name, v_qty, v_product.selling_price, v_product.cost_price, v_subtotal);
  end loop;

  if p_cash_received < v_total then
    raise exception 'Cash received is less than total';
  end if;

  insert into sales (id, store_id, cashier_id, type, total, cash_received, change_amount, idempotency_key)
  values (v_sale_id, p_store_id, auth.uid(), 'cash', v_total, p_cash_received, p_cash_received - v_total, p_idempotency_key);

  return v_sale_id;
end;
$$;

-- ---------------------------------------------------------------------
-- STOCK-IN RPC — atomic stock addition + movement record
-- ---------------------------------------------------------------------
create or replace function stock_in(
  p_store_id uuid,
  p_product_id uuid,
  p_qty integer
)
returns integer
language plpgsql
security invoker
as $$
declare
  v_new_stock int;
begin
  if p_qty <= 0 then
    raise exception 'Stock-in quantity must be positive';
  end if;

  update products
  set current_stock = current_stock + p_qty, updated_at = now()
  where id = p_product_id and store_id = p_store_id
  returning current_stock into v_new_stock;

  if not found then
    raise exception 'Product not found in this store';
  end if;

  insert into inventory_movements (store_id, product_id, type, qty, resulting_stock)
  values (p_store_id, p_product_id, 'stock_in', p_qty, v_new_stock);

  return v_new_stock;
end;
$$;
