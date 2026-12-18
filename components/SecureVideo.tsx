"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import VideoPlayer from "./VideoPlayer";

// ვიდეო პირად B2 bucket-იდან: ბმულს სერვერი აძლევს მხოლოდ იმას, ვისაც გაკვეთილზე წვდომა აქვს.
export default function SecureVideo({
  lessonId,
  title,
  onWatched,
}: {
  lessonId: string;
  title: string;
  onWatched?: () => void;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const fetchUrl = useCallback(async (): Promise<string | null> => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return null;
    try {
      const res = await fetch(`/api/video?lesson=${encodeURIComponent(lessonId)}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { url?: string };
      return json.url ?? null;
    } catch {
      return null;
    }
  }, [lessonId]);

  useEffect(() => {
    let cancelled = false;
    fetchUrl().then((url) => {
      if (cancelled) return;
      if (url) setSrc(url);
      else setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchUrl]);

  if (failed) {
    return (
      <p className="rounded-2xl border border-white/10 bg-surface p-6 text-red-400">
        ვიდეოს ჩატვირთვა ვერ მოხერხდა. განაახლეთ გვერდი ან სცადეთ მოგვიანებით.
      </p>
    );
  }
  if (!src) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-white/10 bg-black text-white/60">
        ვიდეო იტვირთება...
      </div>
    );
  }
  return <VideoPlayer src={src} title={title} storageKey={lessonId} onRefresh={fetchUrl} onWatched={onWatched} />;
}
