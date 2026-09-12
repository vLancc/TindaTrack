import { notFound } from "next/navigation";
import { getProduct } from "@/lib/services/products";
import { listMovementsForProduct } from "@/lib/services/inventory";
import { ProductDetailClient } from "./ProductDetailClient";

export default async function ProductDetailPage({ params }: { params: { id: string } }) {
  const product = await getProduct(params.id);
  if (!product) notFound();

  const movements = await listMovementsForProduct(params.id);

  return <ProductDetailClient product={product} movements={movements} />;
}
