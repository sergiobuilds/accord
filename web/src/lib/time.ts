// 시간 화면 계산: 기간 단위(하루·주·월·년)의 범위, 이동, 칸(bucket) 이름, 분 표기.
import { addDays, dayParts, weekStart } from "./dates";

export type TimeUnit = "day" | "week" | "month" | "year";
export const UNITS: { key: TimeUnit; label: string }[] = [
  { key: "day", label: "하루" },
  { key: "week", label: "주" },
  { key: "month", label: "월" },
  { key: "year", label: "년" },
];

const pad = (n: number) => String(n).padStart(2, "0");

function lastDayOfMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function timeRange(unit: TimeUnit, date: string): { from: string; to: string } {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  switch (unit) {
    case "day": return { from: date, to: date };
    case "week": { const from = weekStart(date); return { from, to: addDays(from, 6) }; }
    case "month": return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${pad(lastDayOfMonth(y, m))}` };
    case "year": return { from: `${y}-01-01`, to: `${y}-12-31` };
  }
}

export function shiftDate(unit: TimeUnit, date: string, n: number): string {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  switch (unit) {
    case "day": return addDays(date, n);
    case "week": return addDays(date, 7 * n);
    case "month": {
      const t = y * 12 + (m - 1) + n;
      return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}-01`;
    }
    case "year": return `${y + n}-01-01`;
  }
}

const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`;

export function rangeLabel(unit: TimeUnit, date: string): string {
  const { from, to } = timeRange(unit, date);
  switch (unit) {
    case "day": return `${md(date)} ${dayParts(date).weekday}`;
    case "week": return `${md(from)} – ${md(to)}`;
    case "month": return `${from.slice(0, 4)}년 ${Number(from.slice(5, 7))}월`;
    case "year": return `${from.slice(0, 4)}년`;
  }
}

export const UNIT_NOUN: Record<TimeUnit, string> = { day: "날", week: "주", month: "달", year: "해" };

export function bucketKeys(unit: TimeUnit, date: string): string[] {
  const { from, to } = timeRange(unit, date);
  if (unit === "day") return Array.from({ length: 24 }, (_, h) => pad(h));
  if (unit === "year") return Array.from({ length: 12 }, (_, i) => `${from.slice(0, 4)}-${pad(i + 1)}`);
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

const WD = ["일", "월", "화", "수", "목", "금", "토"];

export function bucketLabel(unit: TimeUnit, key: string): { text: string; tone: "sun" | "sat" | null; title: string } {
  if (unit === "day") return { text: String(Number(key)), tone: null, title: `${Number(key)}시` };
  if (unit === "year") return { text: `${Number(key.slice(5))}월`, tone: null, title: `${key.slice(0, 4)}년 ${Number(key.slice(5))}월` };
  const wd = new Date(`${key}T00:00:00Z`).getUTCDay();
  const tone = wd === 0 ? "sun" : wd === 6 ? "sat" : null;
  return { text: unit === "week" ? WD[wd]! : String(Number(key.slice(8))), tone, title: `${md(key)} ${dayParts(key).weekday}` };
}

export interface Bucket { key: string; focus: number; neutral: number; distract: number }

export function fillBuckets(unit: TimeUnit, date: string, rows: Bucket[]): Bucket[] {
  const map = new Map(rows.map((r) => [r.key, r]));
  return bucketKeys(unit, date).map((key) => map.get(key) ?? { key, focus: 0, neutral: 0, distract: 0 });
}

export function stackHeights(b: Bucket[], max: number): { focus: number; neutral: number; distract: number }[] {
  const top = Math.max(0, ...b.map((x) => x.focus + x.neutral + x.distract));
  const k = top ? max / top : 0;
  return b.map((x) => ({ focus: Math.round(x.focus * k), neutral: Math.round(x.neutral * k), distract: Math.round(x.distract * k) }));
}

export function fmtMin(min: number): string {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h && r) return `${h}시간 ${r}분`;
  if (h) return `${h}시간`;
  return `${r}분`;
}

export function pct(share: number): number {
  return Math.round((Number.isFinite(share) ? share : 0) * 100);
}

export function widthPct(value: number, max: number): number {
  if (!max || value <= 0) return 0;
  return Math.min(100, Math.round((value / max) * 1000) / 10);
}

export function kstIsoRange(from: string, to: string): { from: string; to: string } {
  return {
    from: new Date(`${from}T00:00:00+09:00`).toISOString(),
    to: new Date(`${addDays(to, 1)}T00:00:00+09:00`).toISOString(),
  };
}

export function kstStamp(iso: string): string {
  const k = new Date(Date.parse(iso) + 9 * 3_600_000);
  return `${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일 ${pad(k.getUTCHours())}:${pad(k.getUTCMinutes())}`;
}

export function kstClock(iso: string): string {
  const k = new Date(Date.parse(iso) + 9 * 3_600_000);
  return `${pad(k.getUTCHours())}:${pad(k.getUTCMinutes())}`;
}

export function attributionBody(v: { roleId: string | null; projectId: string | null; taskId: string | null }): { roleId?: string | null; projectId?: string | null; taskId: string | null } {
  if (v.taskId) return v.roleId ? { taskId: v.taskId, roleId: v.roleId } : { taskId: v.taskId };
  if (v.projectId) return v.roleId ? { taskId: null, projectId: v.projectId, roleId: v.roleId } : { taskId: null, projectId: v.projectId };
  return { taskId: null, projectId: null, roleId: v.roleId };
}
