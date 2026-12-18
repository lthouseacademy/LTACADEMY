import { supabase } from "./supabase";

// "სად გაჩერდა" მომხმარებელი: ინახება ბაზაში (course_position), არა ბრაუზერში,
// ამიტომ ნებისმიერი მოწყობილობიდან შესვლისას იგივე ადგილიდან გაგრძელდება.

export type ResumeModule = {
  id: string;
  sort_order: number | null;
  is_free: boolean | null;
  is_published: boolean | null;
  lessons: { id: string; sort_order: number | null }[] | null;
};

export type CourseState = "none" | "active" | "done";

export type Resume = {
  state: CourseState;
  total: number;
  done: number;
  // სადაც უნდა გაგრძელდეს (null, თუ კურსში გაკვეთილი არ არის)
  lessonId: string | null;
  // კურსის პირველი გაკვეთილი ("თავიდან გადახედვისთვის")
  firstLessonId: string | null;
};

const bySort = <T extends { sort_order: number | null }>(a: T, b: T) =>
  (a.sort_order ?? 0) - (b.sort_order ?? 0);

// მხოლოდ გამოქვეყნებული და უფასო (ღია) მოდულები, თავიდან ბოლომდე
export function orderedLessonIds(modules: ResumeModule[]): string[] {
  return [...modules]
    .filter((m) => m.is_published !== false && m.is_free !== false)
    .sort(bySort)
    .flatMap((m) => [...(m.lessons ?? [])].sort(bySort).map((l) => l.id));
}

export function computeResume(
  modules: ResumeModule[],
  done: Set<string>,
  positionLessonId: string | null
): Resume {
  const ids = orderedLessonIds(modules);
  if (ids.length === 0) return { state: "none", total: 0, done: 0, lessonId: null, firstLessonId: null };

  const doneN = ids.filter((id) => done.has(id)).length;
  const first = ids[0];
  if (doneN >= ids.length) return { state: "done", total: ids.length, done: doneN, lessonId: first, firstLessonId: first };

  const idx = positionLessonId ? ids.indexOf(positionLessonId) : -1;
  let target: string | undefined;
  if (idx >= 0 && !done.has(ids[idx])) {
    target = ids[idx]; // ბოლოს გახსნილი გაკვეთილი ჯერ არ დაუსრულებია
  } else {
    target =
      ids.slice(idx + 1).find((id) => !done.has(id)) ?? // ბოლო ადგილის შემდეგ პირველი გაუვლელი
      ids.find((id) => !done.has(id)); // თუ არაფერია, თავიდან პირველი გაუვლელი
  }

  return {
    state: doneN > 0 || idx >= 0 ? "active" : "none",
    total: ids.length,
    done: doneN,
    lessonId: target ?? first,
    firstLessonId: first,
  };
}

// გაკვეთილის გახსნისას: ვინახავთ პოზიციას და კურსზე ჩაწერას
export async function trackLesson(uid: string, courseId: string, lessonId: string): Promise<void> {
  const [pos, enr] = await Promise.all([
    supabase
      .from("course_position")
      .upsert(
        { user_id: uid, course_id: courseId, lesson_id: lessonId, updated_at: new Date().toISOString() },
        { onConflict: "user_id,course_id" }
      ),
    supabase
      .from("enrollments")
      .upsert({ user_id: uid, course_id: courseId }, { onConflict: "user_id,course_id", ignoreDuplicates: true }),
  ]);
  if (pos.error) console.warn("course_position:", pos.error.message);
  if (enr.error) console.warn("enrollments:", enr.error.message);
}

export async function loadPosition(uid: string, courseId: string): Promise<string | null> {
  const { data } = await supabase
    .from("course_position")
    .select("lesson_id")
    .eq("user_id", uid)
    .eq("course_id", courseId)
    .maybeSingle();
  return (data?.lesson_id as string | undefined) ?? null;
}

// მთავარი გვერდისთვის: ყველა გამოქვეყნებული კურსის მდგომარეობა ერთად
export async function loadCourseStates(uid: string): Promise<Map<string, Resume>> {
  const [courses, progress, positions] = await Promise.all([
    supabase
      .from("courses")
      .select("id,modules(id,sort_order,is_free,is_published,lessons(id,sort_order))")
      .eq("is_published", true),
    supabase.from("lesson_progress").select("lesson_id").eq("user_id", uid).limit(5000),
    supabase.from("course_position").select("course_id,lesson_id").eq("user_id", uid),
  ]);

  const done = new Set((progress.data ?? []).map((r) => r.lesson_id as string));
  const pos = new Map((positions.data ?? []).map((r) => [r.course_id as string, r.lesson_id as string]));

  const result = new Map<string, Resume>();
  for (const c of (courses.data ?? []) as unknown as { id: string; modules: ResumeModule[] | null }[]) {
    result.set(c.id, computeResume(c.modules ?? [], done, pos.get(c.id) ?? null));
  }
  return result;
}
