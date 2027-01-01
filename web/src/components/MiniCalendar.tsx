// 날짜 클릭 시 여는 미니 달력 팝오버 (DAY 빠른 날짜 이동용).
import { useEffect, useRef, useState } from "react";
import { addDays, monthGrid, todayKst } from "../lib/dates";
import { HOLIDAYS } from "../lib/holidays";

const WD_SUN = ["일", "월", "화", "수", "목", "금", "토"];
const WD_MON = ["월", "화", "수", "목", "금", "토", "일"];

export function MiniCalendar({
  date,
  weekStartsOn = 0,
  onPick,
  onClose,
}: {
  date: string;
  weekStartsOn?: 0 | 1;
  onPick: (ymd: string) => void;
  onClose: () => void;
}) {
  const [cursor, setCursor] = useState(date.slice(0, 7) + "-01");
  const ref = useRef<HTMLDivElement>(null);
  const today = todayKst();

  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) onClose(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const { first, days, month } = monthGrid(cursor, weekStartsOn);
  const cells = Array.from({ length: days }, (_, i) => addDays(first, i));
  const [y, m] = [Number(month.slice(0, 4)), Number(month.slice(5, 7))];
  const wd = weekStartsOn === 1 ? WD_MON : WD_SUN;

  return (
    <div ref={ref} className="menu mini-cal" role="dialog" aria-label="날짜 고르기">
      <div className="mini-cal-head">
        <button type="button" className="nav-btn" aria-label="지난달" onClick={() => setCursor(`${addDays(`${month}-01`, -1).slice(0, 7)}-01`)}>‹</button>
        <b className="tnum">{y}년 {m}월</b>
        <button type="button" className="nav-btn" aria-label="다음 달" onClick={() => setCursor(`${addDays(`${month}-01`, 32).slice(0, 7)}-01`)}>›</button>
      </div>
      <div className="mini-cal-wd">
        {wd.map((w) => (
          <span key={w} style={{ color: w === "일" ? "var(--sunday)" : w === "토" ? "var(--saturday)" : undefined }}>{w}</span>
        ))}
      </div>
      <div className="mini-cal-grid">
        {cells.map((d) => {
          const inMonth = d.startsWith(month);
          const hol = HOLIDAYS[d]?.off;
          const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
          const color = d === date ? undefined : dow === 0 || hol ? "var(--sunday)" : dow === 6 ? "var(--saturday)" : undefined;
          return (
            <button
              key={d}
              type="button"
              className={`mini-cal-day tnum${inMonth ? "" : " out"}${d === today ? " is-today" : ""}${d === date ? " is-sel" : ""}`}
              style={{ color }}
              onClick={() => { onPick(d); onClose(); }}
            >
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
      <div className="mini-cal-foot">
        <button type="button" className="btn-link" onClick={() => { onPick(today); onClose(); }}>오늘로 이동</button>
      </div>
    </div>
  );
}
