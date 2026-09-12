"use client";

import { Button } from "@/components/ui/Button";
import { formatPeso } from "@/lib/utils/currency";
import type { CartLine } from "@/lib/services/checkout";

interface ReceiptPreviewProps {
  storeName: string;
  cart: CartLine[];
  total: number;
  onEdit: () => void;
  onCash: () => void;
}

export function ReceiptPreview({ storeName, cart, total, onEdit, onCash }: ReceiptPreviewProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="bg-surface border border-border rounded p-4 font-mono text-sm">
        <p className="text-center uppercase tracking-wide mb-3">{storeName}</p>
        <div className="border-t border-dashed border-border pt-3 flex flex-col gap-1">
          {cart.map((line) => (
            <div key={line.productId} className="flex justify-between">
              <span className="truncate pr-2">
                {line.name}
                {line.qty > 1 ? ` ×${line.qty}` : ""}
              </span>
              <span>{formatPeso(line.unitPrice * line.qty)}</span>
            </div>
          ))}
        </div>
        <div className="border-t border-dashed border-border mt-3 pt-3 flex justify-between font-semibold text-base">
          <span>TOTAL</span>
          <span>{formatPeso(total)}</span>
        </div>
      </div>

      <div className="flex gap-3">
        <Button variant="secondary" fullWidth onClick={onEdit}>
          Edit Cart
        </Button>
      </div>
      <div className="flex gap-3">
        <Button variant="primary" fullWidth onClick={onCash}>
          CASH
        </Button>
        <Button variant="ghost" fullWidth disabled title="Utang arrives in Phase 2">
          UTANG
        </Button>
      </div>
    </div>
  );
}
