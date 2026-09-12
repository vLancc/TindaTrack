import Link from "next/link";
import { listProducts } from "@/lib/services/products";
import { InventoryList } from "./InventoryList";

export default async function InventoryPage() {
  const products = await listProducts();

  return (
    <div className="px-4 py-4 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Inventory</h1>
        <Link href="/inventory/new" className="text-accent text-sm">
          + Add Product
        </Link>
      </div>
      <InventoryList products={products} />
    </div>
  );
}
