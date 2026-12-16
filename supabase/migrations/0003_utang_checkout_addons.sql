-- Phase 2 Stage E: owner-controlled per-unit utang add-ons and atomic checkout.
-- Apply this migration in Supabase after reviewing it. It is NOT auto-applied by GitHub.

alter table sale_items
  add column if not exists base_unit_price_snapshot numeric(10,2),
  add column if not exists utang_addon_snapshot numeric(10,2);

create or replace function checkout_utang_sale(
  p_store_id uuid,
  p_customer_id uuid,
  p_cart jsonb,
  p_idempotency_key text
)
returns uuid
language plpgsql
security invoker
as $$
declare
  v_sale_id uuid;
  v_existing_sale_id uuid;
  v_item jsonb;
  v_product products%rowtype;
  v_qty integer;
  v_addon numeric(10,2);
  v_base_price numeric(10,2);
  v_line_total numeric(10,2);
  v_total numeric(10,2) := 0;
  v_new_stock integer;
begin
  if not is_store_owner(p_store_id) then
    raise exception 'Only the store owner can create utang sales';
  end if;

  if p_idempotency_key is null or length(trim(p_idempotency_key)) = 0 then
    raise exception 'Checkout key is required';
  end if;

  select id into v_existing_sale_id
  from sales
  where store_id = p_store_id and idempotency_key = p_idempotency_key;

  if v_existing_sale_id is not null then
    return v_existing_sale_id;
  end if;

  if p_cart is null or jsonb_typeof(p_cart) <> 'array' or jsonb_array_length(p_cart) = 0 then
    raise exception 'Cart is empty';
  end if;

  perform 1
  from products
  where id in (select (elem->>'product_id')::uuid from jsonb_array_elements(p_cart) elem)
    and store_id = p_store_id
  order by id
  for update;

  perform 1 from customers
  where id = p_customer_id and store_id = p_store_id
  for update;

  if not found then
    raise exception 'Customer not found in this store';
  end if;

  -- Validate every item and calculate the authoritative total from current DB prices.
  for v_item in select * from jsonb_array_elements(p_cart)
  loop
    v_qty := (v_item->>'qty')::integer;
    v_addon := (v_item->>'utang_addon')::numeric;

    if v_qty is null or v_qty <= 0 then raise exception 'Invalid quantity'; end if;
    if v_addon is null or v_addon not in (1, 2) then raise exception 'Utang add-on must be ₱1 or ₱2 per unit'; end if;

    select * into v_product from products
    where id = (v_item->>'product_id')::uuid
      and store_id = p_store_id
      and archived_at is null;

    if not found then raise exception 'Product not found or archived'; end if;
    if v_product.current_stock < v_qty then raise exception 'Insufficient stock for %', v_product.name; end if;

    v_base_price := v_product.selling_price;
    v_line_total := (v_base_price + v_addon) * v_qty;
    v_total := v_total + v_line_total;
  end loop;

  v_sale_id := gen_random_uuid();

  -- Insert parent sale first to satisfy sale_items foreign key.
  insert into sales (id, store_id, cashier_id, type, total, cash_received, change_amount, idempotency_key)
  values (v_sale_id, p_store_id, auth.uid(), 'utang', v_total, null, null, p_idempotency_key);

  for v_item in select * from jsonb_array_elements(p_cart)
  loop
    v_qty := (v_item->>'qty')::integer;
    v_addon := (v_item->>'utang_addon')::numeric;

    select * into v_product from products
    where id = (v_item->>'product_id')::uuid and store_id = p_store_id and archived_at is null
    for update;

    if v_product.current_stock < v_qty then raise exception 'Insufficient stock for %', v_product.name; end if;

    v_base_price := v_product.selling_price;
    v_line_total := (v_base_price + v_addon) * v_qty;
    v_new_stock := v_product.current_stock - v_qty;

    update products set current_stock = v_new_stock, updated_at = now()
    where id = v_product.id;

    insert into inventory_movements (store_id, product_id, type, qty, resulting_stock, reference_id)
    values (p_store_id, v_product.id, 'sale_deduction', -v_qty, v_new_stock, v_sale_id);

    insert into sale_items (
      sale_id, product_id, name_snapshot, qty, unit_price_snapshot,
      cost_price_snapshot, subtotal, base_unit_price_snapshot, utang_addon_snapshot
    ) values (
      v_sale_id, v_product.id, v_product.name, v_qty, v_base_price + v_addon,
      v_product.cost_price, v_line_total, v_base_price, v_addon
    );
  end loop;

  insert into utang_transactions (store_id, customer_id, type, amount, sale_id, description)
  values (p_store_id, p_customer_id, 'utang', v_total, v_sale_id, 'POS utang checkout');

  return v_sale_id;
end;
$$;
