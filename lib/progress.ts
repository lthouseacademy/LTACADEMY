import { supabase } from "./supabase";

// გავლილი გაკვეთილების შენახვა: Supabase-ის ცხრილში lesson_progress.
// თუ ცხრილი ჯერ არ არსებობს ან შეცდომაა, დროებით ბრაუზერში (localStorage) ინახება.

const lsKey = (uid: string) => `lt-done:${uid}`;

function readLocal(uid: string): string[] {
  try {
    const raw = localStorage.getItem(lsKey(uid));
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function addLocal(uid: string, lessonId: string) {
  try {
    const s = new Set(readLocal(uid));
    s.add(lessonId);
    localStorage.setItem(lsKey(uid), JSON.stringify([...s]));
  } catch {
    /* ignore */
  }
}

export async function loadCompleted(uid: string, lessonIds: string[]): Promise<Set<string>> {
  const done = new Set<string>();
  if (lessonIds.length === 0) return done;
  const { data, error } = await supabase
    .from("lesson_progress")
    .select("lesson_id")
    .eq("user_id", uid)
    .in("lesson_id", lessonIds);
  if (!error && data) data.forEach((r) => done.add(r.lesson_id as string));
  // ლოკალური ჩანაწერებიც ვაჩვენოთ (თუ ბაზაში ვერ ჩაიწერა)
  readLocal(uid).forEach((id) => {
    if (lessonIds.includes(id)) done.add(id);
  });
  return done;
}

export async function markCompleted(uid: string, lessonId: string): Promise<void> {
  const { error } = await supabase
    .from("lesson_progress")
    .upsert({ user_id: uid, lesson_id: lessonId }, { onConflict: "user_id,lesson_id", ignoreDuplicates: true });
  if (error) addLocal(uid, lessonId);
}
