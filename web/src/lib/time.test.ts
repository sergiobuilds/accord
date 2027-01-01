import { describe, expect, it } from "vitest";
import { attributionBody, fmtMin, pct, shiftDate, timeRange } from "./time";

describe("time helpers", () => {
  it("computes range and shifts dates across units", () => {
    expect(timeRange("week", "2026-12-17")).toEqual({ from: "2026-12-13", to: "2026-12-19" });
    expect(shiftDate("month", "2026-12-17", 1)).toBe("2027-01-01");
    expect(shiftDate("day", "2026-12-17", -1)).toBe("2026-12-16");
  });

  it("formats minutes and safe percentages", () => {
    expect(fmtMin(0)).toBe("0분");
    expect(fmtMin(75)).toBe("1시간 15분");
    expect(fmtMin(120)).toBe("2시간");
    expect(pct(0.456)).toBe(46);
    expect(pct(Number.NaN)).toBe(0);
  });

  it("builds attributionBody preserving project role autofill", () => {
    expect(attributionBody({ roleId: null, projectId: "p1", taskId: null })).toEqual({ projectId: "p1", taskId: null });
    expect(attributionBody({ roleId: null, projectId: null, taskId: null })).toEqual({ roleId: null, projectId: null, taskId: null });
    expect(attributionBody({ roleId: null, projectId: null, taskId: "t1" })).toEqual({ taskId: "t1" });
  });
});
