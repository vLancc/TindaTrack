import { notFound } from "next/navigation";
import {
  getCustomer,
  getCustomerBalance,
  listCustomerTransactions,
} from "@/lib/services/customers";
import { CustomerDetailClient } from "./CustomerDetailClient";

export default async function CustomerDetailPage({ params }: { params: { id: string } }) {
  const customer = await getCustomer(params.id);
  if (!customer) notFound();

  const [balance, transactions] = await Promise.all([
    getCustomerBalance(params.id),
    listCustomerTransactions(params.id),
  ]);

  return <CustomerDetailClient customer={customer} balance={balance} transactions={transactions} />;
}
