import { describe, expect, it } from "vitest";
import { capLanes, lanes } from "./lanes";

describe("lanes", () => {
  it("겹치지 않으면 한 줄", () => expect(lanes([{ s: 9, f: 10 }, { s: 10, f: 11 }])).toEqual([{ lane: 0, cols: 1 }, { lane: 0, cols: 1 }]));
  it("같은 시간 둘은 나란히", () => expect(lanes([{ s: 10, f: 11.5 }, { s: 10, f: 11.5 }])).toEqual([{ lane: 0, cols: 2 }, { lane: 1, cols: 2 }]));
  it("이어 겹치는 묶음은 같은 줄 수, 빈 줄은 다시 씀", () =>
    expect(lanes([{ s: 9, f: 11 }, { s: 10, f: 12 }, { s: 11, f: 13 }, { s: 14, f: 15 }])).toEqual([
      { lane: 0, cols: 2 }, { lane: 1, cols: 2 }, { lane: 0, cols: 2 }, { lane: 0, cols: 1 },
    ]));
});

describe("capLanes", () => {
  it("max 줄 안이면 그대로", () => {
    const it = [{ s: 9, f: 10 }, { s: 9, f: 10 }];
    expect(capLanes(it, lanes(it), 2)).toEqual({ show: [{ lane: 0, cols: 2 }, { lane: 1, cols: 2 }], more: [] });
  });
  it("넘치면 마지막 줄부터 묶음으로 접는다", () => {
    const it = [{ s: 9, f: 11 }, { s: 9, f: 10 }, { s: 9.5, f: 10.5 }, { s: 10, f: 12 }];
    const { show, more } = capLanes(it, lanes(it), 2);
    expect(show[0]).toEqual({ lane: 0, cols: 2 });
    expect(show.filter((x) => x === null)).toHaveLength(3);
    expect(more).toEqual([{ s: 9, f: 12, lane: 1, cols: 2, items: [1, 2, 3] }]);
  });
  it("떨어진 접힘은 따로 묶는다", () => {
    const it = [{ s: 9, f: 10 }, { s: 9, f: 10 }, { s: 9, f: 10 }, { s: 14, f: 15 }, { s: 14, f: 15 }, { s: 14, f: 15 }];
    const { more } = capLanes(it, lanes(it), 2);
    expect(more.map((m) => [m.s, m.f, m.items.length])).toEqual([[9, 10, 2], [14, 15, 2]]);
  });
});
