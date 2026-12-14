"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { safeNext } from "@/lib/useUser";

function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return setError("ელ.ფოსტა ან პაროლი არასწორია");
    router.push(next);
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-6 text-3xl font-bold">შესვლა</h1>
      <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-white/10 bg-surface p-6">
        <input
          required
          type="email"
          placeholder="ელ.ფოსტა"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-base px-4 py-3 outline-none focus:border-brand"
        />
        <input
          required
          type="password"
          placeholder="პაროლი"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-base px-4 py-3 outline-none focus:border-brand"
        />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button
          disabled={busy}
          className="w-full rounded-lg bg-brand px-4 py-3 font-semibold text-black hover:opacity-90 disabled:opacity-50"
        >
          {busy ? "იგზავნება..." : "შესვლა"}
        </button>
      </form>
      <p className="mt-4 text-center text-white/70">
        ანგარიში არ გაქვთ?{" "}
        <Link href={`/register?next=${encodeURIComponent(next)}`} className="text-brand">
          რეგისტრაცია
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
