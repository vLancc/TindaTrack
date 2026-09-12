import { listSalesHistory } from "@/lib/services/sales-history";
import { Card } from "@/components/ui/Card";
import { formatPeso } from "@/lib/utils/currency";

export default async function HistoryPage() {
  const sales = await listSalesHistory();

  return (
    <div className="px-4 py-4 flex flex-col gap-3">
      <h1 className="text-lg font-semibold">Transaction History</h1>

      {sales.length === 0 ? (
        <p className="text-muted text-sm text-center py-8">No transactions yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {sales.map((sale) => (
            <li key={sale.id}>
              <Card>
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <p className="text-xs text-muted font-mono uppercase">{sale.type}</p>
                    <p className="text-xs text-muted">
                      {new Date(sale.created_at).toLocaleString("en-PH", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <span className="font-semibold">{formatPeso(Number(sale.total))}</span>
                </div>
                <ul className="text-sm text-muted flex flex-col gap-0.5">
                  {sale.sale_items.map((item) => (
                    <li key={item.id} className="flex justify-between">
                      <span className="truncate pr-2">
                        {item.name_snapshot}
                        {item.qty > 1 ? ` ×${item.qty}` : ""}
                      </span>
                      <span className="shrink-0">{formatPeso(Number(item.subtotal))}</span>
                    </li>
                  ))}
                </ul>
                {sale.cash_received != null && (
                  <div className="border-t border-border mt-2 pt-2 flex justify-between text-xs font-mono text-muted">
                    <span>Cash {formatPeso(Number(sale.cash_received))}</span>
                    <span>Change {formatPeso(Number(sale.change_amount))}</span>
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
