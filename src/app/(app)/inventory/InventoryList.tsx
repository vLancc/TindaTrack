"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { formatPeso } from "@/lib/utils/currency";
import type { Product } from "@/lib/types/database";

export function InventoryList({ products }: { products: Product[] }) {
  const searchParams = useSearchParams();
  const initialLowStockOnly = searchParams.get("filter") === "low_stock";

  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(initialLowStockOnly);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (lowStockOnly && p.current_stock > p.low_stock_threshold) return false;
      if (search.trim() && !p.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
      return true;
    });
  }, [products, search, lowStockOnly]);

  return (
    <div className="flex flex-col gap-3">
      <Input
        placeholder="Search products..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <button
        onClick={() => setLowStockOnly((v) => !v)}
        className={`self-start text-xs font-mono px-3 py-1.5 rounded border ${
          lowStockOnly ? "border-warn text-warn" : "border-border text-muted"
        }`}
      >
        {lowStockOnly ? "✓ Low stock only" : "Filter: low stock only"}
      </button>

      {filtered.length === 0 ? (
        <p className="text-muted text-sm text-center py-8">No products found.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {filtered.map((product) => {
            const isLow = product.current_stock <= product.low_stock_threshold;
            return (
              <li key={product.id}>
                <Link href={`/inventory/${product.id}`}>
                  <Card className="flex items-center justify-between">
                    <div className="min-w-0">
                      <p className="truncate">{product.name}</p>
                      <p className="text-xs text-muted font-mono">
                        {product.barcode ?? "no barcode"} · {formatPeso(Number(product.selling_price))}
                      </p>
                    </div>
                    <span className={`text-sm font-mono shrink-0 ${isLow ? "text-warn" : "text-muted"}`}>
                      {product.current_stock} left
                    </span>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
