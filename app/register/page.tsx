"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { safeNext } from "@/lib/useUser";

function RegisterForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    setBusy(false);
    if (error) return setError(error.message);
    if (data.session) router.push(next);
    else setInfo("რეგისტრაცია წარმატებულია. დაადასტურეთ ელ.ფოსტა და შემდეგ შედით სისტემაში.");
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-6 text-3xl font-bold">რეგისტრაცია</h1>
      <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-white/10 bg-surface p-6">
        <input
          required
          placeholder="სახელი და გვარი"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-base px-4 py-3 outline-none focus:border-brand"
        />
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
          minLength={6}
          placeholder="პაროლი (მინიმუმ 6 სიმბოლო)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-base px-4 py-3 outline-none focus:border-brand"
        />
        {error && <p className="text-sm text-red-400">{error}</p>}
        {info && <p className="text-sm text-brand">{info}</p>}
        <button
          disabled={busy}
          className="w-full rounded-lg bg-brand px-4 py-3 font-semibold text-black hover:opacity-90 disabled:opacity-50"
        >
          {busy ? "იგზავნება..." : "რეგისტრაცია"}
        </button>
      </form>
      <p className="mt-4 text-center text-white/70">
        უკვე გაქვთ ანგარიში?{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="text-brand">
          შესვლა
        </Link>
      </p>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
