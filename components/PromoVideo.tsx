"use client";

import { useCallback, useEffect, useState } from "react";
import VideoPlayer from "./VideoPlayer";

// მთავარი გვერდის ვიდეო პირადი B2 bucket-იდან (სტუმრისთვისაც მუშაობს, ავტორიზაცია არ სჭირდება).
export default function PromoVideo({ courseId, title }: { courseId: string; title: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const fetchUrl = useCallback(async (): Promise<string | null> => {
    try {
      const res = await fetch(`/api/promo-video?course=${encodeURIComponent(courseId)}`, { cache: "no-store" });
      if (!res.ok) return null;
      const json = (await res.json()) as { url?: string };
      return json.url ?? null;
    } catch {
      return null;
    }
  }, [courseId]);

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

  const box = "flex aspect-video w-full items-center justify-center rounded-2xl border border-white/10 bg-black text-white/60";
  if (failed) return <div className={box}>ვიდეოს ჩატვირთვა ვერ მოხერხდა</div>;
  if (!src) return <div className={box}>ვიდეო იტვირთება...</div>;
  // გაშვების ღილაკი მხოლოდ მართვის პანელშია (მარცხენა ქვედა კუთხეში), შუაში დიდი ღილაკის გარეშე
  return <VideoPlayer src={src} title={title} onRefresh={fetchUrl} hideCenterPlay />;
}
