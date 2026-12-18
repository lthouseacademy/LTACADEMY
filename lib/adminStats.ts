import { supabase } from "./supabase";

// ---------- კატალოგი (კურსები → მოდულები → გაკვეთილები) ----------

export type CLesson = { id: string; title: string };
export type CModule = { id: string; title: string; lessons: CLesson[] };
export type CCourse = { id: string; title: string; modules: CModule[]; total: number };

type RawLesson = { id: string; title: string; sort_order: number | null };
type RawModule = {
  id: string;
  title: string;
  sort_order: number | null;
  is_free: boolean | null;
  is_published: boolean | null;
  lessons: RawLesson[] | null;
};
type RawCourse = { id: string; title: string; modules: RawModule[] | null };

const bySort = <T extends { sort_order: number | null }>(a: T, b: T) =>
  (a.sort_order ?? 0) - (b.sort_order ?? 0);

// სტატისტიკაში ითვლება მხოლოდ გამოქვეყნებული კურსები და გამოქვეყნებული, უფასო (ღია) მოდულები,
// რადგან ჩაკეტილი მოდული მომხმარებელს ვერ გაუვლია.
export async function loadCatalog(): Promise<CCourse[]> {
  const { data, error } = await supabase
    .from("courses")
    .select(
      "id,title,sort_order,modules(id,title,sort_order,is_free,is_published,lessons(id,title,sort_order))"
    )
    .eq("is_published", true)
    .order("sort_order");
  if (error) throw new Error(error.message);

  return ((data ?? []) as unknown as RawCourse[]).map((c) => {
    const modules: CModule[] = [...(c.modules ?? [])]
      .filter((m) => m.is_published !== false && m.is_free !== false)
      .sort(bySort)
      .map((m) => ({
        id: m.id,
        title: m.title,
        lessons: [...(m.lessons ?? [])].sort(bySort).map((l) => ({ id: l.id, title: l.title })),
      }));
    return {
      id: c.id,
      title: c.title,
      modules,
      total: modules.reduce((n, m) => n + m.lessons.length, 0),
    };
  });
}

// ---------- მომხმარებლები ----------

export type OverviewRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  role: string;
  created_at: string;
  last_sign_in_at: string | null;
  email_confirmed_at: string | null;
  lessons_done: number;
  last_progress_at: string | null;
  total_seconds: number;
  course_ids: string[];
  per_module: { m: string; d: number }[];
};

const PAGE = 500;

export async function loadOverview(): Promise<OverviewRow[]> {
  const seen = new Map<string, OverviewRow>();
  for (let page = 0; page < 200; page++) {
    const from = page * PAGE;
    const { data, error } = await supabase.rpc("admin_users_overview").range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as OverviewRow[];
    const before = seen.size;
    for (const r of rows) seen.set(r.id, r);
    if (rows.length === 0 || seen.size === before) break;
  }
  return [...seen.values()];
}

export type Detail = {
  lessons: { lesson_id: string; completed_at: string }[];
  enrollments: { course_id: string; created_at: string }[];
  time: { module_id: string; seconds: number }[];
};

export async function loadDetail(userId: string): Promise<Detail> {
  const { data, error } = await supabase.rpc("admin_user_detail", { p_user_id: userId });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("წვდომა აკრძალულია");
  return data as Detail;
}

// ---------- გამოთვლები ----------

export type CourseStat = {
  course: CCourse;
  done: number;
  total: number;
  pct: number;
  enrolled: boolean;
  state: "none" | "active" | "done";
  doneByModule: Map<string, number>;
};

export type StageKind = "new" | "learning" | "finished";

export type UserView = {
  row: OverviewRow;
  name: string;
  lastActive: Date | null;
  totalDone: number;
  courses: CourseStat[];
  main: CourseStat | null;
  stageKind: StageKind;
  stage: string;
};

export function buildViews(rows: OverviewRow[], catalog: CCourse[]): UserView[] {
  return rows.map((row) => {
    const perModule = new Map(row.per_module.map((p) => [p.m, p.d]));

    const courses: CourseStat[] = catalog.map((course) => {
      const doneByModule = new Map<string, number>();
      let done = 0;
      for (const m of course.modules) {
        const d = Math.min(perModule.get(m.id) ?? 0, m.lessons.length);
        doneByModule.set(m.id, d);
        done += d;
      }
      const total = course.total;
      return {
        course,
        done,
        total,
        pct: total ? Math.round((done / total) * 100) : 0,
        enrolled: row.course_ids.includes(course.id),
        state: done === 0 ? "none" : total > 0 && done >= total ? "done" : "active",
        doneByModule,
      };
    });

    const totalDone = courses.reduce((n, c) => n + c.done, 0);
    const main = courses.reduce<CourseStat | null>(
      (best, c) => (c.done > 0 && (!best || c.done > best.done) ? c : best),
      null
    );

    let stageKind: StageKind = "new";
    let stage = "არ დაუწყია";
    if (main) {
      const next = main.course.modules.find(
        (m) => m.lessons.length > 0 && (main.doneByModule.get(m.id) ?? 0) < m.lessons.length
      );
      if (next) {
        stageKind = "learning";
        stage = `${next.title} (${main.doneByModule.get(next.id) ?? 0}/${next.lessons.length})`;
      } else {
        stageKind = "finished";
        stage = "კურსი დასრულებულია";
      }
    }

    const dates = [row.last_sign_in_at, row.last_progress_at]
      .filter((d): d is string => !!d)
      .map((d) => new Date(d));
    const lastActive = dates.length ? new Date(Math.max(...dates.map((d) => d.getTime()))) : null;

    return {
      row,
      name: row.full_name?.trim() || row.email || "უსახელო",
      lastActive,
      totalDone,
      courses,
      main,
      stageKind,
      stage,
    };
  });
}

export type FunnelStat = {
  course: CCourse;
  enrolled: number;
  started: number;
  half: number;
  finished: number;
  modules: { id: string; title: string; started: number; finished: number; lessons: number }[];
};

export function buildFunnels(views: UserView[], catalog: CCourse[]): FunnelStat[] {
  return catalog.map((course) => {
    const stats = views.map((v) => v.courses.find((c) => c.course.id === course.id)!);
    return {
      course,
      enrolled: stats.filter((s) => s.enrolled || s.done > 0).length,
      started: stats.filter((s) => s.done > 0).length,
      half: stats.filter((s) => s.total > 0 && s.pct >= 50).length,
      finished: stats.filter((s) => s.state === "done").length,
      modules: course.modules.map((m) => ({
        id: m.id,
        title: m.title,
        lessons: m.lessons.length,
        started: stats.filter((s) => (s.doneByModule.get(m.id) ?? 0) > 0).length,
        finished: stats.filter(
          (s) => m.lessons.length > 0 && (s.doneByModule.get(m.id) ?? 0) >= m.lessons.length
        ).length,
      })),
    };
  });
}

// ---------- ფორმატირება ----------

const DAY = 86_400_000;

export function fmtDate(iso: string | Date | null): string {
  if (!iso) return "—";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleDateString("ka-GE", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  return `${fmtDate(d)} ${d.toLocaleTimeString("ka-GE", { hour: "2-digit", minute: "2-digit" })}`;
}

export function fmtAgo(d: Date | null, now: number): string {
  if (!d) return "არასდროს";
  const days = Math.floor((now - d.getTime()) / DAY);
  if (days <= 0) return "დღეს";
  if (days === 1) return "გუშინ";
  if (days < 30) return `${days} დღის წინ`;
  return fmtDate(d);
}

export function fmtDuration(sec: number): string {
  if (!sec) return "—";
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  if (h === 0) return `${Math.max(m, 1)} წთ`;
  return `${h} სთ ${m} წთ`;
}

export function toCsv(views: UserView[]): string {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const head = [
    "სახელი",
    "ელ.ფოსტა",
    "რეგისტრაცია",
    "ბოლო შესვლა",
    "ბოლო გაკვეთილი",
    "გავლილი გაკვეთილები",
    "კურსი",
    "პროგრესი %",
    "ეტაპი",
    "ელ.ფოსტა დადასტურებულია",
  ];
  const lines = views.map((v) =>
    [
      v.name,
      v.row.email ?? "",
      fmtDate(v.row.created_at),
      fmtDate(v.row.last_sign_in_at),
      fmtDate(v.row.last_progress_at),
      v.totalDone,
      v.main?.course.title ?? "",
      v.main?.pct ?? 0,
      v.stage,
      v.row.email_confirmed_at ? "კი" : "არა",
    ]
      .map(esc)
      .join(",")
  );
  return "\uFEFF" + [head.map(esc).join(","), ...lines].join("\r\n");
}
