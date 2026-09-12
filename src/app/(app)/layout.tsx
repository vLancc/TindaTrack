import { BottomNav } from "@/components/nav/BottomNav";
import { HeaderBar } from "@/components/nav/HeaderBar";
import { getStoreContext } from "@/lib/services/store-context";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const context = await getStoreContext();

  return (
    <div className="min-h-screen flex flex-col">
      <HeaderBar storeName={context.storeName} role={context.role} />
      <main className="flex-1 pb-20">{children}</main>
      <BottomNav />
    </div>
  );
}
