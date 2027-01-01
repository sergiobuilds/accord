import { describe, expect, it } from "vitest";
import { byProject, chips, human, once, runs, slots, totals, type Activity } from "./activity";

const act = (id: string, start: string, end: string, app: string, category: Activity["category"], extra: Partial<Activity> = {}): Activity => ({
  id,
  startedAt: start,
  endedAt: end,
  app,
  detail: "",
  category,
  ...extra,
});

describe("activity helpers", () => {
  it("deduplicates overlapping segments prioritizing manual over active recorder over passive", () => {
    const res = once([
      act("1", "2026-12-17T00:00:00Z", "2026-12-17T01:00:00Z", "YouTube", "neutral", { passive: true, source: "recorder" }),
      act("2", "2026-12-17T00:15:00Z", "2026-12-17T00:45:00Z", "Cursor", "focus", { source: "recorder" }),
      act("3", "2026-12-17T00:20:00Z", "2026-12-17T00:30:00Z", "회의", "focus", { source: "manual" }),
    ]);
    expect(res.map((r) => [r.id, r.startedAt.slice(11, 16), r.endedAt.slice(11, 16)])).toEqual([
      ["1", "00:00", "00:15"],
      ["2", "00:15", "00:20"],
      ["3", "00:20", "00:30"],
      ["2", "00:30", "00:45"],
      ["1", "00:45", "01:00"],
    ]);
  });

  it("excludes agent entries in human() and computes 10-min slots & runs", () => {
    const d = "2026-12-17";
    const list = human([
      act("a", `${d}T09:00:00+09:00`, `${d}T09:20:00+09:00`, "Cursor", "focus", { source: "recorder" }),
      act("b", `${d}T09:20:00+09:00`, `${d}T09:30:00+09:00`, "Claude", "focus", { source: "agent" }),
    ]);
    expect(list).toHaveLength(1);
    const s = slots(list, d);
    expect(s[54]).toBe("focus");
    expect(s[55]).toBe("focus");
    expect(s[56]).toBeNull();
    expect(runs(s)).toEqual([{ start: 54, end: 56, cat: "focus" }]);
    expect(totals(list, d).focus).toBeCloseTo(1 / 3, 4);
  });

  it("keeps manual chips separate from adjacent recorder chips and summarizes by project", () => {
    const d = "2026-12-17";
    const entries = [
      act("r1", `${d}T10:00:00+09:00`, `${d}T10:20:00+09:00`, "Cursor", "focus", { source: "recorder", projectLabel: "ACC" }),
      act("r2", `${d}T10:25:00+09:00`, `${d}T10:40:00+09:00`, "Cursor", "focus", { source: "recorder", projectLabel: "ACC" }),
      act("m1", `${d}T10:40:00+09:00`, `${d}T11:10:00+09:00`, "Cursor", "focus", { source: "manual", projectLabel: "ACC" }),
    ];
    const c = chips(entries);
    expect(c).toHaveLength(2);
    expect(c[0]!.minutes).toBeCloseTo(35, 1);
    expect(c[1]!.id).toBe("m1");
    expect(byProject(entries, d)[0]).toMatchObject({ name: "ACC", focus: 65 });
  });
});
