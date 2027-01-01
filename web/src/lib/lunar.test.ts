import { describe, expect, it } from "vitest";
import { lunarBadge, toLunar } from "./lunar";

describe("lunar (음력 변환)", () => {
  it("2026년 설날(2026-02-17)은 음력 1월 1일", () => {
    const l = toLunar("2026-02-17");
    expect(l).toEqual({ month: 1, day: 1, isLeap: false, label: "음 1.1" });
    expect(lunarBadge("2026-02-17")).toBe("음 1.1");
  });
  it("초하루(1일)와 보름(15일)만 배지를 표시한다", () => {
    expect(lunarBadge("2026-03-03")).toBe("음 1.15");
    expect(lunarBadge("2026-02-18")).toBeNull();
  });
});
