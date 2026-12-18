"use client";

import { useEffect, useRef, useState } from "react";

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];

function fmt(total: number) {
  const s = Number.isFinite(total) && total > 0 ? Math.floor(total) : 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

type Props = {
  src: string;
  title: string;
  // თუ მითითებულია, პლეერი დაიმახსოვრებს, სად გაჩერდა მომხმარებელი
  storageKey?: string;
  // ბმულის ვადის გასვლისას ახალ ბმულს ითხოვს
  onRefresh?: () => Promise<string | null>;
  // გამოიძახება, როცა ვიდეო (თითქმის) ბოლომდე ნახულია ჩვეულებრივი ყურებით
  onWatched?: () => void;
};

type Btn = React.ButtonHTMLAttributes<HTMLButtonElement>;
function IconButton(props: Btn) {
  return (
    <button
      type="button"
      {...props}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white/90 hover:bg-white/15 hover:text-brand"
    />
  );
}

const svg = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true } as const;

export default function VideoPlayer({ src: initialSrc, title, storageKey, onRefresh, onWatched }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSeek = useRef<{ t: number; play: boolean } | null>(null);
  const lastRefresh = useRef(-Infinity);
  const lastSaved = useRef(0);
  const lastT = useRef(0);
  const maxNatural = useRef(0);
  const watchedFired = useRef(false);

  const [src, setSrc] = useState(initialSrc);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [waiting, setWaiting] = useState(true);
  const [failed, setFailed] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);

  const posKey = storageKey ? `lt-pos:${storageKey}` : null;

  useEffect(() => {
    const onFs = () => setFullscreen(document.fullscreenElement === wrapRef.current);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, []);

  function savePos(t: number) {
    if (!posKey) return;
    try {
      localStorage.setItem(posKey, String(Math.floor(t)));
    } catch {
      /* ignore */
    }
  }

  function wake() {
    setShowControls(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      const v = videoRef.current;
      if (v && !v.paused) {
        setShowControls(false);
        setRateOpen(false);
      }
    }, 2800);
  }

  function togglePlay() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  }

  function seekBy(delta: number) {
    const v = videoRef.current;
    if (!v || !Number.isFinite(v.duration)) return;
    v.currentTime = Math.min(Math.max(v.currentTime + delta, 0), v.duration);
  }

  function changeVolume(delta: number) {
    const v = videoRef.current;
    if (!v) return;
    v.volume = Math.min(Math.max(v.volume + delta, 0), 1);
    v.muted = v.volume === 0;
  }

  function toggleMute() {
    const v = videoRef.current;
    if (v) v.muted = !v.muted;
  }

  function setPlaybackRate(r: number) {
    const v = videoRef.current;
    if (v) v.playbackRate = r;
    setRateOpen(false);
  }

  function toggleFullscreen() {
    const el = wrapRef.current;
    const v = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (el?.requestFullscreen) el.requestFullscreen().catch(() => {});
    else v?.webkitEnterFullscreen?.();
  }

  // ts: შეცდომის მოვლენის დრო (მწ). 20 წამში ერთზე მეტჯერ ბმულს არ ვანახლებთ, რომ ციკლი არ დაიწყოს
  async function handleError(ts: number) {
    const v = videoRef.current;
    if (!v || !onRefresh) return setFailed(true);
    if (ts - lastRefresh.current < 20000) return setFailed(true);
    lastRefresh.current = ts;
    pendingSeek.current = { t: v.currentTime, play: !v.paused };
    const next = await onRefresh();
    if (next) {
      setFailed(false);
      setWaiting(true);
      setSrc(next);
    } else {
      setFailed(true);
    }
  }

  function retry() {
    lastRefresh.current = -Infinity;
    handleError(0);
  }

  function onLoadedMetadata() {
    const v = videoRef.current;
    if (!v) return;
    setDuration(v.duration);
    if (pendingSeek.current) {
      v.currentTime = pendingSeek.current.t;
      if (pendingSeek.current.play) v.play().catch(() => {});
      pendingSeek.current = null;
    } else if (posKey) {
      try {
        const t = Number(localStorage.getItem(posKey));
        if (t > 5 && t < v.duration - 10) v.currentTime = t;
      } catch {
        /* ignore */
      }
    }
  }

  function fireWatched() {
    if (watchedFired.current) return;
    watchedFired.current = true;
    onWatched?.();
  }

  function onTimeUpdate() {
    const v = videoRef.current;
    if (!v) return;
    setCurrent(v.currentTime);
    // ბუნებრივი ყურება (გადახვევის გარეშე) ითვლება მხოლოდ
    const delta = v.currentTime - lastT.current;
    lastT.current = v.currentTime;
    if (!v.seeking && delta > 0 && delta < 2) {
      maxNatural.current = Math.max(maxNatural.current, v.currentTime);
      if (v.duration > 0 && maxNatural.current / v.duration >= 0.95) fireWatched();
    }
    if (v.buffered.length > 0) setBuffered(v.buffered.end(v.buffered.length - 1));
    if (v.currentTime - lastSaved.current > 5 || v.currentTime < lastSaved.current) {
      lastSaved.current = v.currentTime;
      savePos(v.currentTime);
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "INPUT" && e.key.startsWith("Arrow")) return;
    if (tag === "BUTTON" && (e.key === " " || e.key === "Enter")) return;
    const v = videoRef.current;
    switch (e.key) {
      case " ":
      case "k":
      case "K":
        togglePlay();
        break;
      case "ArrowLeft":
        seekBy(-5);
        break;
      case "ArrowRight":
        seekBy(5);
        break;
      case "j":
      case "J":
        seekBy(-10);
        break;
      case "l":
      case "L":
        seekBy(10);
        break;
      case "ArrowUp":
        changeVolume(0.1);
        break;
      case "ArrowDown":
        changeVolume(-0.1);
        break;
      case "m":
      case "M":
        toggleMute();
        break;
      case "f":
      case "F":
        toggleFullscreen();
        break;
      case ">":
      case "<": {
        if (!v) return;
        const i = RATES.indexOf(v.playbackRate);
        const next = RATES[Math.min(Math.max((i < 0 ? 2 : i) + (e.key === ">" ? 1 : -1), 0), RATES.length - 1)];
        v.playbackRate = next;
        break;
      }
      default:
        return;
    }
    e.preventDefault();
    wake();
  }

  const visible = showControls || !playing;
  const pct = duration > 0 ? (current / duration) * 100 : 0;
  const bufPct = duration > 0 ? (buffered / duration) * 100 : 0;

  return (
    <div
      ref={wrapRef}
      tabIndex={0}
      role="group"
      aria-label={title}
      onKeyDown={onKeyDown}
      onMouseMove={wake}
      className={`relative aspect-video w-full select-none overflow-hidden rounded-2xl border border-white/10 bg-black outline-none focus-visible:ring-2 focus-visible:ring-brand/60 ${
        !visible && playing ? "cursor-none" : ""
      }`}
    >
      <video
        ref={videoRef}
        src={src}
        playsInline
        preload="metadata"
        controlsList="nodownload noplaybackrate"
        disablePictureInPicture
        className="h-full w-full object-contain"
        onContextMenu={(e) => e.preventDefault()}
        onClick={() => {
          wrapRef.current?.focus();
          togglePlay();
        }}
        onDoubleClick={toggleFullscreen}
        onLoadedMetadata={onLoadedMetadata}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={onTimeUpdate}
        onProgress={onTimeUpdate}
        onPlay={() => {
          setPlaying(true);
          wake();
        }}
        onPause={(e) => {
          setPlaying(false);
          setShowControls(true);
          savePos(e.currentTarget.currentTime);
        }}
        onEnded={(e) => {
          const d = e.currentTarget.duration;
          if (d > 0 && maxNatural.current / d >= 0.9) fireWatched();
          setPlaying(false);
          setShowControls(true);
          savePos(0);
        }}
        onWaiting={() => setWaiting(true)}
        onCanPlay={() => setWaiting(false)}
        onPlaying={() => setWaiting(false)}
        onVolumeChange={(e) => {
          setVolume(e.currentTarget.volume);
          setMuted(e.currentTarget.muted);
        }}
        onRateChange={(e) => setRate(e.currentTarget.playbackRate)}
        onError={(e) => handleError(e.timeStamp)}
      />

      {/* შუაში: ჩატვირთვა / play */}
      {!failed && waiting && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/20 border-t-brand" />
        </div>
      )}
      {!failed && !waiting && !playing && (
        <button
          type="button"
          aria-label="დაკვრა"
          onClick={togglePlay}
          className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-brand/90 text-black shadow-lg hover:bg-brand"
        >
          <svg width="40" height="40" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M8 5v14l11-7z" />
          </svg>
        </button>
      )}
      {failed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 p-4 text-center">
          <p className="text-red-300">ვიდეოს ჩატვირთვა ვერ მოხერხდა</p>
          <button
            type="button"
            onClick={retry}
            className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-black hover:opacity-90"
          >
            თავიდან ცდა
          </button>
        </div>
      )}

      {/* მართვის პანელი */}
      <div
        className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-3 pb-2 pt-12 transition-opacity duration-200 ${
          visible ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <div className="group relative mb-1 h-5 cursor-pointer">
          <div className="absolute left-0 right-0 top-1/2 h-1 -translate-y-1/2 rounded bg-white/20" />
          <div className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded bg-white/30" style={{ width: `${bufPct}%` }} />
          <div className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded bg-brand" style={{ width: `${pct}%` }} />
          <div
            className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand opacity-0 group-hover:opacity-100"
            style={{ left: `${pct}%` }}
          />
          <input
            type="range"
            aria-label="გადახვევა"
            min={0}
            max={duration || 0}
            step={0.1}
            value={Math.min(current, duration || 0)}
            onChange={(e) => {
              const v = videoRef.current;
              const t = Number(e.target.value);
              if (v) v.currentTime = t;
              setCurrent(t);
            }}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>

        <div className="flex items-center gap-1 text-sm text-white">
          <IconButton aria-label={playing ? "პაუზა" : "დაკვრა"} onClick={togglePlay}>
            {playing ? (
              <svg {...svg}>
                <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
              </svg>
            ) : (
              <svg {...svg}>
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </IconButton>
          <IconButton aria-label="10 წამით უკან" onClick={() => seekBy(-10)}>
            <svg {...svg}>
              <path d="M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z" />
            </svg>
          </IconButton>
          <IconButton aria-label="10 წამით წინ" onClick={() => seekBy(10)}>
            <svg {...svg}>
              <path d="M12 5V1l5 5-5 5V7a6 6 0 1 0 6 6h2a8 8 0 1 1-8-8z" />
            </svg>
          </IconButton>
          <IconButton aria-label={muted ? "ხმის ჩართვა" : "ხმის გამორთვა"} onClick={toggleMute}>
            {muted || volume === 0 ? (
              <svg {...svg}>
                <path d="M16.5 12A4.5 4.5 0 0 0 14 8v2.2l2.5 2.5V12zM19 12a7 7 0 0 1-.9 3.4l1.5 1.5A9 9 0 0 0 21 12a9 9 0 0 0-7-8.8v2.1A7 7 0 0 1 19 12zM4.3 3 3 4.3 7.7 9H3v6h4l5 5v-6.7l4.3 4.3a8 8 0 0 1-2.3 1.2v2.1a10 10 0 0 0 3.7-1.9l2 2 1.3-1.3L4.3 3zM12 4 9.9 6.1 12 8.2V4z" />
              </svg>
            ) : (
              <svg {...svg}>
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z" />
              </svg>
            )}
          </IconButton>
          <input
            type="range"
            aria-label="ხმა"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => {
              const v = videoRef.current;
              if (!v) return;
              v.volume = Number(e.target.value);
              v.muted = v.volume === 0;
            }}
            className="hidden w-20 accent-brand sm:block"
          />
          <span className="ml-2 tabular-nums text-white/80">
            {fmt(current)} / {fmt(duration)}
          </span>

          <div className="relative ml-auto">
            <button
              type="button"
              aria-label="სიჩქარე"
              onClick={() => setRateOpen((o) => !o)}
              className="h-9 rounded-lg px-3 text-sm font-semibold hover:bg-white/15 hover:text-brand"
            >
              {rate}x
            </button>
            {rateOpen && (
              <div className="absolute bottom-11 right-0 min-w-20 rounded-lg border border-white/10 bg-black/95 py-1 shadow-lg">
                {RATES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setPlaybackRate(r)}
                    className={`block w-full px-4 py-1.5 text-left text-sm hover:bg-white/10 ${
                      r === rate ? "text-brand" : "text-white"
                    }`}
                  >
                    {r}x
                  </button>
                ))}
              </div>
            )}
          </div>
          <IconButton aria-label={fullscreen ? "სრული ეკრანიდან გამოსვლა" : "სრული ეკრანი"} onClick={toggleFullscreen}>
            {fullscreen ? (
              <svg {...svg}>
                <path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z" />
              </svg>
            ) : (
              <svg {...svg}>
                <path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z" />
              </svg>
            )}
          </IconButton>
        </div>
      </div>
    </div>
  );
}
