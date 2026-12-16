"use client";

import { Button } from "@/components/ui/Button";
import { formatPeso } from "@/lib/utils/currency";
import type { Sale } from "@/lib/types/database";

export function SaleSuccess({
  sale,
  onNewSale,
  onViewHistory,
}: {
  sale: Sale;
  onNewSale: () => void;
  onViewHistory: () => void;
}) {
  const isUtang = sale.type === "utang";

  return (
    <div className="flex flex-col items-center text-center gap-4 py-10">
      <p className="text-good text-2xl font-semibold">
        ✓ {isUtang ? "UTANG RECORDED" : "SALE COMPLETE"}
      </p>

      <div className="font-mono text-sm bg-surface border border-border rounded p-4 w-full max-w-xs">
        <div className="flex justify-between">
          <span className="text-muted">Total</span>
          <span>{formatPeso(Number(sale.total))}</span>
        </div>
        {isUtang ? (
          <p className="text-muted text-xs text-left mt-2">
            This amount has been added to the selected customer&apos;s balance.
          </p>
        ) : (
          <>
            <div className="flex justify-between">
              <span className="text-muted">Cash</span>
              <span>{formatPeso(Number(sale.cash_received ?? 0))}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Change</span>
              <span>{formatPeso(Number(sale.change_amount ?? 0))}</span>
            </div>
          </>
        )}
      </div>

      <div className="flex gap-3 w-full max-w-xs mt-2">
        <Button fullWidth onClick={onNewSale}>New Sale</Button>
        <Button variant="secondary" fullWidth onClick={onViewHistory}>View Receipt</Button>
      </div>
    </div>
  );
}
