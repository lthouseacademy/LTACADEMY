import Link from "next/link";
import type { ReactNode } from "react";

export const inputCls =
  "w-full rounded-lg border border-white/10 bg-base px-3 py-2 text-sm outline-none focus:border-brand";
export const btnPrimary =
  "rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-black hover:opacity-90 disabled:opacity-50";
export const btnGhost =
  "rounded-lg border border-white/20 px-4 py-2 text-sm hover:bg-white/10 disabled:opacity-50";
export const btnDanger =
  "rounded-lg border border-red-400/40 px-4 py-2 text-sm text-red-400 hover:bg-red-400/10 disabled:opacity-50";

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SLUG_HINT =
  "slug-ში დასაშვებია მხოლოდ პატარა ლათინური ასოები, ციფრები და ტირე (მაგ. sql-basics)";

export type Msg = { type: "ok" | "err"; text: string } | null;

export function Banner({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return (
    <p
      className={`mb-4 rounded-lg border px-4 py-3 text-sm ${
        msg.type === "ok"
          ? "border-brand/40 bg-brand/10 text-brand"
          : "border-red-400/40 bg-red-400/10 text-red-300"
      }`}
    >
      {msg.text}
    </p>
  );
}

export function Label({ text, children }: { text: string; children: ReactNode }) {
  return (
    <label className="block text-xs text-white/60">
      <span className="mb-1 block">{text}</span>
      {children}
    </label>
  );
}

export function Check({
  checked,
  onChange,
  text,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  text: string;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-brand"
      />
      {text}
    </label>
  );
}

export function AdminNav({ active }: { active: "courses" | "users" }) {
  const base = "rounded-lg px-4 py-2 text-sm font-semibold";
  const on = "bg-brand text-black";
  const off = "border border-white/20 hover:bg-white/10";
  return (
    <nav className="mb-6 flex gap-2">
      <Link href="/admin" className={`${base} ${active === "courses" ? on : off}`}>
        კურსები
      </Link>
      <Link href="/admin/users" className={`${base} ${active === "users" ? on : off}`}>
        მომხმარებლები
      </Link>
    </nav>
  );
}
