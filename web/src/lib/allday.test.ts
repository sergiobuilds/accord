import { describe, expect, it } from "vitest";
import { lanes } from "./lanes";
import { kstHours } from "./dates";
import { allDayDates, allDayOn, timedEvents } from "./allday";
import type { CalEvent } from "./types";

const ev = (id: string, startsAt: string, endsAt: string, allDay = false): CalEvent => ({
  id, kind: "appointment", title: id, startsAt, endsAt, roleId: null, taskId: null, location: "", note: "", version: 1, allDay,
});
// 서울 12/10 하루 종일: 12/09 15:00Z ~ 12/10 15:00Z
const bd = ev("Happy birthday!", "2026-12-09T15:00:00Z", "2026-12-10T15:00:00Z", true);
const trip = ev("출장", "2026-12-09T15:00:00Z", "2026-12-12T15:00:00Z", true);
const lunch = ev("점심", "2026-12-10T03:00:00Z", "2026-12-10T04:00:00Z");

describe("allday", () => {
  it("하루 종일 일정은 그 한국 날짜 하나로만 센다(UTC 경계에서 전날·다음 날로 새지 않는다)", () => {
    expect(allDayDates(bd)).toEqual(["2026-12-10"]);
    expect(allDayOn([bd], "2026-12-09")).toEqual([]);
    expect(allDayOn([bd], "2026-12-11")).toEqual([]);
  });
  it("여러 날 종일 일정은 각 날짜에 한 번씩", () => {
    expect(allDayDates(trip)).toEqual(["2026-12-10", "2026-12-11", "2026-12-12"]);
    for (const d of ["2026-12-10", "2026-12-11", "2026-12-12"]) expect(allDayOn([trip, trip], d)).toHaveLength(1);
    expect(allDayOn([trip], "2026-12-13")).toEqual([]);
  });
  it("종일 칸에는 종일 일정만, 시간축에는 종일이 아닌 일정만", () => {
    const all = [bd, lunch, trip];
    expect(allDayOn(all, "2026-12-10").map((e) => e.id)).toEqual(["Happy birthday!", "출장"]);
    expect(timedEvents(all).map((e) => e.id)).toEqual(["점심"]);
  });
  it("종일 일정을 빼면 시간 일정이 쪼개지거나 하위로 붙지 않는다", () => {
    const date = "2026-12-10";
    const cols = (evs: CalEvent[]) => lanes(evs.map((e) => ({ s: Math.max(0, kstHours(e.startsAt, date)), f: Math.min(24, kstHours(e.endsAt, date)) })));
    // 그대로 시간축에 넣으면 하루짜리 막대가 점심과 겹쳐 두 줄로 쪼개진다(원래 버그).
    expect(cols([bd, lunch]).map((l) => l.cols)).toEqual([2, 2]);
    expect(cols(timedEvents([bd, lunch]))).toEqual([{ lane: 0, cols: 1 }]);
  });
});
