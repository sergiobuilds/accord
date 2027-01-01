import { useEffect, type RefObject } from "react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// 대화상자 밖에서 마지막으로 초점을 가졌던 곳. 대화상자 안 입력 칸이 바로 초점을 가져가도 돌아갈 곳을 안다.
let lastOutside: HTMLElement | null = null;
if (typeof document !== "undefined") {
  document.addEventListener("focusin", (e) => {
    const t = e.target as HTMLElement | null;
    if (t && !t.closest('[aria-modal="true"]')) lastOutside = t;
  }, true);
}

/** 대화상자가 열려 있는 동안 Tab이 그 안에서만 돌고, 닫히면 열기 전에 있던 곳으로 초점을 돌려준다. */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active = true) {
  useEffect(() => {
    if (!active) return;
    const before = lastOutside;
    const onKey = (e: KeyboardEvent) => {
      const box = ref.current;
      if (e.key !== "Tab" || !box) return;
      const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) return;
      const first = items[0]!, last = items[items.length - 1]!;
      const inside = box.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !inside)) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    const box = ref.current;
    return () => {
      document.removeEventListener("keydown", onKey);
      // 정말 닫혀서 대화상자가 사라졌고 초점이 갈 곳을 잃었을 때만 돌려준다.
      // (개발 모드의 두 번 실행이나, 닫으며 다른 칸을 누른 경우에 초점을 빼앗지 않게.)
      setTimeout(() => {
        if (box?.isConnected) return;
        const now = document.activeElement;
        if (now && now !== document.body) return;
        if (before && document.contains(before)) before.focus();
      }, 0);
    };
  }, [ref, active]);
}
