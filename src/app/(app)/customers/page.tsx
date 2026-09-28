import { listCustomers } from "@/lib/services/customers";
import { CustomersList } from "./CustomersList";

export default async function CustomersPage() {
  const customers = await listCustomers();

  return (
    <div className="px-4 py-4 flex flex-col gap-4">
      <h1 className="text-lg font-semibold">Customers</h1>
      <CustomersList customers={customers} />
    </div>
  );
}
