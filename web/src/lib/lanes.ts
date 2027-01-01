/**
 * 겹치는 일정을 나란히 놓는다(달력의 흔한 방식). 시작 순으로 비어 있는 가장 왼쪽 줄에 넣고,
 * 서로 이어 겹치는 묶음마다 줄 수를 센다. 돌려주는 순서는 받은 순서와 같다.
 */
export function lanes(items: { s: number; f: number }[]): { lane: number; cols: number }[] {
  const order = items.map((it, i) => ({ ...it, i })).sort((a, b) => a.s - b.s || b.f - a.f);
  const out: { lane: number; cols: number }[] = items.map(() => ({ lane: 0, cols: 1 }));
  let group: number[] = [];
  let ends: number[] = [];
  let groupEnd = -Infinity;
  const close = () => { for (const i of group) out[i] = { lane: out[i]?.lane ?? 0, cols: ends.length }; group = []; ends = []; };
  for (const it of order) {
    if (it.s >= groupEnd) close();
    let lane = ends.findIndex((e) => e <= it.s);
    if (lane < 0) { lane = ends.length; ends.push(it.f); } else ends[lane] = it.f;
    out[it.i] = { lane, cols: 1 };
    group.push(it.i);
    groupEnd = Math.max(groupEnd === -Infinity ? it.f : groupEnd, it.f);
  }
  close();
  return out;
}

export interface LaneMore { s: number; f: number; lane: number; cols: number; items: number[] }

/**
 * 칸이 좁아 max줄까지만 나란히 놓는다. 넘치는 묶음은 마지막 줄(max-1)부터를 「+N」 묶음으로 접는다.
 * 접힌 것끼리 시간이 이어 겹치면 한 묶음이다. show[i]가 null이면 그 일정은 묶음 안에 있다.
 */
export function capLanes(items: { s: number; f: number }[], info: { lane: number; cols: number }[], max: number): { show: ({ lane: number; cols: number } | null)[]; more: LaneMore[] } {
  const show = info.map((x) => (x.cols <= max ? x : x.lane < max - 1 ? { lane: x.lane, cols: max } : null));
  const folded = items.map((it, i) => ({ ...it, i })).filter(({ i }) => show[i] === null).sort((a, b) => a.s - b.s);
  const more: LaneMore[] = [];
  for (const it of folded) {
    const last = more[more.length - 1];
    if (last && it.s < last.f) { last.f = Math.max(last.f, it.f); last.items.push(it.i); }
    else more.push({ s: it.s, f: it.f, lane: max - 1, cols: max, items: [it.i] });
  }
  return { show, more };
}
