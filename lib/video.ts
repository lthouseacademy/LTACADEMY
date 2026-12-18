// ადმინის მიერ ჩაწერილი ბმულიდან ვიდეოს ტიპის და უსაფრთხო src-ის დადგენა.
export type VideoSource =
  | { kind: "youtube" | "vimeo" | "file" | "link"; src: string }
  | null;

const ID_RE = /^[A-Za-z0-9_-]{6,15}$/;

export function parseVideo(raw: string | null | undefined): VideoSource {
  if (!raw) return null;
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;

  const host = u.hostname.replace(/^(www|m)\./, "");

  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const id =
      u.searchParams.get("v") ??
      u.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?]+)/)?.[1] ??
      null;
    if (id && ID_RE.test(id)) {
      return { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${id}` };
    }
  }

  if (host === "youtu.be") {
    const id = u.pathname.slice(1).split("/")[0];
    if (ID_RE.test(id)) {
      return { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${id}` };
    }
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const m = u.pathname.match(/(\d{5,})/);
    if (m) return { kind: "vimeo", src: `https://player.vimeo.com/video/${m[1]}` };
  }

  if (/\.(mp4|webm|ogg|mov)$/i.test(u.pathname)) {
    return { kind: "file", src: u.toString() };
  }

  return { kind: "link", src: u.toString() };
}

// მთავარი გვერდის (სტუმრებისთვის) კურსის ვიდეო: Google Drive-ის ბმული ან ნებისმიერი ის, რასაც parseVideo ცნობს.
export function parsePromoVideo(raw: string | null | undefined): VideoSource | { kind: "drive"; src: string } {
  if (!raw) return null;
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;

  if (u.hostname === "drive.google.com") {
    const id = u.pathname.match(/\/file\/d\/([A-Za-z0-9_-]+)/)?.[1] ?? u.searchParams.get("id");
    if (id && /^[A-Za-z0-9_-]{10,}$/.test(id)) {
      return { kind: "drive", src: `https://drive.google.com/file/d/${id}/preview` };
    }
    return null;
  }

  return parseVideo(raw);
}
