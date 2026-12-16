"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SITE_NAME } from "@/lib/config";
import { supabase } from "@/lib/supabase";
import { useIsAdmin } from "@/lib/useUser";

export default function Header() {
  const { user, userLoading: loading, isAdmin } = useIsAdmin();
  const router = useRouter();

  async function logout() {
    await supabase.auth.signOut();
    router.push("/");
  }

  const name = (user?.user_metadata?.full_name as string | undefined) || user?.email;

  return (
    <header className="border-b border-white/10 bg-base/90 backdrop-blur sticky top-0 z-10">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-3">
          <Image
            src="/logo.png"
            alt={SITE_NAME}
            width={44}
            height={44}
            className="rounded-full"
            priority
          />
          <span className="text-xl font-bold text-brand">{SITE_NAME}</span>
        </Link>

        <nav className="flex items-center gap-3">
          {loading ? null : user ? (
            <>
              {isAdmin && (
                <Link
                  href="/admin"
                  className="rounded-lg bg-brand/15 px-4 py-2 text-sm font-semibold text-brand hover:bg-brand/25"
                >
                  ადმინი
                </Link>
              )}
              <span className="hidden text-sm text-white/70 sm:inline">{name}</span>
              <button
                onClick={logout}
                className="rounded-lg border border-white/20 px-4 py-2 text-sm hover:bg-white/10"
              >
                გასვლა
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg border border-white/20 px-4 py-2 text-sm hover:bg-white/10"
              >
                შესვლა
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-black hover:opacity-90"
              >
                რეგისტრაცია
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
