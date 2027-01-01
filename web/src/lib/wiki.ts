export const DEFAULT_WIKI_URL = "";

export function normalizeWikiUrl(raw?: string | null): string {
  if (!raw) return "";
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (!trimmed.startsWith("https://") && !trimmed.startsWith("http://")) return "";
  return trimmed;
}

export function internalWikiFindPath(ws: string, query: string): string | null {
  const q = query.trim();
  if (!ws || !q) return null;
  return `/w/${encodeURIComponent(ws)}/wiki?find=${encodeURIComponent(q)}`;
}

export function wikiHomeUrl(wikiUrl?: string | null): string | null {
  const base = normalizeWikiUrl(wikiUrl);
  return base ? `${base}/wiki` : null;
}

export function wikiFindUrl(wikiUrl: string | null | undefined, query: string, ws?: string): string | null {
  const q = query.trim();
  if (!q) return null;
  const base = normalizeWikiUrl(wikiUrl);
  if (base) return `${base}/wiki/find?q=${encodeURIComponent(q)}`;
  return ws ? internalWikiFindPath(ws, q) : null;
}

const WIKILINK_RE = /\[\[([^[\]|#]+)(?:[|#][^[\]]*)?\]\]/g;

export function extractWikiLinks(text: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const m of text.matchAll(WIKILINK_RE)) {
    const target = (m[1] ?? "").trim();
    if (!target || seen.has(target)) continue;
    seen.add(target);
    out.push(target);
  }
  return out;
}
