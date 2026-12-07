"use client";

import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";

export function LogoutButton() {
  const router = useRouter();

  const logout = async () => {
    await fetch("/api/admin-logout", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
    });
    router.push("/auth/login");
    router.refresh();
  };

  return (
    <Button onClick={logout} variant="outline">
      退出
    </Button>
  );
}
