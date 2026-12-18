"use client";

import { Fragment, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import AdminGuard from "@/components/AdminGuard";
import { AdminNav, btnGhost, inputCls } from "@/components/admin-ui";
import {
  buildFunnels,
  buildViews,
  fmtAgo,
  fmtDate,
  fmtDateTime,
  fmtDuration,
  loadCatalog,
  loadDetail,
  loadOverview,
  toCsv,
  type CCourse,
  type Detail,
  type StageKind,
  type UserView,
} from "@/lib/adminStats";

const DAY = 86_400_000;
const PAGE_SIZE = 50;

type Filter = "all" | "new" | "learning" | "finished" | "active7" | "inactive30" | "unconfirmed" | "admin";
type Sort = "joined" | "active" | "progress" | "name";

const FILTERS: [Filter, string][] = [
  ["all", "ყველა"],
  ["new", "არ დაუწყიათ"],
  ["learning", "სწავლობენ"],
  ["finished", "დაასრულეს კურსი"],
  ["active7", "აქტიური (7 დღე)"],
  ["inactive30", "არააქტიური (30+ დღე)"],
  ["unconfirmed", "ელ.ფოსტა არ დაუდასტურებია"],
  ["admin", "ადმინები"],
];

const SORTS: [Sort, string][] = [
  ["joined", "რეგისტრაციის მიხედვით (ახალი)"],
  ["active", "ბოლო აქტივობით"],
  ["progress", "პროგრესით"],
  ["name", "სახელით"],
];

const STAGE_STYLE: Record<StageKind, string> = {
  new: "bg-white/10 text-white/70",
  learning: "bg-brand/15 text-brand",
  finished: "bg-brand text-black",
};

function Bar({ pct, className = "" }: { pct: number; className?: string }) {
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-white/10 ${className}`}>
      <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, pct)}%` }} />
    </div>
  );
}

function Tile({ value, label, hint }: { value: number | string; label: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-surface p-4" title={hint}>
      <p className="text-3xl font-bold">{value}</p>
      <p className="mt-1 text-sm text-white/60">{label}</p>
    </div>
  );
}

function pctOf(n: number, total: number) {
  return total ? Math.round((n / total) * 100) : 0;
}

// ---------- კურსებისა და მოდულების ლეიბლი: რამდენი რომელ ეტაპზეა ----------

function Funnels({ views, catalog }: { views: UserView[]; catalog: CCourse[] }) {
  const funnels = useMemo(() => buildFunnels(views, catalog), [views, catalog]);
  const users = views.length;

  if (funnels.length === 0) {
    return <p className="mb-10 text-white/60">გამოქვეყნებული კურსი ჯერ არ არის.</p>;
  }

  return (
    <section className="mb-10">
      <h2 className="mb-3 text-lg font-semibold">კურსები და ეტაპები</h2>
      <div className="space-y-3">
        {funnels.map((f) => {
          const steps: [string, number][] = [
            ["ჩაეწერა", f.enrolled],
            ["დაიწყო", f.started],
            ["50%+ გაიარა", f.half],
            ["დაასრულა", f.finished],
          ];
          return (
            <details key={f.course.id} className="rounded-2xl border border-white/10 bg-surface p-5" open={funnels.length === 1}>
              <summary className="cursor-pointer font-semibold">
                {f.course.title}{" "}
                <span className="text-sm font-normal text-white/50">
                  ({f.course.modules.length} მოდული, {f.course.total} გაკვეთილი)
                </span>
              </summary>

              <div className="mt-4 grid gap-3 sm:grid-cols-4">
                {steps.map(([label, n]) => (
                  <div key={label}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="text-white/70">{label}</span>
                      <span className="font-semibold">
                        {n} <span className="text-xs font-normal text-white/50">({pctOf(n, users)}%)</span>
                      </span>
                    </div>
                    <Bar pct={pctOf(n, users)} className="mt-1" />
                  </div>
                ))}
              </div>

              {f.modules.length > 0 && (
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[32rem] text-left text-sm">
                    <thead className="text-white/50">
                      <tr>
                        <th className="py-2 pr-4 font-medium">მოდული</th>
                        <th className="py-2 pr-4 font-medium">გაკვეთილები</th>
                        <th className="py-2 pr-4 font-medium">დაიწყო</th>
                        <th className="py-2 font-medium">დაასრულა</th>
                      </tr>
                    </thead>
                    <tbody>
                      {f.modules.map((m) => (
                        <tr key={m.id} className="border-t border-white/10">
                          <td className="py-2 pr-4">{m.title}</td>
                          <td className="py-2 pr-4 text-white/60">{m.lessons}</td>
                          <td className="py-2 pr-4">
                            {m.started} <span className="text-xs text-white/50">({pctOf(m.started, users)}%)</span>
                          </td>
                          <td className="py-2">
                            {m.finished} <span className="text-xs text-white/50">({pctOf(m.finished, users)}%)</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </details>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-white/40">
        პროცენტი ითვლება ყველა რეგისტრირებული მომხმარებლიდან. ჩაკეტილი ან გამოუქვეყნებელი მოდულები არ ითვლება.
      </p>
    </section>
  );
}

// ---------- ერთი მომხმარებლის დეტალები ----------

function UserDetail({ view }: { view: UserView }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadDetail(view.row.id)
      .then((d) => !cancelled && setDetail(d))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [view.row.id]);

  if (error) return <p className="text-sm text-red-300">{error}</p>;
  if (!detail) return <p className="text-sm text-white/60">იტვირთება...</p>;

  const doneAt = new Map(detail.lessons.map((l) => [l.lesson_id, l.completed_at]));
  const seconds = new Map(detail.time.map((t) => [t.module_id, t.seconds]));
  const enrolledAt = new Map(detail.enrollments.map((e) => [e.course_id, e.created_at]));

  return (
    <div className="space-y-5">
      {view.courses.map((cs) => (
        <div key={cs.course.id}>
          <p className="mb-2 font-semibold">
            {cs.course.title}{" "}
            <span className="text-sm font-normal text-white/60">
              · {cs.done}/{cs.total} ({cs.pct}%)
              {enrolledAt.has(cs.course.id) && ` · ჩაეწერა ${fmtDate(enrolledAt.get(cs.course.id)!)}`}
            </span>
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {cs.course.modules.map((m) => {
              const d = cs.doneByModule.get(m.id) ?? 0;
              const secs = seconds.get(m.id) ?? 0;
              return (
                <div key={m.id} className="rounded-xl border border-white/10 bg-base p-3">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium">{m.title}</span>
                    <span className="shrink-0 text-white/60">
                      {d}/{m.lessons.length}
                      {secs > 0 && ` · ${fmtDuration(secs)}`}
                    </span>
                  </div>
                  <ul className="mt-2 space-y-1 text-sm">
                    {m.lessons.map((l) => {
                      const at = doneAt.get(l.id);
                      return (
                        <li key={l.id} className={`flex justify-between gap-3 ${at ? "" : "text-white/40"}`}>
                          <span>
                            <span className={`mr-2 inline-block w-4 font-bold ${at ? "text-brand" : ""}`}>
                              {at ? "✓" : "○"}
                            </span>
                            {l.title}
                          </span>
                          {at && <span className="shrink-0 text-xs text-white/50">{fmtDateTime(at)}</span>}
                        </li>
                      );
                    })}
                    {m.lessons.length === 0 && <li className="text-white/40">გაკვეთილები არ არის</li>}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      {view.courses.length === 0 && <p className="text-sm text-white/60">გამოქვეყნებული კურსი არ არის.</p>}
    </div>
  );
}

// ---------- მთავარი ნაწილი ----------

function UsersAdmin() {
  const [views, setViews] = useState<UserView[] | null>(null);
  const [catalog, setCatalog] = useState<CCourse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [loadedAt, setLoadedAt] = useState(0);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("joined");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [openId, setOpenId] = useState<string | null>(null);

  const reload = useCallback(() => {
    setViews(null);
    setError(null);
    setVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadCatalog(), loadOverview()])
      .then(([cat, rows]) => {
        if (cancelled) return;
        setCatalog(cat);
        setViews(buildViews(rows, cat));
        setLoadedAt(Date.now());
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  const summary = useMemo(() => {
    if (!views) return null;
    const week = loadedAt - 7 * DAY;
    return {
      total: views.length,
      joined7: views.filter((v) => new Date(v.row.created_at).getTime() >= week).length,
      active7: views.filter((v) => v.lastActive && v.lastActive.getTime() >= week).length,
      started: views.filter((v) => v.totalDone > 0).length,
      notStarted: views.filter((v) => v.totalDone === 0).length,
      finished: views.filter((v) => v.courses.some((c) => c.state === "done")).length,
      lessons: views.reduce((n, v) => n + v.totalDone, 0),
      hasTime: views.some((v) => v.row.total_seconds > 0),
    };
  }, [views, loadedAt]);

  const visible = useMemo(() => {
    if (!views) return [];
    const q = query.trim().toLowerCase();
    const week = loadedAt - 7 * DAY;
    const month = loadedAt - 30 * DAY;
    const list = views.filter((v) => {
      if (q && !`${v.name} ${v.row.email ?? ""}`.toLowerCase().includes(q)) return false;
      switch (filter) {
        case "new":
          return v.stageKind === "new";
        case "learning":
          return v.stageKind === "learning";
        case "finished":
          return v.stageKind === "finished";
        case "active7":
          return !!v.lastActive && v.lastActive.getTime() >= week;
        case "inactive30":
          return !v.lastActive || v.lastActive.getTime() < month;
        case "unconfirmed":
          return !v.row.email_confirmed_at;
        case "admin":
          return v.row.role === "admin";
        default:
          return true;
      }
    });
    const t = (d: Date | null) => d?.getTime() ?? 0;
    return [...list].sort((a, b) => {
      if (sort === "active") return t(b.lastActive) - t(a.lastActive);
      if (sort === "progress") return (b.main?.pct ?? 0) - (a.main?.pct ?? 0) || b.totalDone - a.totalDone;
      if (sort === "name") return a.name.localeCompare(b.name, "ka");
      return new Date(b.row.created_at).getTime() - new Date(a.row.created_at).getTime();
    });
  }, [views, query, filter, sort, loadedAt]);

  function exportCsv() {
    const blob = new Blob([toCsv(visible)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <AdminNav active="users" />
      <h1 className="mb-6 text-3xl font-bold">ადმინი: მომხმარებლები</h1>

      {error && (
        <div className="mb-6 rounded-lg border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm text-red-300">
          <p>{error}</p>
          {/admin_users_overview|function|schema cache/i.test(error) && (
            <p className="mt-1 text-red-300/80">
              ბაზაში ჯერ არ არის დამატებული სტატისტიკის ფუნქციები. გაუშვით supabase/admin_stats.sql Supabase SQL Editor-ში.
            </p>
          )}
        </div>
      )}
      {!views && !error && <p className="text-white/60">იტვირთება...</p>}

      {views && summary && (
        <>
          <div className="mb-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Tile value={summary.total} label="რეგისტრირებული" />
            <Tile value={summary.joined7} label="ახალი (7 დღე)" />
            <Tile value={summary.active7} label="აქტიური (7 დღე)" hint="შესვლა ან გაკვეთილის გავლა ბოლო 7 დღეში" />
            <Tile value={summary.started} label="დაიწყეს სწავლა" hint="მინიმუმ ერთი გაკვეთილი აქვთ გავლილი" />
            <Tile value={summary.notStarted} label="არ დაუწყიათ" />
            <Tile value={summary.finished} label="დაასრულეს კურსი" />
          </div>

          <Funnels views={views} catalog={catalog} />

          <section>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
              <h2 className="text-lg font-semibold">
                მომხმარებლები{" "}
                <span className="text-sm font-normal text-white/50">
                  ({visible.length}
                  {visible.length !== views.length && ` / ${views.length}`}) · სულ გავლილი გაკვეთილი: {summary.lessons}
                </span>
              </h2>
              <div className="flex gap-2">
                <button onClick={reload} className={btnGhost}>
                  განახლება
                </button>
                <button onClick={exportCsv} disabled={visible.length === 0} className={btnGhost}>
                  CSV ჩამოტვირთვა
                </button>
              </div>
            </div>

            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setLimit(PAGE_SIZE);
                }}
                placeholder="ძებნა სახელით ან ელ.ფოსტით"
                aria-label="ძებნა"
                className={inputCls}
              />
              <select
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value as Filter);
                  setLimit(PAGE_SIZE);
                }}
                aria-label="ფილტრი"
                className={inputCls}
              >
                {FILTERS.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="დალაგება" className={inputCls}>
                {SORTS.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            {visible.length === 0 ? (
              <p className="rounded-2xl border border-white/10 bg-surface p-6 text-white/60">
                ამ პირობებით მომხმარებელი ვერ მოიძებნა.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-surface">
                <table className="w-full min-w-[56rem] text-left text-sm">
                  <thead className="border-b border-white/10 text-white/50">
                    <tr>
                      <th className="px-4 py-3 font-medium">მომხმარებელი</th>
                      <th className="px-4 py-3 font-medium">რეგისტრაცია</th>
                      <th className="px-4 py-3 font-medium">ბოლო შესვლა</th>
                      <th className="px-4 py-3 font-medium">ეტაპი</th>
                      <th className="px-4 py-3 font-medium">პროგრესი</th>
                      <th className="px-4 py-3 font-medium">ბოლო გაკვეთილი</th>
                      {summary.hasTime && <th className="px-4 py-3 font-medium">დრო</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.slice(0, limit).map((v) => {
                      const open = openId === v.row.id;
                      return (
                        <Fragment key={v.row.id}>
                          <tr className={`border-t border-white/10 ${open ? "bg-white/5" : "hover:bg-white/5"}`}>
                            <td className="px-4 py-3">
                              <button
                                onClick={() => setOpenId(open ? null : v.row.id)}
                                aria-expanded={open}
                                className="text-left"
                              >
                                <span className="font-semibold">{v.name}</span>
                                {v.row.role === "admin" && (
                                  <span className="ml-2 rounded-full bg-brand/15 px-2 py-0.5 text-xs text-brand">ადმინი</span>
                                )}
                                {!v.row.email_confirmed_at && (
                                  <span className="ml-2 rounded-full bg-amber-400/15 px-2 py-0.5 text-xs text-amber-300">
                                    არ არის დადასტურებული
                                  </span>
                                )}
                                <span className="block text-xs text-white/50">{v.row.email}</span>
                              </button>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-white/70">{fmtDate(v.row.created_at)}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-white/70">
                              {fmtAgo(v.row.last_sign_in_at ? new Date(v.row.last_sign_in_at) : null, loadedAt)}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${STAGE_STYLE[v.stageKind]}`}>
                                {v.stage}
                              </span>
                              {v.main && v.stageKind === "learning" && (
                                <span className="mt-1 block text-xs text-white/50">{v.main.course.title}</span>
                              )}
                            </td>
                            <td className="min-w-[9rem] px-4 py-3">
                              {v.main ? (
                                <>
                                  <div className="flex justify-between text-xs text-white/60">
                                    <span>
                                      {v.main.done}/{v.main.total}
                                    </span>
                                    <span className="font-semibold text-brand">{v.main.pct}%</span>
                                  </div>
                                  <Bar pct={v.main.pct} className="mt-1" />
                                </>
                              ) : (
                                <span className="text-white/40">—</span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-white/70">
                              {v.row.last_progress_at ? fmtAgo(new Date(v.row.last_progress_at), loadedAt) : "—"}
                            </td>
                            {summary.hasTime && (
                              <td className="whitespace-nowrap px-4 py-3 text-white/70">{fmtDuration(v.row.total_seconds)}</td>
                            )}
                          </tr>
                          {open && (
                            <tr className="bg-white/5">
                              <td colSpan={summary.hasTime ? 7 : 6} className="px-4 pb-5 pt-2">
                                <UserDetail view={v} />
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {visible.length > limit && (
              <div className="mt-4 text-center">
                <button onClick={() => setLimit((n) => n + PAGE_SIZE)} className={btnGhost}>
                  მეტის ჩვენება ({visible.length - limit})
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-white/60">იტვირთება...</p>}>
      <AdminGuard>
        <UsersAdmin />
      </AdminGuard>
    </Suspense>
  );
}
