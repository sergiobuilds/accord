// 타임박스 시간 계산·15분 스냅 순수 유틸.

const QUARTER = 0.25;

/** 픽셀 Y 좌표를 15분 단위로 반올림·범위 고정한다. */
export function snapQuarter(yPx: number, hourH: number, startHour: number, endHour: number): number {
  const raw = startHour + yPx / hourH;
  const snapped = Math.round(raw / QUARTER) * QUARTER;
  return Math.max(startHour, Math.min(endHour, snapped));
}

/** 빈 칸 클릭/드래그 결과로 `[시작, 끝]` 시각(시간 단위)을 계산한다.
 * 드래그 길이가 15분 미만이면 단순 클릭으로 보고 기본 1시간 블록을 반환한다. */
export function rangeFromDrag(
  anchorHour: number,
  currentHour: number,
  startHour: number,
  endHour: number,
  defaultMinutes = 60,
): [number, number] {
  const lo = Math.max(startHour, Math.min(anchorHour, currentHour));
  const hi = Math.min(endHour, Math.max(anchorHour, currentHour));
  if (hi - lo >= QUARTER) {
    return [lo, Math.max(lo + QUARTER, hi)];
  }
  const s = Math.max(startHour, Math.min(endHour - QUARTER, lo));
  const f = Math.min(endHour, s + defaultMinutes / 60);
  return [s, Math.max(s + QUARTER, f)];
}

/** 블록 이동(드래그) 시 원래 길이를 유지한 채 `[새 시작, 새 끝]`을 계산한다(0~24시 범위). */
export function moveRange(
  origStart: number,
  origEnd: number,
  deltaHours: number,
  minHour = 0,
  maxHour = 24,
): [number, number] {
  const dur = Math.max(QUARTER, origEnd - origStart);
  const snappedDelta = Math.round(deltaHours / QUARTER) * QUARTER;
  const s = Math.max(minHour, Math.min(maxHour - dur, origStart + snappedDelta));
  return [s, s + dur];
}

/** 블록 하단 핸들 리사이즈 시 최소 15분을 유지하며 `[시작, 새 끝]`을 계산한다. */
export function resizeEndRange(
  origStart: number,
  origEnd: number,
  deltaHours: number,
  maxHour = 24,
): [number, number] {
  const snappedDelta = Math.round(deltaHours / QUARTER) * QUARTER;
  const f = Math.max(origStart + QUARTER, Math.min(maxHour, origEnd + snappedDelta));
  return [origStart, f];
}

/** 현재 시각 기준 다음 30분 경계(기본 1시간 블록)를 반환한다. */
export function nextHalfHourSlot(nowHours: number): [number, number] {
  const rounded = Math.ceil(nowHours * 2) / 2;
  const s = Math.max(0, Math.min(23, rounded));
  return [s, Math.min(24, s + 1)];
}
