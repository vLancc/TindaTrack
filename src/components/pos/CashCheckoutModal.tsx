"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { formatPeso, roundToCentavo } from "@/lib/utils/currency";

interface CashCheckoutModalProps {
  total: number;
  loading: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (cashReceived: number) => void;
}

export function CashCheckoutModal({ total, loading, error, onCancel, onConfirm }: CashCheckoutModalProps) {
  const [cashInput, setCashInput] = useState("");

  const cashReceived = Number(cashInput) || 0;
  const change = useMemo(() => roundToCentavo(cashReceived - total), [cashReceived, total]);
  const canConfirm = cashReceived >= total && !loading;

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-end sm:items-center sm:justify-center">
      <div className="w-full sm:max-w-sm bg-surface border-t sm:border border-border rounded-t sm:rounded p-5 flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Cash Payment</h2>

        <div className="flex justify-between text-sm text-muted">
          <span>Total</span>
          <span className="text-ink font-mono">{formatPeso(total)}</span>
        </div>

        <Input
          id="cashReceived"
          label="Cash received"
          type="number"
          inputMode="decimal"
          autoFocus
          placeholder="0.00"
          value={cashInput}
          onChange={(e) => setCashInput(e.target.value)}
        />

        <div className="flex justify-between text-base">
          <span className="text-muted">Change</span>
          <span className={`font-mono font-semibold ${change < 0 ? "text-bad" : "text-good"}`}>
            {formatPeso(Math.max(change, 0))}
          </span>
        </div>

        {error && <p className="text-bad text-sm">{error}</p>}

        <div className="flex gap-3 mt-2">
          <Button variant="secondary" fullWidth onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button fullWidth disabled={!canConfirm} loading={loading} onClick={() => onConfirm(cashReceived)}>
            Confirm Checkout
          </Button>
        </div>
      </div>
    </div>
  );
}
