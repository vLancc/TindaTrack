"use server";

import { createClient } from "@/lib/supabase/server";
import { getStoreContext } from "@/lib/services/store-context";
import type { Sale, SaleItem } from "@/lib/types/database";

export interface SaleWithItems extends Sale {
  sale_items: SaleItem[];
}

export async function listSalesHistory(limit = 50): Promise<SaleWithItems[]> {
  const { storeId } = await getStoreContext();
  const supabase = createClient();

  const { data, error } = await supabase
    .from("sales")
    .select("*, sale_items(*)")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as SaleWithItems[];
}
