import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isSafeKey, isStoredVideoKey, signVideoUrl } from "@/lib/b2";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const noStore = { "Cache-Control": "private, no-store" };

// GET /api/promo-video?course=<id>
// მთავარი გვერდის სარეკლამო ვიდეო (ხელმისაწვდომია რეგისტრაციამდეც).
// ბმულს აბრუნებს მხოლოდ გამოქვეყნებული კურსისთვის და მხოლოდ იმ ფაილისთვის, რომელიც ადმინმა
// სწორედ ამ კურსის promo_video_url-ში ჩაწერა. ბაზის RLS სტუმარს მხოლოდ გამოქვეყნებულ კურსებს აჩვენებს.
export async function GET(req: Request) {
  const courseId = new URL(req.url).searchParams.get("course") ?? "";
  if (!UUID_RE.test(courseId)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: noStore });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { data: course } = await supabase
    .from("courses")
    .select("promo_video_url")
    .eq("id", courseId)
    .eq("is_published", true)
    .maybeSingle();
  const stored = course?.promo_video_url?.trim();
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
