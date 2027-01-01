// 한국 음력 표시 헬퍼 (Intl chinese calendar 활용, 외부 의존성 없음).

export interface LunarDate {
  month: number;
  day: number;
  isLeap: boolean;
  label: string;
}

const fmt = typeof Intl !== "undefined"
  ? new Intl.DateTimeFormat("ko-KR-u-ca-chinese", { month: "numeric", day: "numeric" })
  : null;

/** YYYY-MM-DD 양력 날짜를 음력 월·일로 변환한다. 파싱할 수 없으면 null. */
export function toLunar(ymd: string): LunarDate | null {
  if (!fmt) return null;
  const d = new Date(`${ymd}T12:00:00+09:00`);
  if (Number.isNaN(d.getTime())) return null;
  const parts = fmt.formatToParts(d);
  const rawMonth = parts.find((p) => p.type === "month")?.value ?? "";
  const rawDay = parts.find((p) => p.type === "day")?.value ?? "";
  const isLeap = rawMonth.includes("윤");
  const month = parseInt(rawMonth.replace(/[^\d]/g, ""), 10);
  const day = parseInt(rawDay.replace(/[^\d]/g, ""), 10);
  if (!Number.isFinite(month) || !Number.isFinite(day)) return null;
  return { month, day, isLeap, label: `음 ${isLeap ? "윤" : ""}${month}.${day}` };
}

/** 월간 달력용 배지: 음력 초하루(1일)·보름(15일)만 간결하게 반환한다. */
export function lunarBadge(ymd: string): string | null {
  const l = toLunar(ymd);
  if (!l || (l.day !== 1 && l.day !== 15)) return null;
  return l.label;
}
