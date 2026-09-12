"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getStoreContext } from "@/lib/services/store-context";
import { AppError, toFriendlyMessage } from "@/lib/utils/errors";
import type { InventoryMovement } from "@/lib/types/database";

export async function listMovementsForProduct(productId: string): Promise<InventoryMovement[]> {
  await getStoreContext();
  const supabase = createClient();

  const { data, error } = await supabase
    .from("inventory_movements")
    .select("*")
    .eq("product_id", productId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) throw new AppError(toFriendlyMessage(error));
  return data ?? [];
}

export async function stockIn(
  productId: string,
  qty: number
): Promise<{ ok: true; newStock: number } | { ok: false; error: string }> {
  try {
    const { storeId } = await getStoreContext();
    const supabase = createClient();

    if (qty <= 0) throw new AppError("Enter a quantity greater than zero.", "invalid_input");

    const { data, error } = await supabase.rpc("stock_in", {
      p_store_id: storeId,
      p_product_id: productId,
      p_qty: qty,
    });

    if (error) throw new AppError(toFriendlyMessage(error));

    revalidatePath("/inventory");
    revalidatePath("/dashboard");
    return { ok: true, newStock: data as number };
  } catch (error) {
    return { ok: false, error: toFriendlyMessage(error) };
  }
}
