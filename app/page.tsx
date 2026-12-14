"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/config";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/useUser";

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
          {courses?.map((c) => (
            <div
              key={c.id}
              className="flex flex-col rounded-2xl border border-white/10 bg-surface p-6"
            >
              <h3 className="text-xl font-bold text-brand">{c.title}</h3>
              <p className="mt-2 flex-1 text-white/70">{c.description}</p>
              <Link
                href={user ? `/course/${c.slug}` : `/register?next=/course/${c.slug}`}
                className="mt-6 rounded-lg bg-brand px-4 py-2 text-center font-semibold text-black hover:opacity-90"
              >
                {user ? "გაგრძელება" : "დაწყება უფასოდ"}
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
