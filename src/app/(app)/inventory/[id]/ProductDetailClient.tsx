"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { updateProduct, archiveProduct } from "@/lib/services/products";
import { stockIn } from "@/lib/services/inventory";
import { formatPeso } from "@/lib/utils/currency";
import type { InventoryMovement, Product } from "@/lib/types/database";

const MOVEMENT_LABEL: Record<InventoryMovement["type"], string> = {
  stock_in: "Stock In",
  sale_deduction: "Sale",
  adjustment: "Adjustment",
};

export function ProductDetailClient({
  product,
  movements,
}: {
  product: Product;
  movements: InventoryMovement[];
}) {
  const router = useRouter();

  const [name, setName] = useState(product.name);
  const [barcode, setBarcode] = useState(product.barcode ?? "");
  const [category, setCategory] = useState(product.category ?? "");
  const [costPrice, setCostPrice] = useState(String(product.cost_price));
  const [sellingPrice, setSellingPrice] = useState(String(product.selling_price));
  const [lowStockThreshold, setLowStockThreshold] = useState(String(product.low_stock_threshold));
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [stockInQty, setStockInQty] = useState("");
  const [stockInLoading, setStockInLoading] = useState(false);
  const [stockInError, setStockInError] = useState<string | null>(null);
  const [currentStock, setCurrentStock] = useState(product.current_stock);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaveError(null);
    setSaving(true);
    const result = await updateProduct({
      id: product.id,
      name,
      barcode,
      category,
      costPrice: Number(costPrice) || 0,
      sellingPrice: Number(sellingPrice) || 0,
      lowStockThreshold: Number(lowStockThreshold) || 0,
    });
    setSaving(false);
    if (!result.ok) {
      setSaveError(result.error);
      return;
    }
    router.refresh();
  }

  async function handleStockIn() {
    const qty = Number(stockInQty);
    if (!qty || qty <= 0) {
      setStockInError("Enter a quantity greater than zero.");
      return;
    }
    setStockInLoading(true);
    setStockInError(null);
    const result = await stockIn(product.id, qty);
    setStockInLoading(false);
    if (!result.ok) {
      setStockInError(result.error);
      return;
    }
    setCurrentStock(result.newStock);
    setStockInQty("");
    router.refresh();
  }

  async function handleArchive() {
    if (!confirm(`Remove ${product.name} from inventory?`)) return;
    const result = await archiveProduct(product.id);
    if (result.ok) {
      router.push("/inventory");
      router.refresh();
    }
  }

  return (
    <div className="px-4 py-4 flex flex-col gap-5 max-w-sm mx-auto w-full">
      <div>
        <h1 className="text-lg font-semibold">{product.name}</h1>
        <p className="text-sm text-muted font-mono">Current stock: {currentStock}</p>
      </div>

      <Card>
        <p className="text-xs text-muted font-mono uppercase mb-3">Stock In</p>
        <div className="flex gap-2">
          <Input
            placeholder="Qty to add"
            type="number"
            inputMode="numeric"
            value={stockInQty}
            onChange={(e) => setStockInQty(e.target.value)}
          />
          <Button onClick={handleStockIn} loading={stockInLoading}>
            Add
          </Button>
        </div>
        {stockInError && <p className="text-bad text-sm mt-2">{stockInError}</p>}
      </Card>

      <form onSubmit={handleSave} className="flex flex-col gap-4">
        <Input id="name" label="Product name" value={name} onChange={(e) => setName(e.target.value)} />
        <Input id="barcode" label="Barcode" value={barcode} onChange={(e) => setBarcode(e.target.value)} />
        <Input id="category" label="Category" value={category} onChange={(e) => setCategory(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          <Input
            id="costPrice"
            label="Cost price (₱)"
            type="number"
            inputMode="decimal"
            value={costPrice}
            onChange={(e) => setCostPrice(e.target.value)}
          />
          <Input
            id="sellingPrice"
            label="Selling price (₱)"
            type="number"
            inputMode="decimal"
            value={sellingPrice}
            onChange={(e) => setSellingPrice(e.target.value)}
          />
        </div>
        <Input
          id="lowStockThreshold"
          label="Low-stock alert at"
          type="number"
          inputMode="numeric"
          value={lowStockThreshold}
          onChange={(e) => setLowStockThreshold(e.target.value)}
        />
        {saveError && <p className="text-bad text-sm">{saveError}</p>}
        <Button type="submit" fullWidth loading={saving}>
          Save Changes
        </Button>
      </form>

      <Card>
        <p className="text-xs text-muted font-mono uppercase mb-3">Movement History</p>
        {movements.length === 0 ? (
          <p className="text-sm text-muted">No movements yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {movements.map((m) => (
              <li key={m.id} className="py-2 flex justify-between text-sm">
                <div>
                  <p>{MOVEMENT_LABEL[m.type]}</p>
                  <p className="text-xs text-muted">
                    {new Date(m.created_at).toLocaleString("en-PH")}
                  </p>
                </div>
                <span className={`font-mono ${m.qty >= 0 ? "text-good" : "text-bad"}`}>
                  {m.qty >= 0 ? "+" : ""}
                  {m.qty}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Button variant="danger" onClick={handleArchive}>
        Remove Product
      </Button>
    </div>
  );
}
