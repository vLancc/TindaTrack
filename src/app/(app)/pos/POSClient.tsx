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
import { checkoutCashSale, checkoutUtangSale, type CartLine } from "@/lib/services/checkout";
import { listCustomers, type CustomerWithBalance } from "@/lib/services/customers";
import { formatPeso } from "@/lib/utils/currency";
import type { Product, Sale } from "@/lib/types/database";

type Stage = "scan" | "receipt" | "success";

export function POSClient({ storeName, isOwner }: { storeName: string; isOwner: boolean }) {
  const router = useRouter();
  const [cart, setCart] = useState<CartLine[]>([]);
  const [stage, setStage] = useState<Stage>("scan");
  const [notFoundBarcode, setNotFoundBarcode] = useState<string | null>(null);
  const [scanBusy, setScanBusy] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [showCashModal, setShowCashModal] = useState(false);
  const [showUtangModal, setShowUtangModal] = useState(false);
  const [customers, setCustomers] = useState<CustomerWithBalance[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);

  useEffect(() => {
    listProducts().then(setAllProducts).catch(() => {});
  }, []);

  const total = cart.reduce((sum, line) => sum + line.unitPrice * line.qty, 0);
  const utangTotal = cart.reduce(
    (sum, line) => sum + (line.unitPrice + (line.utangAddon ?? 1)) * line.qty,
    0
  );

  function addProductToCart(product: Product) {
    setCart((prev) => {
      const existing = prev.find((line) => line.productId === product.id);
      if (existing) return prev.map((line) => line.productId === product.id ? { ...line, qty: line.qty + 1 } : line);
      return [...prev, {
        productId: product.id,
        name: product.name,
        unitPrice: Number(product.selling_price),
        qty: 1,
        utangAddon: 1,
      }];
    });
  }

  async function handleDetected(barcode: string) {
    if (scanBusy) return;
    setScanBusy(true);
    setNotFoundBarcode(null);
    try {
      const product = await findProductByBarcode(barcode);
      if (product) addProductToCart(product);
      else setNotFoundBarcode(barcode);
    } finally {
      setTimeout(() => setScanBusy(false), 400);
    }
  }

  function increaseQty(productId: string) {
    setCart((prev) => prev.map((line) => line.productId === productId ? { ...line, qty: line.qty + 1 } : line));
  }

  function decreaseQty(productId: string) {
    setCart((prev) => prev.map((line) => ({ ...line, qty: line.productId === productId ? line.qty - 1 : line.qty })).filter((line) => line.qty > 0));
  }

  function removeItem(productId: string) {
    setCart((prev) => prev.filter((line) => line.productId !== productId));
  }

  function setAddon(productId: string, addon: 1 | 2) {
    setCart((prev) => prev.map((line) => line.productId === productId ? { ...line, utangAddon: addon } : line));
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
    if (!result.ok) { setCheckoutError(result.error); return; }
    setCompletedSale(result.result.sale);
    setShowCashModal(false);
    setStage("success");
  }

  async function openUtangCheckout() {
    setCheckoutError(null);
    setCheckoutLoading(true);
    try {
      const rows = await listCustomers();
      setCustomers(rows);
      setSelectedCustomerId(rows[0]?.id ?? "");
      setShowUtangModal(true);
    } catch {
      setCheckoutError("Could not load customers. Please try again.");
    } finally {
      setCheckoutLoading(false);
    }
  }

  async function confirmUtangCheckout() {
    if (!selectedCustomerId) { setCheckoutError("Add a customer first, then select them here."); return; }
    setCheckoutLoading(true);
    setCheckoutError(null);
    const result = await checkoutUtangSale(cart, selectedCustomerId, idempotencyKey);
    setCheckoutLoading(false);
    if (!result.ok) { setCheckoutError(result.error); return; }
    setCompletedSale(result.result.sale);
    setShowUtangModal(false);
    setStage("success");
  }

  function startNewSale() {
    setCart([]);
    setNotFoundBarcode(null);
    setCompletedSale(null);
    setCheckoutError(null);
    setShowUtangModal(false);
    setStage("scan");
  }

  const searchResults = searchTerm.trim()
    ? allProducts.filter((product) => product.name.toLowerCase().includes(searchTerm.trim().toLowerCase()))
    : [];

  if (stage === "success" && completedSale) {
    return <div className="px-4"><SaleSuccess sale={completedSale} onNewSale={startNewSale} onViewHistory={() => router.push("/history")} /></div>;
  }

  if (stage === "receipt") {
    const customer = customers.find((item) => item.id === selectedCustomerId);
    return (
      <div className="px-4 py-4">
        <ReceiptPreview
          storeName={storeName}
          cart={cart}
          total={total}
          isOwner={isOwner}
          onAddonChange={setAddon}
          onEdit={() => setStage("scan")}
          onCash={() => setShowCashModal(true)}
          onUtang={openUtangCheckout}
          utangTotal={utangTotal}
        />
        {showCashModal && <CashCheckoutModal total={total} loading={checkoutLoading} error={checkoutError} onCancel={() => setShowCashModal(false)} onConfirm={confirmCashCheckout} />}
        {showUtangModal && (
          <div className="fixed inset-0 bg-black/90 z-50 flex items-end sm:items-center sm:justify-center">
            <div className="w-full sm:max-w-sm bg-surface border-t sm:border border-border rounded-t sm:rounded p-5 flex flex-col gap-4">
              <h2 className="text-lg font-semibold">Confirm Utang</h2>
              {customers.length === 0 ? (
                <div className="text-sm text-muted">No customers yet. <Link className="text-accent underline" href="/customers/new">Add a customer</Link>, then return to POS.</div>
              ) : (
                <>
                  <label className="text-sm text-muted" htmlFor="utang-customer">Customer</label>
                  <select id="utang-customer" value={selectedCustomerId} onChange={(event) => setSelectedCustomerId(event.target.value)} className="w-full bg-surface border border-border rounded p-3 text-ink">
                    {customers.map((item) => <option key={item.id} value={item.id}>{item.name} · Balance {formatPeso(item.balance)}</option>)}
                  </select>
                  <div className="border-t border-border pt-3 flex justify-between text-sm"><span>Sale amount</span><strong>{formatPeso(utangTotal)}</strong></div>
                  <div className="flex justify-between text-sm"><span>Current balance</span><span>{formatPeso(customer?.balance ?? 0)}</span></div>
                  <div className="flex justify-between font-semibold"><span>New balance</span><span>{formatPeso((customer?.balance ?? 0) + utangTotal)}</span></div>
                </>
              )}
              {checkoutError && <p className="text-bad text-sm">{checkoutError}</p>}
              <div className="flex gap-3">
                <Button variant="secondary" fullWidth disabled={checkoutLoading} onClick={() => setShowUtangModal(false)}>Cancel</Button>
                <Button fullWidth loading={checkoutLoading} disabled={checkoutLoading || customers.length === 0 || !selectedCustomerId} onClick={confirmUtangCheckout}>Confirm Utang</Button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="px-4 py-4 flex flex-col gap-4">
      <ScannerView onDetected={handleDetected} />
      {notFoundBarcode && (
        <div className="bg-surface border border-warn rounded p-3 flex items-center justify-between gap-3">
          <div><p className="text-sm text-warn">Product not found</p><p className="text-xs text-muted font-mono">{notFoundBarcode}</p></div>
          <Link href={`/inventory/new?barcode=${encodeURIComponent(notFoundBarcode)}&from=pos`} className="text-accent text-sm shrink-0">Add Product</Link>
        </div>
      )}
      <Input placeholder="Search product by name..." value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} />
      {searchResults.length > 0 && (
        <ul className="flex flex-col divide-y divide-border border border-border rounded">
          {searchResults.slice(0, 6).map((product) => (
            <li key={product.id}><button onClick={() => { addProductToCart(product); setSearchTerm(""); }} className="tap-target w-full text-left px-3 flex justify-between"><span>{product.name}</span><span className="text-muted font-mono">{formatPeso(Number(product.selling_price))}</span></button></li>
          ))}
        </ul>
      )}
      <CartList cart={cart} onIncrease={increaseQty} onDecrease={decreaseQty} onRemove={removeItem} />
      {cart.length > 0 && <div className="sticky bottom-16 bg-black pt-2"><Button fullWidth onClick={goToReceipt}>Review · {formatPeso(total)}</Button></div>}
    </div>
  );
}
