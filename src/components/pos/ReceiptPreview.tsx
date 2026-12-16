"use client";

import { Button } from "@/components/ui/Button";
import { formatPeso } from "@/lib/utils/currency";
import type { CartLine } from "@/lib/services/checkout";

interface ReceiptPreviewProps {
  storeName: string;
  cart: CartLine[];
  total: number;
  utangTotal: number;
  isOwner: boolean;
  onAddonChange: (productId: string, addon: 1 | 2) => void;
  onEdit: () => void;
  onCash: () => void;
  onUtang: () => void;
}

export function ReceiptPreview({
  storeName, cart, total, utangTotal, isOwner, onAddonChange, onEdit, onCash, onUtang,
}: ReceiptPreviewProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="bg-surface border border-border rounded p-4 font-mono text-sm">
        <p className="text-center uppercase tracking-wide mb-3">{storeName}</p>
        <div className="border-t border-dashed border-border pt-3 flex flex-col gap-2">
          {cart.map((line) => (
            <div key={line.productId} className="flex flex-col gap-1">
              <div className="flex justify-between">
                <span className="truncate pr-2">{line.name}{line.qty > 1 ? ` ×${line.qty}` : ""}</span>
                <span>{formatPeso(line.unitPrice * line.qty)}</span>
              </div>
              {isOwner && (
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>Utang add-on per unit</span>
                  <select
                    aria-label={`Utang add-on for ${line.name}`}
                    value={line.utangAddon ?? 1}
                    onChange={(event) => onAddonChange(line.productId, Number(event.target.value) as 1 | 2)}
                    className="bg-surface border border-border rounded px-2 py-1 text-ink"
                  >
                    <option value={1}>+₱1</option>
                    <option value={2}>+₱2</option>
                  </select>
                </div>
              )}
              {isOwner && <div className="text-right text-xs text-muted">Utang line: {formatPeso((line.unitPrice + (line.utangAddon ?? 1)) * line.qty)}</div>}
            </div>
          ))}
        </div>
        <div className="border-t border-dashed border-border mt-3 pt-3 flex justify-between font-semibold text-base"><span>CASH TOTAL</span><span>{formatPeso(total)}</span></div>
        {isOwner && <div className="flex justify-between text-sm font-semibold mt-2"><span>UTANG TOTAL</span><span>{formatPeso(utangTotal)}</span></div>}
      </div>
      <div className="flex gap-3"><Button variant="secondary" fullWidth onClick={onEdit}>Edit Cart</Button></div>
      <div className="flex gap-3">
        <Button variant="primary" fullWidth onClick={onCash}>CASH</Button>
        {isOwner && <Button variant="ghost" fullWidth onClick={onUtang}>UTANG</Button>}
      </div>
    </div>
  );
}
