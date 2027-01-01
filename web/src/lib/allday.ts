// 종일 일정은 시간축 일정이 아니다: 그날 맨 위 「종일」 칸에 한 번만 두고, 겹침·계획 시간 계산에서 뺀다.
// 종일 일정의 끝(endsAt)은 포함하지 않는 시각(서울 자정)이라 마지막 날은 끝 직전(1ms 앞)의 한국 날짜다.
import { addDays, todayKst } from "./dates";
import type { CalEvent } from "./types";

/** 시간축에 놓는 일정(종일이 아닌 것). */
export function timedEvents(evs: CalEvent[]): CalEvent[] {
  return evs.filter((e) => !e.allDay);
}

/** 종일 일정이 걸친 한국 날짜들(시작일 ~ 마지막 날). 자정 경계가 UTC로 바뀌어도 하루씩만 센다. */
export function allDayDates(e: Pick<CalEvent, "startsAt" | "endsAt">): string[] {
  const first = todayKst(new Date(e.startsAt));
  const last = todayKst(new Date(Date.parse(e.endsAt) - 1));
  const out = [first];
  // 잘못된 값이 와도 끝없이 늘지 않게 상한을 둔다.
  for (let d = addDays(first, 1); d <= last && out.length < 400; d = addDays(d, 1)) out.push(d);
  return out;
}

/** 그날 「종일」 칸에 보일 일정. 여러 날에 걸친 일정은 날마다 한 번씩, 같은 날 안에서는 한 번만. */
export function allDayOn(evs: CalEvent[], date: string): CalEvent[] {
  const seen = new Set<string>();
  return evs.filter((e) => {
    if (!e.allDay || seen.has(e.id) || !allDayDates(e).includes(date)) return false;
    seen.add(e.id);
    return true;
  });
}
