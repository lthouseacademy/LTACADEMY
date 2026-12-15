import { supabase } from "./supabase";

// მოდულების წაშლა გაკვეთილებთან ერთად. აბრუნებს შეცდომას ან null-ს.
export async function deleteModulesWithLessons(moduleIds: string[]) {
  if (moduleIds.length === 0) return null;
  const l = await supabase.from("lessons").delete().in("module_id", moduleIds);
  if (l.error) return l.error;
  const m = await supabase.from("modules").delete().in("id", moduleIds);
  return m.error;
}

export const DELETE_HINT =
  " (შესაძლოა სხვა ცხრილი, მაგ. progress ან enrollments, იყენებს ამ ჩანაწერს. ამ შემთხვევაში გამოქვეყნება გამორთეთ წაშლის ნაცვლად)";
