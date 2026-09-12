import type { StoreRole } from "@/lib/types/database";
import { SignOutButton } from "@/components/nav/SignOutButton";

export function HeaderBar({ storeName, role }: { storeName: string; role: StoreRole }) {
  return (
    <header className="sticky top-0 z-30 bg-black border-b border-border px-4 py-3 flex items-center justify-between">
      <div>
        <p className="font-semibold leading-tight">{storeName}</p>
        <p className="text-xs text-muted font-mono uppercase">{role}</p>
      </div>
      <SignOutButton />
    </header>
  );
}
