"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { formatPeso } from "@/lib/utils/currency";
import type { CustomerWithBalance } from "@/lib/services/customers";

export function CustomersList({ customers }: { customers: CustomerWithBalance[] }) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) => c.name.toLowerCase().includes(q) || (c.phone ?? "").toLowerCase().includes(q)
    );
  }, [customers, search]);

  return (
    <div className="flex flex-col gap-3">
      <Link
        href="/customers/new"
        className="tap-target flex items-center justify-center bg-accent text-white rounded font-medium"
      >
        + Add Customer
      </Link>

      <Input
        placeholder="Search by name or phone..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {filtered.length === 0 ? (
        <p className="text-muted text-sm text-center py-8">No customers found.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {filtered.map((customer) => (
            <li key={customer.id}>
              <Link href={`/customers/${customer.id}`}>
                <Card className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate">{customer.name}</p>
                    {customer.phone && (
                      <p className="text-xs text-muted font-mono">{customer.phone}</p>
                    )}
                  </div>
                  <span
                    className={`text-sm font-mono shrink-0 ${
                      customer.balance > 0 ? "text-warn" : "text-muted"
                    }`}
                  >
                    {formatPeso(customer.balance)}
                  </span>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
