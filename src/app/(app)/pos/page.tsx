import { getStoreContext } from "@/lib/services/store-context";
import { POSClient } from "./POSClient";

export default async function POSPage() {
  const { storeName } = await getStoreContext();
  return <POSClient storeName={storeName} />;
}
