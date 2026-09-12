"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ScannerView } from "@/components/pos/ScannerView";
import { CartList } from "@/components/pos/CartList";
import { ReceiptPreview } from "@/components/pos/ReceiptPreview";
import { CashCheckoutModal } from "@/components/pos/CashCheckoutModal";
import { SaleSuccess } from "@/components/pos/SaleSuccess";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { findProductByBarcode, listProducts } from "@/lib/services/products";
import { checkoutCashSale, type CartLine } from "@/lib/services/checkout";
import { formatPeso } from "@/lib/utils/currency";
import type { Product, Sale } from "@/lib/types/database";

type Stage = "scan" | "receipt" | "success";

export function POSClient({ storeName }: { storeName: string }) {
  const router = useRouter();

  const [cart, setCart] = useState<CartLine[]>([]);
  const [stage, setStage] = useState<Stage>("scan");
  const [notFoundBarcode, setNotFoundBarcode] = useState<string | null>(null);
  const [scanBusy, setScanBusy] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [allProducts, setAllProducts] = useState<Product[]>([]);

  const [showCashModal, setShowCashModal] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>("");
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);

  useEffect(() => {
    listProducts().then(setAllProducts).catch(() => {});
  }, []);

  const total = cart.reduce((sum, line) => sum + line.unitPrice * line.qty, 0);

  function addProductToCart(product: Product) {
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === product.id);
      if (existing) {
        return prev.map((l) => (l.productId === product.id ? { ...l, qty: l.qty + 1 } : l));
      }
      return [
        ...prev,
        { productId: product.id, name: product.name, unitPrice: Number(product.selling_price), qty: 1 },
      ];
    });
  }

  async function handleDetected(barcode: string) {
    if (scanBusy) return;
    setScanBusy(true);
    setNotFoundBarcode(null);
    try {
      const product = await findProductByBarcode(barcode);
      if (product) {
        addProductToCart(product);
      } else {
        setNotFoundBarcode(barcode);
      }
    } finally {
      setTimeout(() => setScanBusy(false), 400);
    }
  }

  function increaseQty(productId: string) {
    setCart((prev) => prev.map((l) => (l.productId === productId ? { ...l, qty: l.qty + 1 } : l)));
  }

  function decreaseQty(productId: string) {
    setCart((prev) =>
      prev
        .map((l) => (l.productId === productId ? { ...l, qty: l.qty - 1 } : l))
        .filter((l) => l.qty > 0)
    );
  }

  function removeItem(productId: string) {
    setCart((prev) => prev.filter((l) => l.productId !== productId));
  }

  function goToReceipt() {
    if (cart.length === 0) return;
    setIdempotencyKey(crypto.randomUUID());
    setCheckoutError(null);
    setStage("receipt");
  }

  async function confirmCashCheckout(cashReceived: number) {
    setCheckoutLoading(true);
    setCheckoutError(null);
    const result = await checkoutCashSale(cart, cashReceived, idempotencyKey);
    setCheckoutLoading(false);

    if (!result.ok) {
      setCheckoutError(result.error);
      return;
    }
    setCompletedSale(result.result.sale);
    setShowCashModal(false);
    setStage("success");
  }

  function startNewSale() {
    setCart([]);
    setNotFoundBarcode(null);
    setCompletedSale(null);
    setCheckoutError(null);
    setStage("scan");
  }

  const searchResults =
    searchTerm.trim().length > 0
      ? allProducts.filter((p) => p.name.toLowerCase().includes(searchTerm.trim().toLowerCase()))
      : [];

  if (stage === "success" && completedSale) {
    return (
      <div className="px-4">
        <SaleSuccess
          sale={completedSale}
          onNewSale={startNewSale}
          onViewHistory={() => router.push("/history")}
        />
      </div>
    );
  }

  if (stage === "receipt") {
    return (
      <div className="px-4 py-4">
        <ReceiptPreview
          storeName={storeName}
          cart={cart}
          total={total}
          onEdit={() => setStage("scan")}
          onCash={() => setShowCashModal(true)}
        />
        {showCashModal && (
          <CashCheckoutModal
            total={total}
            loading={checkoutLoading}
            error={checkoutError}
            onCancel={() => setShowCashModal(false)}
            onConfirm={confirmCashCheckout}
          />
        )}
      </div>
    );
  }

  return (
    <div className="px-4 py-4 flex flex-col gap-4">
      <ScannerView onDetected={handleDetected} />

      {notFoundBarcode && (
        <div className="bg-surface border border-warn rounded p-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm text-warn">Product not found</p>
            <p className="text-xs text-muted font-mono">{notFoundBarcode}</p>
          </div>
          <Link
            href={`/inventory/new?barcode=${encodeURIComponent(notFoundBarcode)}&from=pos`}
            className="text-accent text-sm shrink-0"
          >
            Add Product
          </Link>
        </div>
      )}

      <Input
        placeholder="Search product by name..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />
      {searchResults.length > 0 && (
        <ul className="flex flex-col divide-y divide-border border border-border rounded">
          {searchResults.slice(0, 6).map((p) => (
            <li key={p.id}>
              <button
                onClick={() => {
                  addProductToCart(p);
                  setSearchTerm("");
                }}
                className="tap-target w-full text-left px-3 flex justify-between"
              >
                <span>{p.name}</span>
                <span className="text-muted font-mono">{formatPeso(Number(p.selling_price))}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <CartList cart={cart} onIncrease={increaseQty} onDecrease={decreaseQty} onRemove={removeItem} />

      {cart.length > 0 && (
        <div className="sticky bottom-16 bg-black pt-2">
          <Button fullWidth onClick={goToReceipt}>
            Review · {formatPeso(total)}
          </Button>
        </div>
      )}
    </div>
  );
}
