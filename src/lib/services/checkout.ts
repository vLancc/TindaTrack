"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getStoreContext } from "@/lib/services/store-context";
import { AppError, toFriendlyMessage } from "@/lib/utils/errors";
import type { Sale, SaleItem } from "@/lib/types/database";

export interface CartLine {
  productId: string;
  name: string;
  unitPrice: number;
  qty: number;
  /** Per-unit add-on selected for UTANG only. Cash checkout ignores this. */
  utangAddon?: 1 | 2;
}

export interface CheckoutResult {
  sale: Sale;
  items: SaleItem[];
}

export async function checkoutCashSale(
  cart: CartLine[],
  cashReceived: number,
  idempotencyKey: string
): Promise<{ ok: true; result: CheckoutResult } | { ok: false; error: string }> {
  try {
    const { storeId } = await getStoreContext();
    const supabase = createClient();

    if (cart.length === 0) throw new AppError("Your cart is empty.", "empty_cart");

    const { data: saleId, error } = await supabase.rpc("checkout_cash_sale", {
      p_store_id: storeId,
      p_cart: cart.map((line) => ({ product_id: line.productId, qty: line.qty })),
      p_cash_received: cashReceived,
      p_idempotency_key: idempotencyKey,
    });

    if (error) throw new AppError(toFriendlyMessage(error));
    if (!saleId) throw new AppError("Checkout did not return a sale.");

    const [{ data: sale, error: saleErr }, { data: items, error: itemsErr }] = await Promise.all([
      supabase.from("sales").select("*").eq("id", saleId).single(),
      supabase.from("sale_items").select("*").eq("sale_id", saleId),
    ]);

    if (saleErr || !sale) throw new AppError("Sale was recorded but could not be loaded.");
    if (itemsErr) throw new AppError("Sale was recorded but items could not be loaded.");

    revalidatePath("/dashboard");
    revalidatePath("/inventory");
    revalidatePath("/history");

    return { ok: true, result: { sale, items: items ?? [] } };
  } catch (error) {
    return { ok: false, error: toFriendlyMessage(error) };
  }
}

/** Owner-only UTANG checkout. The database RPC validates ownership, prices,
 * add-on values, stock, and records sale + inventory + ledger atomically. */
export async function checkoutUtangSale(
  cart: CartLine[],
  customerId: string,
  idempotencyKey: string
): Promise<{ ok: true; result: CheckoutResult } | { ok: false; error: string }> {
  try {
    const { storeId, role } = await getStoreContext();
    if (role !== "owner") throw new AppError("Only the store owner can create utang sales.");

    if (cart.length === 0) throw new AppError("Your cart is empty.", "empty_cart");
    if (!customerId) throw new AppError("Select a customer.");
    if (cart.some((line) => line.utangAddon !== 1 && line.utangAddon !== 2)) {
      throw new AppError("Choose a ₱1 or ₱2 add-on for every product.");
    }

    const supabase = createClient();
    const { data: saleId, error } = await supabase.rpc("checkout_utang_sale" as never, {
      p_store_id: storeId,
      p_customer_id: customerId,
      p_cart: cart.map((line) => ({
        product_id: line.productId,
        qty: line.qty,
        utang_addon: line.utangAddon,
      })),
      p_idempotency_key: idempotencyKey,
    } as never);

    if (error) throw new AppError(toFriendlyMessage(error));
    if (!saleId) throw new AppError("Utang checkout did not return a sale.");

    const [{ data: sale, error: saleErr }, { data: items, error: itemsErr }] = await Promise.all([
      supabase.from("sales").select("*").eq("id", saleId).single(),
      supabase.from("sale_items").select("*").eq("sale_id", saleId),
    ]);

    if (saleErr || !sale) throw new AppError("Utang was recorded but the sale could not be loaded.");
    if (itemsErr) throw new AppError("Utang was recorded but its items could not be loaded.");

    revalidatePath("/dashboard");
    revalidatePath("/inventory");
    revalidatePath("/history");
    revalidatePath("/customers");
    revalidatePath(`/customers/${customerId}`);

    return { ok: true, result: { sale, items: items ?? [] } };
  } catch (error) {
    return { ok: false, error: toFriendlyMessage(error) };
  }
}
