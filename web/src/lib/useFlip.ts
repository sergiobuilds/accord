import { useLayoutEffect, useRef } from "react";

/** 아래로 여는 메뉴가 감싼 칸(overflow로 자르는 조상) 밑으로 넘치면 위로 연다.
 * state가 바뀔 때마다(열기, 하위 메뉴로 바꾸기) 다시 잰다. 거짓 같은 값이면 닫힌 것. */
export function useFlipMenu<T extends HTMLElement>(state: unknown) {
  const ref = useRef<T>(null);
  const base = useRef<string | null>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!state || !m) return;
    if (base.current === null || m.style.top !== "auto") base.current = m.style.top || "0px";
    m.style.top = base.current;
    m.style.bottom = "";
    const r = m.getBoundingClientRect();
    let limit = window.innerHeight;
    let ceil = 0;
    for (let p = m.parentElement; p; p = p.parentElement) {
      const o = getComputedStyle(p);
      if (/(hidden|auto|scroll|clip)/.test(o.overflowY)) {
        const c = p.getBoundingClientRect();
        limit = Math.min(limit, c.bottom);
        ceil = Math.max(ceil, c.top);
        break;
      }
    }
    if (r.bottom <= limit) return;
    // 위로 열 자리가 있을 때만 뒤집는다(top 기준이던 거리를 아래 기준으로). 위로 연 메뉴의 윗끝 = 단추 윗끝 - 메뉴 높이.
    const top = parseFloat(base.current);
    if (r.top - top - r.height < ceil) return;
    m.style.top = "auto";
    m.style.bottom = `${top}px`;
  }, [state]);
  return ref;
}
