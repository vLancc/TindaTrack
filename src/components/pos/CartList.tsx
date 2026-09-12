"use client";

import { formatPeso } from "@/lib/utils/currency";
import type { CartLine } from "@/lib/services/checkout";

interface CartListProps {
  cart: CartLine[];
  onIncrease: (productId: string) => void;
  onDecrease: (productId: string) => void;
  onRemove: (productId: string) => void;
}

export function CartList({ cart, onIncrease, onDecrease, onRemove }: CartListProps) {
  if (cart.length === 0) {
    return <p className="text-muted text-sm text-center py-8">Cart is empty. Scan a product to begin.</p>;
  }

  return (
    <ul className="flex flex-col divide-y divide-border">
      {cart.map((line) => (
        <li key={line.productId} className="py-3 flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate">{line.name}</p>
            <p className="text-xs text-muted font-mono">
              {formatPeso(line.unitPrice)} × {line.qty}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => onDecrease(line.productId)}
              className="tap-target w-10 rounded border border-border text-lg"
              aria-label="Decrease quantity"
            >
              −
            </button>
            <span className="w-6 text-center font-mono">{line.qty}</span>
            <button
              onClick={() => onIncrease(line.productId)}
              className="tap-target w-10 rounded border border-border text-lg"
              aria-label="Increase quantity"
            >
              +
            </button>
            <button
              onClick={() => onRemove(line.productId)}
              className="text-bad text-sm ml-1"
              aria-label="Remove item"
            >
              Remove
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
