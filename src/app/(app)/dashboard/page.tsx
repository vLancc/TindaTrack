import Link from "next/link";
import { getDashboardData } from "@/lib/services/dashboard";
import { StatCard } from "@/components/dashboard/StatCard";
import { LowStockList } from "@/components/dashboard/LowStockList";
import { RecentTransactions } from "@/components/dashboard/RecentTransactions";
import { formatPeso } from "@/lib/utils/currency";

export default async function DashboardPage() {
  const data = await getDashboardData();

  return (
    <div className="px-4 py-4 flex flex-col gap-4">
      <Link
        href="/pos"
        className="tap-target flex items-center justify-center gap-2 bg-accent text-white rounded text-lg font-semibold"
      >
        📷 Scan Product
      </Link>

      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Today's Sales" value={formatPeso(data.todaySales)} />
        <StatCard label="Today's Profit" value={formatPeso(data.todayProfit)} tone="good" />
        <StatCard label="Items Sold" value={String(data.itemsSold)} />
        <StatCard label="Low Stock Items" value={String(data.lowStockProducts.length)} tone="warn" />
      </div>

      <LowStockList products={data.lowStockProducts} />
      <RecentTransactions sales={data.recentSales} />
    </div>
  );
}
