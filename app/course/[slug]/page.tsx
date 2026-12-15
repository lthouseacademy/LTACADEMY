"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/useUser";

type Lesson = { id: string; title: string; sort_order: number };
type Module = {
  id: string;
  title: string;
  description: string | null;
  sort_order: number;
  is_free: boolean;
  lessons: Lesson[];
};
type Course = { id: string; title: string; description: string | null; modules: Module[] };

function CourseContent() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { user, loading } = useUser();
  const [course, setCourse] = useState<Course | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(`/register?next=${encodeURIComponent(`/course/${slug}`)}`);
      return;
    }

    (async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("id,title,description,modules(id,title,description,sort_order,is_free,lessons(id,title,sort_order))")
        .eq("slug", slug)
        .single();

      if (error || !data) {
        setError("კურსი ვერ მოიძებნა");
        return;
      }

      // მომხმარებლის ჩაწერა კურსზე (თუ უკვე არის, არაფერი შეიცვლება)
      await supabase
        .from("enrollments")
        .upsert(
          { user_id: user.id, course_id: data.id },
          { onConflict: "user_id,course_id", ignoreDuplicates: true }
        );

      const modules = [...(data.modules as Module[])].sort((a, b) => a.sort_order - b.sort_order);
      modules.forEach((m) => m.lessons?.sort((a, b) => a.sort_order - b.sort_order));
      setCourse({ ...(data as Course), modules });
    })();
  }, [user, loading, slug, router]);

  if (error) return <p className="p-8 text-center text-red-400">{error}</p>;
  if (!course) return <p className="p-8 text-center text-white/60">იტვირთება...</p>;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <Link href="/" className="text-sm text-white/60 hover:text-brand">
        ← ყველა კურსი
      </Link>
      <h1 className="mt-3 text-4xl font-bold text-brand">{course.title}</h1>
      <p className="mt-2 text-white/70">{course.description}</p>

      <div className="mt-10 space-y-4">
        {course.modules.map((m) => {
          const open = m.is_free;
          return (
            <div
              key={m.id}
              className={`rounded-2xl border p-6 ${
                open ? "border-brand/40 bg-surface" : "border-white/10 bg-surface/50 opacity-70"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold">{m.title}</h2>
                  <p className="mt-1 text-white/60">{m.description}</p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                    open ? "bg-brand text-black" : "bg-white/10 text-white/70"
                  }`}
                >
                  {open ? "უფასო" : "🔒 ჩაკეტილი"}
                </span>
              </div>

              {open && (
                <ul className="mt-4 space-y-2 border-t border-white/10 pt-4 text-white/80">
                  {m.lessons?.length ? (
                    m.lessons.map((l, i) => (
                      <li key={l.id}>
                        <Link href={`/lesson/${l.id}`} className="hover:text-brand">
                          {i + 1}. {l.title}
                        </Link>
                      </li>
                    ))
                  ) : (
                    <li className="text-white/50">გაკვეთილები მალე დაემატება</li>
                  )}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function CoursePage() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-white/60">იტვირთება...</p>}>
      <CourseContent />
    </Suspense>
  );
}
