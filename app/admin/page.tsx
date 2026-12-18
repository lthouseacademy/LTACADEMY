"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import AdminGuard from "@/components/AdminGuard";
import {
  AdminNav,
  Banner,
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

type Course = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  is_published: boolean;
  sort_order: number;
};

function CoursesAdmin() {
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");

  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from("courses")
      .select("id,title,slug,description,is_published,sort_order")
      .order("sort_order")
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setMsg({ type: "err", text: error.message });
        else setCourses((data ?? []) as Course[]);
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!SLUG_RE.test(slug)) return setMsg({ type: "err", text: SLUG_HINT });
    setBusy(true);
    setMsg(null);
    const nextOrder = (courses ?? []).reduce((m, c) => Math.max(m, c.sort_order), 0) + 1;
    const { error } = await supabase.from("courses").insert({
      title: title.trim(),
      slug,
      description: description.trim() || null,
      sort_order: nextOrder,
      is_published: false,
    });
    setBusy(false);
    if (error) return setMsg({ type: "err", text: error.message });
    setTitle("");
    setSlug("");
    setDescription("");
    setMsg({ type: "ok", text: "კურსი დაემატა (გამოუქვეყნებელია, გახსენით და დაამატეთ მოდულები)" });
    reload();
  }

  async function togglePublish(c: Course) {
    setMsg(null);
    const { error } = await supabase
      .from("courses")
      .update({ is_published: !c.is_published })
      .eq("id", c.id);
    if (error) return setMsg({ type: "err", text: error.message });
    reload();
  }

  async function remove(c: Course) {
    if (!confirm(`წავშალოთ კურსი "${c.title}" მოდულებისა და გაკვეთილების ჩათვლით?`)) return;
    setMsg(null);
    const { data: mods, error: modsError } = await supabase
      .from("modules")
      .select("id")
      .eq("course_id", c.id);
    if (modsError) return setMsg({ type: "err", text: modsError.message });
    const err1 = await deleteModulesWithLessons((mods ?? []).map((m) => m.id as string));
    if (err1) return setMsg({ type: "err", text: err1.message + DELETE_HINT });
    const { error } = await supabase.from("courses").delete().eq("id", c.id);
    if (error) return setMsg({ type: "err", text: error.message + DELETE_HINT });
    setMsg({ type: "ok", text: "კურსი წაიშალა" });
    reload();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <AdminNav active="courses" />
      <h1 className="mb-6 text-3xl font-bold">ადმინი: კურსები</h1>
      <Banner msg={msg} />

      <form onSubmit={create} className="mb-10 space-y-4 rounded-2xl border border-white/10 bg-surface p-6">
        <h2 className="text-lg font-semibold">ახალი კურსი</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Label text="დასახელება">
            <input required value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          </Label>
          <Label text="slug (მისამართი, მაგ. sql-basics)">
            <input required value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} className={inputCls} />
          </Label>
        </div>
        <Label text="აღწერა">
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={inputCls}
          />
        </Label>
        <button disabled={busy} className={btnPrimary}>
          {busy ? "იგზავნება..." : "დამატება"}
        </button>
      </form>

      {courses === null && !msg && <p className="text-white/60">იტვირთება...</p>}
      {courses?.length === 0 && <p className="text-white/60">კურსები ჯერ არ დამატებულა.</p>}

      <div className="space-y-3">
        {courses?.map((c) => (
          <div
            key={c.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-surface p-4"
          >
            <div className="min-w-0">
              <p className="font-semibold">{c.title}</p>
              <p className="text-sm text-white/50">
                /{c.slug} ·{" "}
                <span className={c.is_published ? "text-brand" : "text-white/50"}>
                  {c.is_published ? "გამოქვეყნებულია" : "დამალულია"}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/admin/course/${c.id}`} className={btnPrimary}>
                რედაქტირება
              </Link>
              <button onClick={() => togglePublish(c)} className={btnGhost}>
                {c.is_published ? "დამალვა" : "გამოქვეყნება"}
              </button>
              <button onClick={() => remove(c)} className={btnDanger}>
                წაშლა
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-white/60">იტვირთება...</p>}>
      <AdminGuard>
        <CoursesAdmin />
      </AdminGuard>
    </Suspense>
  );
}
