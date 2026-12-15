"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useIsAdmin } from "@/lib/useUser";

// ბავშვი კომპონენტები იტვირთება მხოლოდ მას შემდეგ, რაც დადასტურდება რომ მომხმარებელი ადმინია.
// რეალურ დაცვას ბაზის RLS პოლისები იძლევა; ეს მხოლოდ UI-ს იცავს.
export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAdmin, loading } = useIsAdmin();

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [loading, user, pathname, router]);

  if (loading || !user) return <p className="p-8 text-center text-white/60">იტვირთება...</p>;
  if (!isAdmin) return <p className="p-8 text-center text-red-400">წვდომა აკრძალულია</p>;
  return <>{children}</>;
}
