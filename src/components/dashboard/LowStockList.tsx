import Link from "next/link";
import { Card } from "@/components/ui/Card";
import type { Product } from "@/lib/types/database";

export function LowStockList({ products }: { products: Product[] }) {
  if (products.length === 0) return null;

  return (
    <Card>
      <p className="text-xs text-warn font-mono uppercase mb-2">⚠ Low Stock</p>
      <ul className="flex flex-col gap-2">
        {products.slice(0, 6).map((product) => (
          <li key={product.id} className="flex justify-between text-sm">
            <Link href={`/inventory/${product.id}`} className="text-ink">
              {product.name}
            </Link>
            <span className="text-warn font-mono">{product.current_stock} left</span>
          </li>
        ))}
      </ul>
      {products.length > 6 && (
        <Link href="/inventory?filter=low_stock" className="text-xs text-accent mt-2 inline-block">
          View all {products.length}
        </Link>
      )}
    </Card>
  );
}
