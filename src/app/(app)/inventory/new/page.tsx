"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { createProduct } from "@/lib/services/products";

export default function NewProductPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo = searchParams.get("from") === "pos" ? "/pos" : "/inventory";

  const [name, setName] = useState("");
  const [barcode, setBarcode] = useState(searchParams.get("barcode") ?? "");
  const [category, setCategory] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [initialStock, setInitialStock] = useState("");
  const [lowStockThreshold, setLowStockThreshold] = useState("5");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const result = await createProduct({
      name,
      barcode,
      category,
      costPrice: Number(costPrice) || 0,
      sellingPrice: Number(sellingPrice) || 0,
      initialStock: Number(initialStock) || 0,
      lowStockThreshold: Number(lowStockThreshold) || 0,
    });

    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push(returnTo);
    router.refresh();
  }

  return (
    <div className="px-4 py-4 max-w-sm mx-auto w-full">
      <h1 className="text-lg font-semibold mb-4">Add Product</h1>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input id="name" label="Product name" required value={name} onChange={(e) => setName(e.target.value)} />
        <Input id="barcode" label="Barcode" value={barcode} onChange={(e) => setBarcode(e.target.value)} />
        <Input id="category" label="Category" value={category} onChange={(e) => setCategory(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          <Input
            id="costPrice"
            label="Cost price (₱)"
            type="number"
            inputMode="decimal"
            required
            value={costPrice}
            onChange={(e) => setCostPrice(e.target.value)}
          />
          <Input
            id="sellingPrice"
            label="Selling price (₱)"
            type="number"
            inputMode="decimal"
            required
            value={sellingPrice}
            onChange={(e) => setSellingPrice(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input
            id="initialStock"
            label="Initial stock"
            type="number"
            inputMode="numeric"
            value={initialStock}
            onChange={(e) => setInitialStock(e.target.value)}
          />
          <Input
            id="lowStockThreshold"
            label="Low-stock alert at"
            type="number"
            inputMode="numeric"
            value={lowStockThreshold}
            onChange={(e) => setLowStockThreshold(e.target.value)}
          />
        </div>
        {error && <p className="text-bad text-sm">{error}</p>}
        <Button type="submit" fullWidth loading={loading}>
          Save Product
        </Button>
      </form>
    </div>
  );
}
