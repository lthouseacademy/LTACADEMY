"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/useUser";
import { loadCompleted, readCachedCompleted } from "@/lib/progress";
import { computeResume, loadPosition } from "@/lib/resume";

type Lesson = { id: string; title: string; sort_order: number };
type Module = {
  id: string;
  title: string;
  description: string | null;
  sort_order: number;
  is_free: boolean;
  is_published: boolean;
  lessons: Lesson[];
};
type Course = { id: string; title: string; description: string | null; modules: Module[] };

function CourseContent() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { user, loading } = useUser();
  const [course, setCourse] = useState<Course | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [position, setPosition] = useState<string | null>(null);
  const [synced, setSynced] = useState(false); // ბაზიდან პროგრესი და პოზიცია უკვე ჩაიტვირთა

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(`/register?next=${encodeURIComponent(`/course/${slug}`)}`);
      return;
    }

    (async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("id,title,description,modules(id,title,description,sort_order,is_free,is_published,lessons(id,title,sort_order))")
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

      const pos = await loadPosition(user.id, data.id);

      const modules = [...(data.modules as Module[])].sort((a, b) => a.sort_order - b.sort_order);
      modules.forEach((m) => m.lessons?.sort((a, b) => a.sort_order - b.sort_order));
      const lessonIds = modules.flatMap((m) => (m.lessons ?? []).map((l) => l.id));
      setDone(readCachedCompleted(user.id, lessonIds)); // მყისიერად ბრაუზერის ასლიდან
      setPosition(pos);
      setCourse({ ...(data as Course), modules });
      loadCompleted(user.id, lessonIds).then((set) => {
        setDone((prev) => new Set([...set, ...prev]));
        setSynced(true);
      });
    })();
  }, [user, loading, slug, router]);

  if (error) return <p className="p-8 text-center text-red-400">{error}</p>;
  if (!course) return <p className="p-8 text-center text-white/60">იტვირთება...</p>;

  const resume = computeResume(course.modules, done, position);
  const resumeTitle = course.modules.flatMap((m) => m.lessons ?? []).find((l) => l.id === resume.lessonId)?.title;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <Link href="/" className="text-sm text-white/60 hover:text-brand">
        ← ყველა კურსი
      </Link>
      <h1 className="mt-3 text-4xl font-bold text-brand">{course.title}</h1>
      <p className="mt-2 text-white/70">{course.description}</p>

      {synced && resume.lessonId && (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {resume.state === "done" ? (
            <>
              <span className="rounded-lg border border-brand/50 bg-brand/10 px-5 py-3 font-semibold text-brand">
                ✓ კურსი დასრულებულია
              </span>
              <Link
                href={`/lesson/${resume.firstLessonId}`}
                className="rounded-lg border border-white/20 px-5 py-3 text-sm hover:bg-white/10"
              >
                თავიდან გადახედვა
              </Link>
            </>
          ) : (
            <>
              <Link
                href={`/lesson/${resume.lessonId}`}
                className="rounded-lg bg-brand px-6 py-3 font-semibold text-black hover:opacity-90"
              >
                {resume.state === "active" ? "გაგრძელება" : "დაწყება"}
              </Link>
              {resume.state === "active" && resumeTitle && (
                <span className="text-sm text-white/60">შემდეგი: {resumeTitle}</span>
              )}
            </>
          )}
        </div>
      )}

      <div className="mt-10 space-y-4">
        {course.modules.map((m) => {
          const open = m.is_free;
          const total = m.lessons?.length ?? 0;
          const doneN = (m.lessons ?? []).filter((l) => done.has(l.id)).length;
          const pct = total ? Math.round((doneN / total) * 100) : 0;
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

              {open && total > 0 && (
                <div className="mt-4">
                  <div className="flex justify-between text-xs text-white/60">
                    <span>
                      გავლილია {doneN} / {total}
                    </span>
                    <span className="font-semibold text-brand">{pct}%</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )}

              {open && (
                <ul className="mt-4 space-y-2 border-t border-white/10 pt-4 text-white/80">
                  {m.lessons?.length ? (
                    m.lessons.map((l, i) => (
                      <li key={l.id}>
                        <Link
                          href={`/lesson/${l.id}`}
                          className={done.has(l.id) ? "text-white/60 hover:text-brand" : "hover:text-brand"}
                        >
                          {done.has(l.id) ? (
                            <span className="mr-1 inline-block w-5 font-bold text-brand">✓</span>
                          ) : (
                            <span className="mr-1">{i + 1}.</span>
                          )}{" "}
                          {l.title}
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
