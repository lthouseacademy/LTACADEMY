import { supabase } from "./supabase";

// გავლილი გაკვეთილების შენახვა: Supabase-ის ცხრილში lesson_progress.
// ბრაუზერში (localStorage) ინახება ასლი, რომ ✓ მაშინვე გამოჩნდეს სერვერის პასუხის ლოდინის გარეშე.

const cacheKey = (uid: string) => `lt-done:${uid}`;
const pendingKey = (uid: string) => `lt-pending:${uid}`; // ბაზაში ვერ ჩაწერილი

function read(key: string): string[] {
  try {
    const arr = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function write(key: string, ids: Iterable<string>) {
  try {
    localStorage.setItem(key, JSON.stringify([...new Set(ids)]));
  } catch {
    /* ignore */
  }
}

// მყისიერი (სინქრონული) შედეგი ბრაუზერის ასლიდან
export function readCachedCompleted(uid: string, lessonIds: string[]): Set<string> {
  const ids = new Set(lessonIds);
  return new Set(read(cacheKey(uid)).filter((id) => ids.has(id)));
}

// სერვერიდან ზუსტი მდგომარეობა
export async function loadCompleted(uid: string, lessonIds: string[]): Promise<Set<string>> {
  if (lessonIds.length === 0) return new Set();
  const { data, error } = await supabase
    .from("lesson_progress")
    .select("lesson_id")
    .eq("user_id", uid)
    .in("lesson_id", lessonIds);
  if (error || !data) return readCachedCompleted(uid, lessonIds);

  const done = new Set<string>(data.map((r) => r.lesson_id as string));

  // ადრე ვერ ჩაწერილების თავიდან გაგზავნა
  const wanted = new Set(lessonIds);
  const pending = read(pendingKey(uid));
  const stillPending: string[] = [];
  for (const id of pending) {
    if (!wanted.has(id)) {
      stillPending.push(id);
      continue;
    }
    const { error: e } = await supabase
      .from("lesson_progress")
      .upsert({ user_id: uid, lesson_id: id }, { onConflict: "user_id,lesson_id", ignoreDuplicates: true });
    if (e) stillPending.push(id);
    done.add(id);
  }
  write(pendingKey(uid), stillPending);

  // ასლის განახლება სერვერის მდგომარეობით
  write(cacheKey(uid), [...read(cacheKey(uid)).filter((id) => !wanted.has(id)), ...done]);
  return done;
}

export async function markCompleted(uid: string, lessonId: string): Promise<void> {
  write(cacheKey(uid), [...read(cacheKey(uid)), lessonId]);
  const { error } = await supabase
    .from("lesson_progress")
    .upsert({ user_id: uid, lesson_id: lessonId }, { onConflict: "user_id,lesson_id", ignoreDuplicates: true });
  if (error) write(pendingKey(uid), [...read(pendingKey(uid)), lessonId]);
}

export async function unmarkCompleted(uid: string, lessonId: string): Promise<void> {
  write(cacheKey(uid), read(cacheKey(uid)).filter((id) => id !== lessonId));
  write(pendingKey(uid), read(pendingKey(uid)).filter((id) => id !== lessonId));
  await supabase.from("lesson_progress").delete().eq("user_id", uid).eq("lesson_id", lessonId);
}
