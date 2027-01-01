import { describe, expect, it } from "vitest";
import { moveRange, nextHalfHourSlot, rangeFromDrag, resizeEndRange, snapQuarter } from "./timebox";

describe("timebox helpers", () => {
  it("snaps pixel Y coordinate to 15-minute increments and clamps bounds", () => {
    expect(snapQuarter(0, 56, 8, 21)).toBe(8);
    expect(snapQuarter(14, 56, 8, 21)).toBe(8.25);
    expect(snapQuarter(28, 56, 8, 21)).toBe(8.5);
    expect(snapQuarter(-40, 56, 8, 21)).toBe(8);
    expect(snapQuarter(56 * 20, 56, 8, 21)).toBe(21);
  });

  it("treats short click as 1-hour block and drag >= 15m as selected range", () => {
    expect(rangeFromDrag(10, 10, 8, 21)).toEqual([10, 11]);
    expect(rangeFromDrag(20.75, 20.75, 8, 21)).toEqual([20.75, 21]);
    expect(rangeFromDrag(9, 10.5, 8, 21)).toEqual([9, 10.5]);
    expect(rangeFromDrag(12, 10, 8, 21)).toEqual([10, 12]);
  });

  it("moves range preserving duration within 0..24", () => {
    expect(moveRange(9, 10.5, 1.3)).toEqual([10.25, 11.75]);
    expect(moveRange(9, 10, -12)).toEqual([0, 1]);
    expect(moveRange(22, 23.5, 5)).toEqual([22.5, 24]);
  });

  it("resizes end time with minimum 15-minute duration", () => {
    expect(resizeEndRange(9, 10, 0.7)).toEqual([9, 10.75]);
    expect(resizeEndRange(9, 10, -5)).toEqual([9, 9.25]);
    expect(resizeEndRange(22, 23, 5)).toEqual([22, 24]);
  });

  it("computes next half-hour slot safely", () => {
    expect(nextHalfHourSlot(10.1)).toEqual([10.5, 11.5]);
    expect(nextHalfHourSlot(10.6)).toEqual([11, 12]);
    expect(nextHalfHourSlot(23.8)).toEqual([23, 24]);
  });
});
