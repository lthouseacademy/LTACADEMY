"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/useUser";
import SecureVideo from "@/components/SecureVideo";
import VideoPlayer from "@/components/VideoPlayer";
import { parseVideo } from "@/lib/video";
import { trackLesson } from "@/lib/resume";
import { loadCompleted, markCompleted, readCachedCompleted, unmarkCompleted } from "@/lib/progress";

type Sibling = { id: string; title: string; sort_order: number };
type Data = {
  lesson: { id: string; title: string; description: string | null; video_url: string | null };
  moduleTitle: string;
  course: { id: string; title: string; slug: string } | null;
  siblings: Sibling[];
};

function LessonContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading } = useUser();
  const uid = user?.id;
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [watchedId, setWatchedId] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!uid) {
      router.replace(`/register?next=${encodeURIComponent(`/lesson/${id}`)}`);
      return;
    }
    let cancelled = false;

    (async () => {
      const { data: l, error } = await supabase
        .from("lessons")
        .select("id,title,description,video_url,module_id,modules(id,title,courses(id,title,slug))")
        .eq("id", id)
        .maybeSingle();
      if (cancelled) return;
      if (error || !l) {
        setError("გაკვეთილი ვერ მოიძებნა ან ჩაკეტილია");
        return;
      }
      /* eslint-disable @typescript-eslint/no-explicit-any */
      const mod: any = Array.isArray(l.modules) ? l.modules[0] : l.modules;
      const course: any = Array.isArray(mod?.courses) ? mod.courses[0] : mod?.courses;
      /* eslint-enable @typescript-eslint/no-explicit-any */

      const { data: sib } = await supabase
        .from("lessons")
        .select("id,title,sort_order")
        .eq("module_id", l.module_id)
        .order("sort_order");
      if (cancelled) return;

      setError(null);
      // ✓ მაშინვე გამოჩნდეს ბრაუზერის ასლიდან, სერვერის ლოდინის გარეშე
      setDone(readCachedCompleted(uid, ((sib ?? []) as Sibling[]).map((x) => x.id)));
      setData({
        lesson: {
          id: l.id,
          title: l.title,
          description: l.description,
          video_url: l.video_url,
        },
        moduleTitle: mod?.title ?? "",
        course: course ? { id: course.id, title: course.title, slug: course.slug } : null,
        siblings: (sib ?? []) as Sibling[],
      });

      // ბაზაში ვინახავთ, სადამდე მივიდა მომხმარებელი ამ კურსში (სხვა მოწყობილობიდან გასაგრძელებლად)
      if (course?.id) trackLesson(uid, course.id, l.id);
    })();

    return () => {
      cancelled = true;
    };
  }, [uid, loading, id, router]);

  // გავლილი გაკვეთილების ჩატვირთვა ამ მოდულისთვის
  const siblingKey = data?.siblings.map((s) => s.id).join(",") ?? "";
  useEffect(() => {
    if (!uid || !siblingKey) return;
    let cancelled = false;
    loadCompleted(uid, siblingKey.split(",")).then((set) => {
      if (!cancelled) setDone((prevSet) => new Set([...set, ...prevSet]));
    });
    return () => {
      cancelled = true;
    };
  }, [uid, siblingKey]);

  if (error) return <p className="p-8 text-center text-red-400">{error}</p>;
  if (!data || data.lesson.id !== id) {
    return <p className="p-8 text-center text-white/60">იტვირთება...</p>;
  }

  const { lesson, moduleTitle, course, siblings } = data;
  const raw = lesson.video_url?.trim() ?? "";
  // ბმული (YouTube/Vimeo/mp4) ან ფაილის გზა B2-ზე (მაგ. LTAcademy/python/1.mp4)
  const isStored = raw !== "" && !/^https?:\/\//i.test(raw);
  const video = isStored ? null : parseVideo(raw);
  const hasVideo = isStored || video !== null;
  const idx = siblings.findIndex((s) => s.id === lesson.id);
  const prev = idx > 0 ? siblings[idx - 1] : null;
  const next = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;

  // ფაილური ვიდეო (B2 / mp4): ბოლომდე ნახვა + "შემდეგი" ავტომატურად ჩათვლის.
  // ტექსტური და YouTube/Vimeo გაკვეთილი მხოლოდ ღილაკით ჩაითვლება.
  const needsWatch = isStored || video?.kind === "file";
  const doneCount = siblings.filter((s) => done.has(s.id)).length;
  const percent = siblings.length ? Math.round((doneCount / siblings.length) * 100) : 0;

  const isDone = done.has(lesson.id);

  // "შემდეგი" / "დასრულება": ჩაითვლება მხოლოდ თუ ვიდეო ბოლომდე ნახულია
  function completeIfWatched() {
    if (!uid || isDone || !needsWatch || watchedId !== lesson.id) return;
    setDone((prevSet) => new Set(prevSet).add(lesson.id));
    markCompleted(uid, lesson.id);
  }

  // ღილაკი: ხელით ჩათვლა / გაუქმება
  function toggleDone() {
    if (!uid) return;
    if (isDone) {
      setDone((prevSet) => {
        const n = new Set(prevSet);
        n.delete(lesson.id);
        return n;
      });
      unmarkCompleted(uid, lesson.id);
    } else {
      setDone((prevSet) => new Set(prevSet).add(lesson.id));
      markCompleted(uid, lesson.id);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <Link
        href={course ? `/course/${course.slug}` : "/"}
        className="text-sm text-white/60 hover:text-brand"
      >
        ← {course ? course.title : "ყველა კურსი"}
      </Link>
      <div className="text-center">
        {moduleTitle && <p className="mt-4 text-sm text-white/50">{moduleTitle}</p>}
        <h1 className="mt-1 text-3xl font-bold text-brand">{lesson.title}</h1>
        {siblings.length > 0 && (
          <div className="mx-auto mt-4 max-w-sm">
            <div className="flex justify-between text-xs text-white/60">
              <span>
                გავლილია {doneCount} / {siblings.length}
              </span>
              <span className="font-semibold text-brand">{percent}%</span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-brand transition-all duration-500"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {hasVideo && (
      <div className="mt-6">
        {isStored ? (
          <SecureVideo
            key={lesson.id}
            lessonId={lesson.id}
            title={lesson.title}
            onWatched={() => setWatchedId(lesson.id)}
          />
        ) : video?.kind === "youtube" || video?.kind === "vimeo" ? (
          <div className="aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black">
            <iframe
              src={video.src}
              title={lesson.title}
              className="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        ) : video?.kind === "file" ? (
          <VideoPlayer
            key={lesson.id}
            src={video.src}
            title={lesson.title}
            storageKey={lesson.id}
            onWatched={() => setWatchedId(lesson.id)}
          />
        ) : video?.kind === "link" ? (
          <a
            href={video.src}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block rounded-lg bg-brand px-5 py-3 font-semibold text-black hover:opacity-90"
          >
            ვიდეოს გახსნა ახალ ფანჯარაში
          </a>
        ) : null}
      </div>
      )}

      {lesson.description && (
        <p className="mt-6 whitespace-pre-line text-white/80">{lesson.description}</p>
      )}

      <div className="mt-8 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        {prev ? (
          <Link
            href={`/lesson/${prev.id}`}
            className="justify-self-start rounded-lg border border-white/20 px-4 py-2 text-sm hover:bg-white/10"
          >
            ← წინა
          </Link>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={toggleDone}
          title={isDone ? "დააჭირე გასაუქმებლად" : undefined}
          className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
            isDone
              ? "border-brand bg-brand/15 text-brand hover:bg-brand/25"
              : "border-white/20 text-white/80 hover:border-brand hover:text-brand"
          }`}
        >
          {isDone ? "✓ გავლილია" : "გავლილად ჩათვლა"}
        </button>
        {next ? (
          <Link
            href={`/lesson/${next.id}`}
            onClick={completeIfWatched}
            className="justify-self-end rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-black hover:opacity-90"
          >
            შემდეგი →
          </Link>
        ) : (
          <Link
            href={course ? `/course/${course.slug}` : "/"}
            onClick={completeIfWatched}
            className="justify-self-end rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-black hover:opacity-90"
          >
            დასრულება ✓
          </Link>
        )}
      </div>

      {siblings.length > 1 && (
        <div className="mt-10 rounded-2xl border border-white/10 bg-surface p-6">
          <h2 className="mb-3 font-semibold">მოდულის გაკვეთილები</h2>
          <ul className="space-y-2">
            {siblings.map((s, i) => (
              <li key={s.id}>
                <Link
                  href={`/lesson/${s.id}`}
                  className={s.id === lesson.id ? "text-brand" : "text-white/80 hover:text-brand"}
                >
                  {done.has(s.id) ? (
                    <span className="mr-1 inline-block w-5 font-bold text-brand">✓</span>
                  ) : (
                    <span className="mr-1">{i + 1}.</span>
                  )}{" "}
                  <span className={done.has(s.id) && s.id !== lesson.id ? "text-white/60" : ""}>{s.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function LessonPage() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-white/60">იტვირთება...</p>}>
      <LessonContent />
    </Suspense>
  );
}
