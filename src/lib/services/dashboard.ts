"use server";

import { createClient } from "@/lib/supabase/server";
import { getStoreContext } from "@/lib/services/store-context";
import type { Product, Sale } from "@/lib/types/database";

export interface DashboardData {
  todaySales: number;
  todayProfit: number;
  itemsSold: number;
  lowStockProducts: Product[];
  recentSales: Sale[];
}

function startOfTodayISO(): string {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return start.toISOString();
}

export async function getDashboardData(): Promise<DashboardData> {
  const { storeId } = await getStoreContext();
  const supabase = createClient();
  const todayStart = startOfTodayISO();

  const [salesRes, itemsRes, lowStockRes, recentRes] = await Promise.all([
    supabase.from("sales").select("total").eq("store_id", storeId).gte("created_at", todayStart),
    supabase
      .from("sale_items")
      .select("qty, subtotal, cost_price_snapshot, sale_id, sales!inner(store_id, created_at)")
      .eq("sales.store_id", storeId)
      .gte("sales.created_at", todayStart),
    supabase
      .from("products")
      .select("*")
      .eq("store_id", storeId)
      .is("archived_at", null)
      .order("current_stock", { ascending: true }),
    supabase
      .from("sales")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const todaySales = (salesRes.data ?? []).reduce((sum, s) => sum + Number(s.total), 0);

  let itemsSold = 0;
  let todayProfit = 0;
  for (const item of itemsRes.data ?? []) {
    itemsSold += item.qty;
    todayProfit += Number(item.subtotal) - Number(item.cost_price_snapshot) * item.qty;
  }

  const lowStockProducts = (lowStockRes.data ?? []).filter(
    (p) => p.current_stock <= p.low_stock_threshold
  );

  return {
    todaySales,
    todayProfit,
    itemsSold,
    lowStockProducts,
    recentSales: recentRes.data ?? [],
  };
}
