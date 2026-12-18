"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/config";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/useUser";
import { loadCourseStates, type Resume } from "@/lib/resume";
import PromoVideoStored from "@/components/PromoVideo";
import { parsePromoVideo } from "@/lib/video";

type Course = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  promo_video_url?: string | null;
};

function PromoVideo({ courseId, url, title }: { courseId: string; url: string | null | undefined; title: string }) {
  // B2-ზე ატვირთული ფაილის გზა (http-ის გარეშე), მაგ. LTAcademy/promo/sql.mp4
  if (url && url.trim() !== "" && !/^https?:\/\//i.test(url.trim())) {
    return <PromoVideoStored courseId={courseId} title={title} />;
  }
  const video = parsePromoVideo(url);
  const box = "aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black";

  if (video?.kind === "drive" || video?.kind === "youtube" || video?.kind === "vimeo") {
    return (
      <div className={`${box} relative`}>
        {/* Google Drive-ის ჩაშენებულ ვიდეოში "ახალ ფანჯარაში გახსნის" ღილაკს ვფარავთ */}
        {video.kind === "drive" && (
          <div aria-hidden className="absolute right-0 top-0 z-10 h-16 w-16 bg-black" />
        )}
        <iframe
          src={video.src}
          title={title}
          className="h-full w-full"
          loading="lazy"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    );
  }
  if (video?.kind === "file") {
    return (
      <div className={box}>
        <video src={video.src} controls playsInline preload="metadata" className="h-full w-full" />
      </div>
    );
  }
  if (video?.kind === "link") {
    return (
      <div className={`${box} flex items-center justify-center`}>
        <a
          href={video.src}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg bg-brand px-5 py-3 font-semibold text-black hover:opacity-90"
        >
          ვიდეოს ნახვა
        </a>
      </div>
    );
  }
  return (
    <div className={`${box} flex items-center justify-center bg-surface text-white/50`}>
      ვიდეო მალე დაემატება
    </div>
  );
}

// რეგისტრაციამდე: თითო კურსი ცალკე რიგად, ვიდეო და ტექსტი მონაცვლეობით (მარჯვნივ / მარცხნივ)
function GuestHome({
  courses,
  error,
}: {
  courses: Course[] | null;
  error: string | null;
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <section className="mb-16 text-center">
        <h1 className="text-4xl font-bold sm:text-5xl">
          კეთილი იყოს შენი მობრძანება <span className="text-brand">{SITE_NAME}</span>-ში
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-white/70">{SITE_TAGLINE}</p>
        <div className="mt-8 flex justify-center gap-3">
          <Link
            href="/register"
            className="rounded-lg bg-brand px-6 py-3 font-semibold text-black hover:opacity-90"
          >
            რეგისტრაცია
          </Link>
          <Link href="/login" className="rounded-lg border border-white/20 px-6 py-3 hover:bg-white/10">
            შესვლა
          </Link>
        </div>
      </section>

      {error && <p className="text-red-400">კურსების ჩატვირთვა ვერ მოხერხდა: {error}</p>}
      {!error && courses === null && <p className="text-center text-white/60">იტვირთება...</p>}
      {courses?.length === 0 && <p className="text-center text-white/60">კურსები ჯერ არ დამატებულა.</p>}

      <div className="space-y-16 lg:space-y-24">
        {courses?.map((c, i) => {
          const videoOnRight = i % 2 === 0; // 1-ლი: ვიდეო მარჯვნივ, მე-2: მარცხნივ, მე-3: მარჯვნივ...
          return (
            <section key={c.id} className="grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
              <div className={videoOnRight ? "lg:order-2" : "lg:order-1"}>
                <PromoVideo courseId={c.id} url={c.promo_video_url} title={c.title} />
              </div>
              <div className={videoOnRight ? "lg:order-1" : "lg:order-2"}>
                <h2 className="text-3xl font-bold text-brand">{c.title}</h2>
                {c.description && (
                  <p className="mt-4 whitespace-pre-line text-lg text-white/70">{c.description}</p>
                )}
                <Link
                  href={`/register?next=/course/${c.slug}`}
                  className="mt-8 inline-block rounded-lg bg-brand px-6 py-3 font-semibold text-black hover:opacity-90"
                >
                  დაწყება უფასოდ
                </Link>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export default function Home() {
  const { user, loading } = useUser();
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
    let cancelled = false;
    async function load() {
      let res = await supabase
        .from("courses")
        .select("id,title,slug,description,promo_video_url")
        .eq("is_published", true)
        .order("sort_order");
      // თუ promo_video_url სვეტი ბაზაში ჯერ არ არის (SQL არ გაუშვიათ), ძველი ველებით ვტვირთავთ
      if (res.error) {
        res = (await supabase
          .from("courses")
          .select("id,title,slug,description")
          .eq("is_published", true)
          .order("sort_order")) as typeof res;
      }
      if (cancelled) return;
      if (res.error) setError(res.error.message);
      else setCourses((res.data ?? []) as Course[]);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // ავტორიზაციის შემოწმებისას არაფერს ვაჩვენებთ, რომ სტუმრის გვერდი წამით არ აციმციმდეს
  if (loading) return <div className="min-h-[60vh]" />;
  if (!user) return <GuestHome courses={courses} error={error} />;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <section className="mb-14 text-center">
        <h1 className="text-4xl font-bold sm:text-5xl">
          კეთილი იყოს შენი მობრძანება <span className="text-brand">{SITE_NAME}</span>-ში
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-white/70">{SITE_TAGLINE}</p>
      </section>

      <section>
        <h2 className="mb-6 text-2xl font-semibold">კურსები</h2>

        {error && <p className="text-red-400">კურსების ჩატვირთვა ვერ მოხერხდა: {error}</p>}
        {!error && courses === null && <p className="text-white/60">იტვირთება...</p>}
        {courses?.length === 0 && <p className="text-white/60">კურსები ჯერ არ დამატებულა.</p>}

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {courses?.map((c) => {
            const st = states?.get(c.id);
            const pending = states === null;
            let href = `/course/${c.slug}`;
            let label = "დაწყება";
            let cls = "bg-brand text-black hover:opacity-90";
            if (pending) {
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
