import { describe, expect, it } from "vitest";
import { addDays, dayParts, fmtDuration, fmtHm, isDate, kstDayRange, kstHm, kstHours, kstIso, relTime, todayKst, tomorrowNineKst } from "./dates";

describe("dates (한국 시간)", () => {
  it("UTC 저녁은 한국 다음 날이다", () => {
    expect(todayKst(new Date("2026-12-06T16:30:00Z"))).toBe("2026-12-07");
    expect(todayKst(new Date("2026-12-06T14:59:00Z"))).toBe("2026-12-06");
  });
  it("날짜 계산과 검사", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(isDate("2026-02-30")).toBe(false);
    expect(isDate("2026-02-28")).toBe(true);
    expect(isDate("2026-1-1")).toBe(false);
    expect(dayParts("2026-12-06").weekday).toBe("일요일");
  });
  it("한국 하루 범위와 시각 변환", () => {
    expect(kstDayRange("2026-12-07")).toEqual({ from: "2026-12-06T15:00:00.000Z", to: "2026-12-07T15:00:00.000Z" });
    expect(kstIso("2026-12-07", "09:30")).toBe("2026-12-07T00:30:00.000Z");
    expect(kstHours("2026-12-07T00:30:00.000Z", "2026-12-07")).toBe(9.5);
    expect(fmtHm(9.5)).toBe("09:30");
    expect(fmtDuration(5.5)).toBe("5시간 30분");
    expect(fmtDuration(0.5)).toBe("30분");
  });
});

import { monthGrid, weekNumber, weekStart } from "./dates";
describe("주·달", () => {
  it("일요일 시작 주", () => {
    expect(weekStart("2026-12-05")).toBe("2026-11-29");
    expect(weekStart("2026-11-29")).toBe("2026-11-29");
    expect(weekNumber("2026-01-01")).toEqual({ year: 2026, week: 1 });
    expect(weekNumber("2026-12-31").year).toBe(2027);
  });
  it("월요일 시작 주", () => {
    expect(weekStart("2026-12-06", 1)).toBe("2026-11-30");
    expect(weekStart("2026-12-07", 1)).toBe("2026-12-07");
    expect(monthGrid("2026-12-07", 1)).toEqual({ first: "2026-11-30", days: 42, month: "2026-12" });
  });
  it("달력 칸", () => {
    expect(monthGrid("2026-12-07")).toEqual({ first: "2026-11-29", days: 42, month: "2026-12" });
  });
});

describe("알림 시각", () => {
  const now = new Date("2026-12-07T05:00:00Z"); // 한국 12월 7일 14:00
  it("목록 시각은 오늘 HH:MM, 어제, 그 전은 날짜", () => {
    expect(relTime("2026-12-07T05:31:00Z", now)).toBe("14:31");
    expect(relTime("2026-12-06T16:10:00Z", now)).toBe("01:10"); // 한국 7일 새벽
    expect(relTime("2026-12-06T09:00:00Z", now)).toBe("어제");
    expect(relTime("2026-12-03T09:00:00Z", now)).toBe("12월 3일");
    expect(relTime("2025-12-03T09:00:00Z", now)).toBe("2025. 12. 3.");
  });
  it("내일 9시는 한국 기준", () => {
    expect(tomorrowNineKst(now)).toBe("2026-12-08T00:00:00.000Z");
    expect(tomorrowNineKst(new Date("2026-12-07T16:00:00Z"))).toBe("2026-12-09T00:00:00.000Z");
  });
  it("kstHm", () => expect(kstHm("2026-12-06T09:02:00Z")).toBe("18:02"));
});
