"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { createCustomer } from "@/lib/services/customers";

export default function NewCustomerPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Customer name is required.");
      return;
    }

    setLoading(true);
    // The service re-validates everything; this check only saves a round trip.
    const result = await createCustomer({ name, phone, notes });
    setLoading(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push(`/customers/${result.customer.id}`);
    router.refresh();
  }

  return (
    <div className="px-4 py-4 max-w-sm mx-auto w-full">
      <h1 className="text-lg font-semibold mb-4">Add Customer</h1>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input id="name" label="Name" required value={name} onChange={(e) => setName(e.target.value)} />
        <Input
          id="phone"
          label="Phone (optional)"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <Input
          id="notes"
          label="Notes (optional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        {error && <p className="text-bad text-sm">{error}</p>}
        <Button type="submit" fullWidth loading={loading}>
          Save Customer
        </Button>
      </form>
    </div>
  );
}
