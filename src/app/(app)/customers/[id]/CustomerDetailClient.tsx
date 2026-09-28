"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { updateCustomer } from "@/lib/services/customers";
import { formatPeso } from "@/lib/utils/currency";
import type { Customer, UtangTransaction } from "@/lib/types/database";

function typeLabel(type: string): string {
  if (type === "utang") return "Utang";
  if (type === "payment") return "Payment";
  if (type === "interest") return "Interest";
  return type;
}

// Payments reduce the balance; utang and interest increase it.
function signedAmount(t: UtangTransaction): number {
  return t.type === "payment" ? -Number(t.amount) : Number(t.amount);
}

export function CustomerDetailClient({
  customer,
  balance,
  transactions,
}: {
  customer: Customer;
  balance: number;
  transactions: UtangTransaction[];
}) {
  const router = useRouter();
  const [name, setName] = useState(customer.name);
  const [phone, setPhone] = useState(customer.phone ?? "");
  const [notes, setNotes] = useState(customer.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const result = await updateCustomer({ id: customer.id, name, phone, notes });

    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  // Transactions arrive oldest-first; accumulate a display-only running
  // balance per row, then show newest first. The authoritative balance is
  // the `balance` prop, read from the customer_balances view.
  let running = 0;
  const rows = transactions.map((t) => {
    running += signedAmount(t);
    return { ...t, runningBalance: running };
  });
  const rowsNewestFirst = [...rows].reverse();

  return (
    <div className="px-4 py-4 flex flex-col gap-5 max-w-sm mx-auto w-full">
      <div>
        <h1 className="text-lg font-semibold">{customer.name}</h1>
        {customer.phone && <p className="text-sm text-muted font-mono">{customer.phone}</p>}
        {customer.notes && <p className="text-sm text-muted mt-1">{customer.notes}</p>}
      </div>

      <Card>
        <p className="text-xs text-muted font-mono uppercase mb-1">Outstanding Balance</p>
        <p className={`text-2xl font-semibold ${balance > 0 ? "text-warn" : "text-good"}`}>
          {formatPeso(balance)}
        </p>
        <p className="text-xs text-muted mt-1">{balance > 0 ? "Has utang" : "Paid up"}</p>
      </Card>

      <Card>
        <p className="text-xs text-muted font-mono uppercase mb-3">Transaction History</p>
        {rowsNewestFirst.length === 0 ? (
          <p className="text-sm text-muted">No transactions yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {rowsNewestFirst.map((t) => (
              <li key={t.id} className="py-2 flex justify-between text-sm">
                <div>
                  <p>{typeLabel(t.type)}</p>
                  <p className="text-xs text-muted">
                    {new Date(t.created_at).toLocaleDateString("en-PH", {
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                </div>
                <div className="text-right">
                  <p className={t.type === "payment" ? "text-good" : "text-warn"}>
                    {t.type === "payment" ? "-" : "+"}
                    {formatPeso(Number(t.amount))}
                  </p>
                  <p className="text-xs text-muted font-mono">{formatPeso(t.runningBalance)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <form onSubmit={handleSave} className="flex flex-col gap-4">
        <p className="text-xs text-muted font-mono uppercase">Edit Customer</p>
        <Input id="name" label="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <Input id="phone" label="Phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <Input id="notes" label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
        {error && <p className="text-bad text-sm">{error}</p>}
        <Button type="submit" fullWidth loading={saving}>
          Save Changes
        </Button>
      </form>
    </div>
  );
}
