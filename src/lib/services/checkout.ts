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
}

export interface CheckoutResult {
  sale: Sale;
  items: SaleItem[];
}

// idempotencyKey should be generated once on the client when the receipt
// preview opens, and reused across retries so a flaky connection can never
// create two sales for the same checkout attempt.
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
