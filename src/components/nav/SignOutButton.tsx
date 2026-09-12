"use client";

import { useRouter } from "next/navigation";
import { signOut } from "@/lib/services/auth";

export function SignOutButton() {
  const router = useRouter();

  async function handleClick() {
    await signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <button onClick={handleClick} className="text-sm text-muted px-2 py-1">
      Log out
    </button>
  );
}
