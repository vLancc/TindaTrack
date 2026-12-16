import { getStoreContext } from "@/lib/services/store-context";
import { POSClient } from "./POSClient";

export default async function POSPage() {
  const { storeName, role } = await getStoreContext();
  return <POSClient storeName={storeName} isOwner={role === "owner"} />;
}
