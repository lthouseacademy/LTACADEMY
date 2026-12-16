import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isSafeKey, isStoredVideoKey, signVideoUrl } from "@/lib/b2";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const noStore = { "Cache-Control": "private, no-store" };

// GET /api/video?lesson=<id>  (Authorization: Bearer <supabase access token>)
// აბრუნებს დროებით ბმულს მხოლოდ იმ გაკვეთილისთვის, რომელზეც მომხმარებელს ბაზის RLS-ით წვდომა აქვს.
export async function GET(req: Request) {
  const lessonId = new URL(req.url).searchParams.get("lesson") ?? "";
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!UUID_RE.test(lessonId) || !token) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: noStore });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );

  const { data: auth } = await supabase.auth.getUser(token);
  if (!auth.user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: noStore });
  }

  // RLS: ჩაკეტილი მოდულის გაკვეთილი ჩვეულებრივ მომხმარებელს არ დაუბრუნდება
  const { data: lesson } = await supabase
    .from("lessons")
    .select("video_url")
    .eq("id", lessonId)
    .maybeSingle();
  const stored = lesson?.video_url?.trim();
  if (!stored) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers: noStore });
  }
  if (!isStoredVideoKey(stored) || !isSafeKey(stored)) {
    return NextResponse.json({ error: "not_stored_video" }, { status: 400, headers: noStore });
  }

  try {
    const url = await signVideoUrl(stored);
    return NextResponse.json({ url }, { headers: noStore });
  } catch (e) {
    console.error("B2 sign error", e);
    return NextResponse.json({ error: "server_error" }, { status: 500, headers: noStore });
  }
}
