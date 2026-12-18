"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import AdminGuard from "@/components/AdminGuard";
import {
  Banner,
  Check,
  Label,
  SLUG_HINT,
  SLUG_RE,
  btnDanger,
  btnGhost,
  btnPrimary,
  inputCls,
  type Msg,
} from "@/components/admin-ui";
import { DELETE_HINT, deleteModulesWithLessons } from "@/lib/admin";
import { supabase } from "@/lib/supabase";

type Lesson = {
  id: string;
  module_id: string;
  title: string;
  description: string | null;
  video_url: string | null;
  sort_order: number;
};
type Mod = {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  sort_order: number;
  is_free: boolean;
  is_published: boolean;
  lessons: Lesson[];
};
type Course = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  promo_video_url?: string | null;
  is_published: boolean;
  sort_order: number;
  modules: Mod[];
};

type Common = { onMsg: (m: Msg) => void; onReload: () => void };

function CourseForm({ course, onMsg, onReload }: Common & { course: Course }) {
  const [title, setTitle] = useState(course.title);
  const [slug, setSlug] = useState(course.slug);
  const [description, setDescription] = useState(course.description ?? "");
  const [promoVideo, setPromoVideo] = useState(course.promo_video_url ?? "");
  const [sortOrder, setSortOrder] = useState(course.sort_order);
  const [published, setPublished] = useState(course.is_published);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!SLUG_RE.test(slug)) return onMsg({ type: "err", text: SLUG_HINT });
    setBusy(true);
    onMsg(null);
    const { error } = await supabase
      .from("courses")
      .update({
        title: title.trim(),
        slug,
        description: description.trim() || null,
        promo_video_url: promoVideo.trim() || null,
        sort_order: sortOrder,
        is_published: published,
      })
      .eq("id", course.id);
    setBusy(false);
    if (error) return onMsg({ type: "err", text: error.message });
    onMsg({ type: "ok", text: "კურსი შენახულია" });
    onReload();
  }

  return (
    <form onSubmit={save} className="space-y-4 rounded-2xl border border-white/10 bg-surface p-6">
      <h2 className="text-lg font-semibold">კურსის მონაცემები</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <Label text="დასახელება">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
        </Label>
        <Label text="slug">
          <input required value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} className={inputCls} />
        </Label>
        <Label text="რიგითობა">
          <input
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(Number(e.target.value))}
            className={inputCls}
          />
        </Label>
      </div>
      <Label text="აღწერა">
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
      </Label>
      <Label text="ვიდეო მთავარი გვერდისთვის — B2 ფაილის გზა (მაგ. LTAcademy/promo/sql.mp4) ან ბმული (YouTube, Google Drive). ჩანს რეგისტრაციამდეც">
        <input
          value={promoVideo}
          onChange={(e) => setPromoVideo(e.target.value)}
          placeholder="LTAcademy/promo/sql.mp4"
          className={inputCls}
        />
      </Label>
      <Check checked={published} onChange={setPublished} text="გამოქვეყნებულია (ყველას ჩანს)" />
      <button disabled={busy} className={btnPrimary}>
        {busy ? "ინახება..." : "შენახვა"}
      </button>
    </form>
  );
}

function LessonRow({ lesson, onMsg, onReload }: Common & { lesson: Lesson }) {
  const [title, setTitle] = useState(lesson.title);
  const [description, setDescription] = useState(lesson.description ?? "");
  const [videoUrl, setVideoUrl] = useState(lesson.video_url ?? "");
  const [sortOrder, setSortOrder] = useState(lesson.sort_order);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    onMsg(null);
    const { error } = await supabase
      .from("lessons")
      .update({
        title: title.trim(),
        description: description.trim() || null,
        video_url: videoUrl.trim() || null,
        sort_order: sortOrder,
      })
      .eq("id", lesson.id);
    setBusy(false);
    if (error) return onMsg({ type: "err", text: error.message });
    onMsg({ type: "ok", text: "გაკვეთილი შენახულია" });
    onReload();
  }

  async function remove() {
    if (!confirm(`წავშალოთ გაკვეთილი "${lesson.title}"?`)) return;
    setBusy(true);
    onMsg(null);
    const { error } = await supabase.from("lessons").delete().eq("id", lesson.id);
    setBusy(false);
    if (error) return onMsg({ type: "err", text: error.message + DELETE_HINT });
    onReload();
  }

  return (
    <div className="space-y-3 rounded-xl border border-white/10 bg-base/60 p-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_5rem]">
        <Label text="გაკვეთილის სახელი">
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
        </Label>
        <Label text="რიგითობა">
          <input type="number" value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} className={inputCls} />
        </Label>
      </div>
      <Label text="ვიდეო: ბმული (YouTube/mp4) ან ფაილის გზა, მაგ. LTAcademy/python/1.mp4">
        <input value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} className={inputCls} />
      </Label>
      <Label text="აღწერა">
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
      </Label>
      <div className="flex gap-2">
        <button onClick={save} disabled={busy || !title.trim()} className={btnPrimary}>
          შენახვა
        </button>
        <button onClick={remove} disabled={busy} className={btnDanger}>
          წაშლა
        </button>
        <Link href={`/lesson/${lesson.id}`} className={btnGhost}>
          ნახვა
        </Link>
      </div>
    </div>
  );
}

function ModuleCard({ mod, onMsg, onReload }: Common & { mod: Mod }) {
  const [title, setTitle] = useState(mod.title);
  const [description, setDescription] = useState(mod.description ?? "");
  const [sortOrder, setSortOrder] = useState(mod.sort_order);
  const [isFree, setIsFree] = useState(mod.is_free);
  const [published, setPublished] = useState(mod.is_published);
  const [busy, setBusy] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newVideo, setNewVideo] = useState("");

  async function save() {
    setBusy(true);
    onMsg(null);
    const { error } = await supabase
      .from("modules")
      .update({
        title: title.trim(),
        description: description.trim() || null,
        sort_order: sortOrder,
        is_free: isFree,
        is_published: published,
      })
      .eq("id", mod.id);
    setBusy(false);
    if (error) return onMsg({ type: "err", text: error.message });
    onMsg({ type: "ok", text: "მოდული შენახულია" });
    onReload();
  }

  async function remove() {
    if (!confirm(`წავშალოთ მოდული "${mod.title}" ყველა გაკვეთილით?`)) return;
    setBusy(true);
    onMsg(null);
    const error = await deleteModulesWithLessons([mod.id]);
    setBusy(false);
    if (error) return onMsg({ type: "err", text: error.message + DELETE_HINT });
    onReload();
  }

  async function addLesson(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    onMsg(null);
    const nextOrder = mod.lessons.reduce((m, l) => Math.max(m, l.sort_order), 0) + 1;
    const { error } = await supabase.from("lessons").insert({
      module_id: mod.id,
      title: newTitle.trim(),
      video_url: newVideo.trim() || null,
      sort_order: nextOrder,
    });
    setBusy(false);
    if (error) return onMsg({ type: "err", text: error.message });
    setNewTitle("");
    setNewVideo("");
    onReload();
  }

  return (
    <div className="space-y-4 rounded-2xl border border-white/10 bg-surface p-6">
      <div className="grid gap-3 sm:grid-cols-[1fr_5rem]">
        <Label text="მოდულის სახელი">
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
        </Label>
        <Label text="რიგითობა">
          <input type="number" value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} className={inputCls} />
        </Label>
      </div>
      <Label text="აღწერა">
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
      </Label>
      <div className="flex flex-wrap gap-6">
        <Check checked={isFree} onChange={setIsFree} text="უფასო (გაკვეთილები ხელმისაწვდომია)" />
        <Check checked={published} onChange={setPublished} text="გამოქვეყნებულია" />
      </div>
      <div className="flex gap-2">
        <button onClick={save} disabled={busy || !title.trim()} className={btnPrimary}>
          მოდულის შენახვა
        </button>
        <button onClick={remove} disabled={busy} className={btnDanger}>
          მოდულის წაშლა
        </button>
      </div>

      <div className="space-y-3 border-t border-white/10 pt-4">
        <h3 className="font-semibold">გაკვეთილები ({mod.lessons.length})</h3>
        {mod.lessons.map((l) => (
          <LessonRow key={l.id} lesson={l} onMsg={onMsg} onReload={onReload} />
        ))}
        <form onSubmit={addLesson} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Label text="ახალი გაკვეთილი">
            <input required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} className={inputCls} />
          </Label>
          <Label text="ვიდეო: ბმული ან ფაილის გზა (არასავალდებულო)">
            <input value={newVideo} onChange={(e) => setNewVideo(e.target.value)} className={inputCls} />
          </Label>
          <button disabled={busy} className={btnGhost}>
            + დამატება
          </button>
        </form>
      </div>
    </div>
  );
}

function CourseEditor() {
  const { id } = useParams<{ id: string }>();
  const [course, setCourse] = useState<Course | null>(null);
  const [missing, setMissing] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [newTitle, setNewTitle] = useState("");
  const [busy, setBusy] = useState(false);

  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from("courses")
      .select("*, modules(*, lessons(*))")
      .eq("id", id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) return setMsg({ type: "err", text: error.message });
        if (!data) return setMissing(true);
        const modules = ([...(data.modules ?? [])] as Mod[])
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((m) => ({
            ...m,
            lessons: [...(m.lessons ?? [])].sort((a, b) => a.sort_order - b.sort_order),
          }));
        setCourse({ ...(data as Course), modules });
      });
    return () => {
      cancelled = true;
    };
  }, [id, version]);

  async function addModule(e: React.FormEvent) {
    e.preventDefault();
    if (!course) return;
    setBusy(true);
    setMsg(null);
    const nextOrder = course.modules.reduce((m, x) => Math.max(m, x.sort_order), 0) + 1;
    const { error } = await supabase.from("modules").insert({
      course_id: course.id,
      title: newTitle.trim(),
      sort_order: nextOrder,
      is_free: false,
      is_published: false,
    });
    setBusy(false);
    if (error) return setMsg({ type: "err", text: error.message });
    setNewTitle("");
    setMsg({ type: "ok", text: "მოდული დაემატა (გამოუქვეყნებელია და ჩაკეტილი)" });
    reload();
  }

  if (missing) return <p className="p-8 text-center text-red-400">კურსი ვერ მოიძებნა</p>;
  if (!course) {
    return msg ? (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <Banner msg={msg} />
      </div>
    ) : (
      <p className="p-8 text-center text-white/60">იტვირთება...</p>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="mb-4 flex items-center justify-between">
        <Link href="/admin" className="text-sm text-white/60 hover:text-brand">
          ← ყველა კურსი
        </Link>
        <Link href={`/course/${course.slug}`} className="text-sm text-white/60 hover:text-brand">
          საიტზე ნახვა →
        </Link>
      </div>
      <h1 className="mb-6 text-3xl font-bold text-brand">{course.title}</h1>
      <Banner msg={msg} />

      <CourseForm course={course} onMsg={setMsg} onReload={reload} />

      <h2 className="mb-4 mt-10 text-2xl font-semibold">მოდულები ({course.modules.length})</h2>
      <div className="space-y-6">
        {course.modules.map((m) => (
          <ModuleCard key={m.id} mod={m} onMsg={setMsg} onReload={reload} />
        ))}
      </div>

      <form onSubmit={addModule} className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-dashed border-white/20 p-6">
        <div className="min-w-0 flex-1">
          <Label text="ახალი მოდული">
            <input required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} className={inputCls} />
          </Label>
        </div>
        <button disabled={busy} className={btnPrimary}>
          + მოდულის დამატება
        </button>
      </form>
    </div>
  );
}

export default function CourseEditPage() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-white/60">იტვირთება...</p>}>
      <AdminGuard>
        <CourseEditor />
      </AdminGuard>
    </Suspense>
  );
}
