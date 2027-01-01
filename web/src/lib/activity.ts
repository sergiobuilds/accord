// 활동 기록을 10분 칸과 기록 칩으로 바꾼다. 칸 색은 그 10분 동안 가장 오래 쓴 종류.
import { kstHours } from "./dates";

export type Category = "focus" | "neutral" | "distract";
export interface Activity {
  id: string; startedAt: string; endedAt: string; app: string; detail: string; category: Category;
  /** recorder·timer·manual = 사람이 쓴 시간 */
  source?: string;
  /** 연결된 프로젝트 이름 */
  projectLabel?: string | null;
  /** 활동 요약 제목 */
  cardTitle?: string | null;
  /** 기록을 올린 기기 이름 */
  device?: string | null;
  /** 입력 없이 영상·소리로 이어 간 조각 */
  passive?: boolean;
}

/** 사람이 쓴 시간만(에이전트 세션 제외), 겹친 시간은 한 번만. 칸·합계·칩은 이것으로 그린다. */
export const human = (entries: Activity[]) => once(entries.filter((e) => e.source !== "agent"));

const rank = (e: Activity) => (e.source === "timer" || e.source === "manual" ? 0 : e.passive ? 2 : 1);

/** 같은 시각에 기록이 여럿이면(여러 기기 등) 한 조각만 남긴다.
 *  사람이 잰 시간 → 입력 → 영상·소리, 같으면 더 늦게 시작한 조각. 이긴 구간만큼 잘라서 돌려준다. */
export function once(entries: Activity[]): Activity[] {
  const xs = entries.map((e, i) => ({ e, i, s: Date.parse(e.startedAt), f: Date.parse(e.endedAt) })).filter((x) => x.s < x.f);
  const cuts = [...new Set(xs.flatMap((x) => [x.s, x.f]))].sort((a, b) => a - b);
  const won = new Map<number, [number, number][]>();
  for (let k = 0; k + 1 < cuts.length; k++) {
    const a = cuts[k]!, b = cuts[k + 1]!;
    let best: (typeof xs)[number] | null = null;
    for (const x of xs) {
      if (x.s > a || x.f < b) continue;
      if (!best || rank(x.e) < rank(best.e) || (rank(x.e) === rank(best.e) && (x.s > best.s || (x.s === best.s && x.i < best.i)))) best = x;
    }
    if (!best) continue;
    const segs = won.get(best.i) ?? [];
    const last = segs[segs.length - 1];
    if (last && last[1] === a) last[1] = b; else segs.push([a, b]);
    won.set(best.i, segs);
  }
  const out: Activity[] = [];
  xs.forEach((x) => {
    for (const [a, b] of won.get(x.i) ?? []) {
      out.push(a === x.s && b === x.f ? x.e : { ...x.e, startedAt: new Date(a).toISOString(), endedAt: new Date(b).toISOString() });
    }
  });
  return out.sort((p, q) => Date.parse(p.startedAt) - Date.parse(q.startedAt));
}

const clip = (e: Activity, date: string) => {
  const d0 = Date.parse(`${date}T00:00:00+09:00`);
  return Math.max(0, Math.min(Date.parse(e.endedAt), d0 + 86_400_000) - Math.max(Date.parse(e.startedAt), d0)) / 60_000;
};

export interface ProjectDay { name: string | null; focus: number; other: number; cards: string[] }

/** 프로젝트별 하루 정리: 사람 집중·그 밖 시간(분), "한 일" 카드 제목. */
export function byProject(entries: Activity[], date: string): ProjectDay[] {
  const m = new Map<string | null, ProjectDay>();
  for (const e of human(entries)) {
    const k = e.projectLabel ?? null;
    const r = m.get(k) ?? { name: k, focus: 0, other: 0, cards: [] };
    const min = clip(e, date);
    if (e.category === "focus") r.focus += min;
    else r.other += min;
    if (e.cardTitle && !r.cards.includes(e.cardTitle)) r.cards.push(e.cardTitle);
    m.set(k, r);
  }
  return [...m.values()]
    .filter((r) => r.focus + r.other >= 1)
    .sort((a, b) => (a.name === null ? 1 : 0) - (b.name === null ? 1 : 0) || b.focus - a.focus);
}

export const CAT_COLOR: Record<Category, string> = {
  focus: "var(--activity-focus)",
  neutral: "var(--activity-neutral)",
  distract: "var(--activity-distract)",
};
export const CAT_LABEL: Record<Category, string> = { focus: "집중", neutral: "중립", distract: "딴짓" };
export const CATEGORY_NAME = CAT_LABEL;

/** 하루를 10분 칸 144개로. 칸마다 가장 오래 쓴 종류(없으면 null). */
export function slots(entries: Activity[], date: string): (Category | null)[] {
  const acc = Array.from({ length: 144 }, () => ({ focus: 0, neutral: 0, distract: 0 }));
  for (const e of entries) {
    const s = Math.max(0, kstHours(e.startedAt, date) * 6);
    const f = Math.min(144, kstHours(e.endedAt, date) * 6);
    for (let i = Math.floor(s); i < f; i++) {
      const overlap = Math.min(f, i + 1) - Math.max(s, i);
      if (overlap > 0) acc[i]![e.category] += overlap;
    }
  }
  return acc.map((a) => {
    const best = (Object.keys(a) as Category[]).reduce((x, y) => (a[y] > a[x] ? y : x), "focus");
    return a[best] >= 0.3 ? best : null;
  });
}

/** 연속한 같은 종류 칸을 묶는다(주간 보기용). */
export function runs(cells: (Category | null)[]): { start: number; end: number; cat: Category }[] {
  const out: { start: number; end: number; cat: Category }[] = [];
  cells.forEach((c, i) => {
    if (!c) return;
    const last = out[out.length - 1];
    if (last && last.cat === c && last.end === i) last.end = i + 1;
    else out.push({ start: i, end: i + 1, cat: c });
  });
  return out;
}

/** 종류별 합계(시간). */
export function totals(entries: Activity[], date?: string): Record<Category, number> {
  const t = { focus: 0, neutral: 0, distract: 0 };
  for (const e of entries) {
    let s = Date.parse(e.startedAt), f = Date.parse(e.endedAt);
    if (date) {
      const d0 = Date.parse(`${date}T00:00:00+09:00`);
      s = Math.max(s, d0); f = Math.min(f, d0 + 86_400_000);
    }
    if (f > s) t[e.category] += (f - s) / 3_600_000;
  }
  return t;
}

/** 같은 앱이 붙어 이어지면 합친 기록 칩. */
export function chips(entries: Activity[]): (Activity & { minutes: number })[] {
  const out: (Activity & { minutes: number })[] = [];
  for (const e of entries) {
    const last = out[out.length - 1];
    const gap = last ? (Date.parse(e.startedAt) - Date.parse(last.endedAt)) / 60_000 : Infinity;
    if (
      last &&
      last.source !== "manual" &&
      e.source !== "manual" &&
      last.app === e.app &&
      (last.device ?? null) === (e.device ?? null) &&
      gap <= 15
    ) {
      last.endedAt = e.endedAt;
      last.minutes += (Date.parse(e.endedAt) - Date.parse(e.startedAt)) / 60_000;
      continue;
    }
    out.push({ ...e, minutes: (Date.parse(e.endedAt) - Date.parse(e.startedAt)) / 60_000 });
  }
  return out;
}
