"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export function useUser() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      setLoading(false);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  return { user, loading };
}

// ადმინის შემოწმება: profiles.role === "admin" (RLS-ს მხოლოდ საკუთარი სტრიქონი ჩანს)
export function useIsAdmin() {
  const { user, loading: userLoading } = useUser();
  const uid = user?.id;
  const [result, setResult] = useState<{ uid: string; admin: boolean } | null>(null);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    supabase
      .from("profiles")
      .select("role")
      .eq("id", uid)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setResult({ uid, admin: data?.role === "admin" });
      });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const checked = !!uid && result?.uid === uid;
  return {
    user,
    userLoading,
    isAdmin: checked && !!result?.admin,
    loading: userLoading || (!!uid && !checked),
  };
}

// მხოლოდ საიტის შიდა მისამართები (უსაფრთხოებისთვის)
export function safeNext(next: string | null): string {
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  return "/";
}
