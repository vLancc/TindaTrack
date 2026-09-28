"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getStoreContext } from "@/lib/services/store-context";
import { AppError, toFriendlyMessage } from "@/lib/utils/errors";
import type { Customer, UtangTransaction, UtangTransactionType } from "@/lib/types/database";

export type CustomerWithBalance = Customer & { balance: number };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PHONE_PATTERN = /^\+?[0-9][0-9\s\-()]{6,19}$/;

// Characters with meaning inside a PostgREST or() filter string.
function sanitizeSearchTerm(raw: string | undefined): string {
  return (raw ?? "").replace(/[,()%*\\]/g, " ").trim();
}

function validateCustomerFields(input: { name: string; phone: string; notes: string }): {
  name: string;
  phone: string | null;
  notes: string | null;
} {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const notes = input.notes.trim();

  if (!name) throw new AppError("Customer name is required.", "invalid_input");
  if (name.length > 100) throw new AppError("Name is too long (100 characters max).", "invalid_input");
  if (phone && !PHONE_PATTERN.test(phone)) {
    throw new AppError("Enter a valid phone number.", "invalid_input");
  }
  if (notes.length > 500) throw new AppError("Notes are too long (500 characters max).", "invalid_input");

  return { name, phone: phone || null, notes: notes || null };
}

// Lists the current store's customers with their balance from the
// customer_balances view. Pass `search` to filter by name or phone
// server-side. Balances are only read from the view, never computed here.
export async function listCustomers(search?: string): Promise<CustomerWithBalance[]> {
  const { storeId } = await getStoreContext();
  const supabase = createClient();

  let customersQuery = supabase
    .from("customers")
    .select("*")
    .eq("store_id", storeId)
    .order("name");

  const term = sanitizeSearchTerm(search);
  if (term) {
    customersQuery = customersQuery.or(`name.ilike.%${term}%,phone.ilike.%${term}%`);
  }

  const [customersRes, balancesRes] = await Promise.all([
    customersQuery,
    supabase.from("customer_balances").select("customer_id, balance").eq("store_id", storeId),
  ]);

  if (customersRes.error) throw new AppError(toFriendlyMessage(customersRes.error));
  if (balancesRes.error) throw new AppError(toFriendlyMessage(balancesRes.error));

  const balanceByCustomer = new Map<string, number>();
  for (const row of balancesRes.data ?? []) {
    if (row.customer_id !== null) {
      balanceByCustomer.set(row.customer_id, Number(row.balance ?? 0));
    }
  }

  return (customersRes.data ?? []).map((customer) => ({
    ...customer,
    balance: balanceByCustomer.get(customer.id) ?? 0,
  }));
}

export async function getCustomer(customerId: string): Promise<Customer | null> {
  if (!UUID_PATTERN.test(customerId)) return null;

  const { storeId } = await getStoreContext();
  const supabase = createClient();

  const { data, error } = await supabase
    .from("customers")
    .select("*")
    .eq("id", customerId)
    .eq("store_id", storeId)
    .maybeSingle();

  if (error) throw new AppError(toFriendlyMessage(error));
  return data;
}

export async function getCustomerBalance(customerId: string): Promise<number> {
  if (!UUID_PATTERN.test(customerId)) return 0;

  const { storeId } = await getStoreContext();
  const supabase = createClient();

  const { data, error } = await supabase
    .from("customer_balances")
    .select("balance")
    .eq("customer_id", customerId)
    .eq("store_id", storeId)
    .maybeSingle();

  if (error) throw new AppError(toFriendlyMessage(error));
  return Number(data?.balance ?? 0);
}

// Read-only ledger access for display. Oldest first so the UI can compute
// a running balance per row. Writing to the ledger is a later stage.
export async function listCustomerTransactions(customerId: string): Promise<UtangTransaction[]> {
  if (!UUID_PATTERN.test(customerId)) return [];

  const { storeId } = await getStoreContext();
  const supabase = createClient();

  const { data, error } = await supabase
    .from("utang_transactions")
    .select("*")
    .eq("customer_id", customerId)
    .eq("store_id", storeId)
    .order("created_at", { ascending: true });

  if (error) throw new AppError(toFriendlyMessage(error));
  return (data ?? []).map((transaction) => ({
    ...transaction,
    type: transaction.type as UtangTransactionType,
  }));
}

export interface CreateCustomerInput {
  name: string;
  phone: string;
  notes: string;
}

export async function createCustomer(
  input: CreateCustomerInput
): Promise<{ ok: true; customer: Customer } | { ok: false; error: string }> {
  try {
    const { storeId } = await getStoreContext();
    const supabase = createClient();
    const fields = validateCustomerFields(input);

    const { data, error } = await supabase
      .from("customers")
      .insert({ store_id: storeId, ...fields })
      .select()
      .single();

    if (error) throw new AppError(toFriendlyMessage(error));

    revalidatePath("/customers");
    return { ok: true, customer: data };
  } catch (error) {
    return { ok: false, error: toFriendlyMessage(error) };
  }
}

export interface UpdateCustomerInput {
  id: string;
  name: string;
  phone: string;
  notes: string;
}

export async function updateCustomer(
  input: UpdateCustomerInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { storeId } = await getStoreContext();
    const supabase = createClient();
    const fields = validateCustomerFields(input);

    // updated_at is set by the customers_set_updated_at trigger from 0002.
    const { error } = await supabase
      .from("customers")
      .update(fields)
      .eq("id", input.id)
      .eq("store_id", storeId);

    if (error) throw new AppError(toFriendlyMessage(error));

    revalidatePath("/customers");
    revalidatePath(`/customers/${input.id}`);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: toFriendlyMessage(error) };
  }
}


