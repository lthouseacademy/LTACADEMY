"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/config";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/useUser";
import { loadCourseStates, type Resume } from "@/lib/resume";

type Course = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
};

export default function Home() {
  const { user } = useUser();
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [states, setStates] = useState<Map<string, Resume> | null>(null);
  const uid = user?.id;

  // მომხმარებლის მდგომარეობა თითო კურსზე (დაწყება / გაგრძელება / დასრულებულია)
  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    loadCourseStates(uid)
      .then((m) => !cancelled && setStates(m))
      .catch(() => !cancelled && setStates(new Map()));
    return () => {
      cancelled = true;
    };
  }, [uid]);

  useEffect(() => {
    supabase
      .from("courses")
      .select("id,title,slug,description")
      .eq("is_published", true)
      .order("sort_order")
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setCourses(data ?? []);
      });
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <section className="mb-14 text-center">
        <h1 className="text-4xl font-bold sm:text-5xl">
          კეთილი იყოს შენი მობრძანება <span className="text-brand">{SITE_NAME}</span>-ში
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-white/70">{SITE_TAGLINE}</p>
        {!user && (
          <div className="mt-8 flex justify-center gap-3">
            <Link
              href="/register"
              className="rounded-lg bg-brand px-6 py-3 font-semibold text-black hover:opacity-90"
            >
              რეგისტრაცია
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-white/20 px-6 py-3 hover:bg-white/10"
            >
              შესვლა
            </Link>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-6 text-2xl font-semibold">კურსები</h2>

        {error && <p className="text-red-400">კურსების ჩატვირთვა ვერ მოხერხდა: {error}</p>}
        {!error && courses === null && <p className="text-white/60">იტვირთება...</p>}
        {courses?.length === 0 && <p className="text-white/60">კურსები ჯერ არ დამატებულა.</p>}

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {courses?.map((c) => {
            const st = user ? states?.get(c.id) : undefined;
            const pending = !!user && states === null;
            let href = `/course/${c.slug}`;
            let label = "დაწყება";
            let cls = "bg-brand text-black hover:opacity-90";
            if (!user) {
              href = `/register?next=/course/${c.slug}`;
              label = "დაწყება უფასოდ";
            } else if (pending) {
              label = "...";
              cls = "bg-brand/50 text-black";
            } else if (st?.state === "done") {
              label = "დასრულებულია ✓";
              cls = "border border-brand/50 bg-brand/10 text-brand hover:bg-brand/20";
            } else if (st?.state === "active" && st.lessonId) {
              href = `/lesson/${st.lessonId}`;
              label = "გაგრძელება";
            }
            const pct = st && st.total ? Math.round((st.done / st.total) * 100) : 0;
            return (
              <div key={c.id} className="flex flex-col rounded-2xl border border-white/10 bg-surface p-6">
                <h3 className="text-xl font-bold text-brand">{c.title}</h3>
                <p className="mt-2 flex-1 text-white/70">{c.description}</p>
                {st && st.state !== "none" && (
                  <div className="mt-4">
                    <div className="flex justify-between text-xs text-white/60">
                      <span>
                        გავლილია {st.done} / {st.total}
                      </span>
                      <span className="font-semibold text-brand">{pct}%</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )}
                <Link href={href} className={`mt-6 rounded-lg px-4 py-2 text-center font-semibold ${cls}`}>
                  {label}
                </Link>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
