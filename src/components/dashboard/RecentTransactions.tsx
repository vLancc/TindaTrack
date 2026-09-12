import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { formatPeso } from "@/lib/utils/currency";
import type { Sale } from "@/lib/types/database";

export function RecentTransactions({ sales }: { sales: Sale[] }) {
  return (
    <Card>
      <div className="flex justify-between items-center mb-2">
        <p className="text-xs text-muted font-mono uppercase">Recent Transactions</p>
        <Link href="/history" className="text-xs text-accent">
          See all
        </Link>
      </div>
      {sales.length === 0 ? (
        <p className="text-sm text-muted">No sales yet today.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {sales.slice(0, 5).map((sale) => (
            <li key={sale.id} className="py-2 flex justify-between text-sm">
              <div>
                <p className="font-mono text-xs text-muted uppercase">{sale.type}</p>
                <p className="text-muted text-xs">
                  {new Date(sale.created_at).toLocaleTimeString("en-PH", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>
              <span className="font-medium">{formatPeso(Number(sale.total))}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
