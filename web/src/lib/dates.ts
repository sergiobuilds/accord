// 날짜는 한국 시간 기준 하루로 다룬다. 서버의 날짜 문자열은 YYYY-MM-DD.

const KST_OFFSET_MIN = 9 * 60;
const WEEKDAYS = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];

/** 지금 한국 날짜(YYYY-MM-DD). */
export function todayKst(now = new Date()): string {
  const k = new Date(now.getTime() + KST_OFFSET_MIN * 60_000);
  return k.toISOString().slice(0, 10);
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function isDate(s: string | undefined): s is string {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s;
}

export function dayParts(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  return {
    day: String(d.getUTCDate()).padStart(2, "0"),
    weekday: WEEKDAYS[d.getUTCDay()]!,
    weekdayIndex: d.getUTCDay(),
    month: `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월`,
    long: `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${WEEKDAYS[d.getUTCDay()]}`,
  };
}

/** 한국 날짜의 시작·끝을 UTC ISO로. */
export function kstDayRange(date: string): { from: string; to: string } {
  const start = new Date(`${date}T00:00:00+09:00`);
  return { from: start.toISOString(), to: new Date(start.getTime() + 86_400_000).toISOString() };
}

/** UTC ISO 시각을 그 한국 날짜 0시부터의 시간(소수)으로. */
export function kstHours(iso: string, date: string): number {
  const start = new Date(`${date}T00:00:00+09:00`).getTime();
  return (new Date(iso).getTime() - start) / 3_600_000;
}

/** 한국 날짜 + "HH:MM" → UTC ISO. */
export function kstIso(date: string, hhmm: string): string {
  return new Date(`${date}T${hhmm}:00+09:00`).toISOString();
}

export function fmtHm(hours: number): string {
  const m = Math.round(hours * 60);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function fmtDuration(hours: number): string {
  const m = Math.round(hours * 60);
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h && r) return `${h}시간 ${r}분`;
  if (h) return `${h}시간`;
  return `${r}분`;
}

/** 며칠 전인지. */
export function daysSince(iso: string, now = new Date()): number {
  return Math.floor((Date.parse(todayKst(now)) - Date.parse(todayKst(new Date(iso)))) / 86_400_000);
}

/** 그 날이 든 주의 시작일(0: 일요일, 1: 월요일). */
export function weekStart(date: string, startOn: 0 | 1 = 0): string {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
  const offset = (dow - startOn + 7) % 7;
  return addDays(date, -offset);
}

/** 일요일 시작 주 번호(1월 1일이 든 주가 1주). */
export function weekNumber(date: string): { year: number; week: number } {
  const sat = addDays(weekStart(date), 6);
  const year = Number(sat.slice(0, 4));
  const first = weekStart(`${year}-01-01`);
  return { year, week: Math.floor((Date.parse(weekStart(date)) - Date.parse(first)) / (7 * 86_400_000)) + 1 };
}

export function md(date: string): string {
  return `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일`;
}

/** 한 달 달력의 첫 칸(startOn: 0 일요일, 1 월요일). 칸은 언제나 6주(42칸)라 달마다 높이가 같다. */
export function monthGrid(date: string, startOn: 0 | 1 = 0): { first: string; days: number; month: string } {
  const month = date.slice(0, 7);
  return { first: weekStart(`${month}-01`, startOn), days: 42, month };
}

/** UTC ISO → 한국 날짜(YYYY-MM-DD). */
export function kstDate(iso: string): string {
  return todayKst(new Date(iso));
}

/** UTC ISO → 한국 "HH:MM". */
export function kstHm(iso: string): string {
  const k = new Date(Date.parse(iso) + 9 * 3_600_000);
  return `${String(k.getUTCHours()).padStart(2, "0")}:${String(k.getUTCMinutes()).padStart(2, "0")}`;
}

/** 목록 시각: 오늘이면 "14:31", 어제면 "어제", 올해면 "12월 4일", 아니면 "2025. 12. 4.". */
export function relTime(iso: string, now = new Date()): string {
  const d = kstDate(iso);
  const today = todayKst(now);
  if (d === today) return kstHm(iso);
  if (d === addDays(today, -1)) return "어제";
  if (d.slice(0, 4) === today.slice(0, 4)) return md(d);
  return `${d.slice(0, 4)}. ${Number(d.slice(5, 7))}. ${Number(d.slice(8))}.`;
}

/** 내일 한국 9시(UTC ISO). 알림 「나중에」가 쓴다. */
export function tomorrowNineKst(now = new Date()): string {
  return kstIso(addDays(todayKst(now), 1), "09:00");
}
