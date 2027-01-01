// 프로젝트·작업 화면 공통 부품: 우선순위 막대, 아바타, 라벨, 하위 진행, 마감, 메뉴, 알림.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { dotDate, dueTone, initials } from "../../../lib/projects";
import { useNotice } from "../../../lib/q-projects";
import { roleColor } from "../../../lib/roles";
import { URGENCY, type Assignee, type LabelRef } from "../../../lib/work";
import { useFocusTrap } from "../../../lib/focusTrap";

/** DB 역할 색 → 토큰(다크에서도 맞게). 없으면 빈 점 색. */
export const rc = (hex: string | null | undefined) => (hex ? roleColor({ color: hex }) : "var(--hollow-dot)");
/** 역할 색 옅은 바탕. */
export const tint = (hex: string | null | undefined, pct: number) => `color-mix(in srgb, ${rc(hex)} ${pct}%, transparent)`;

export function Dot({ color, size = 7 }: { color: string | null | undefined; size?: number }) {
  return <span className="pj-dot" style={{ background: rc(color), width: size, height: size }} />;
}

export function Urgency({ u }: { u: 0 | 1 | 2 | 3 | null }) {
  if (u === null) return <span className="pj-urg" title="우선순위 없음" aria-label="우선순위 없음"><i /><i /><i /><i /></span>;
  const label = `우선순위 ${URGENCY[u]}`;
  return <span className={`pj-urg u${u}`} title={label} role="img" aria-label={label}><i /><i /><i /><i /></span>;
}

export function Avatar({ a, lg }: { a: Assignee | { name: string }; lg?: boolean }) {
  return <span className={`pj-av${lg ? " lg" : ""}`} title={a.name}>{initials(a.name)}</span>;
}
export function Avatars({ list, max = 3 }: { list: Assignee[]; max?: number }) {
  if (!list.length) return null;
  return (
    <span className="pj-avs" aria-label={`담당 ${list.map((a) => a.name).join(", ")}`}>
      {list.slice(0, max).map((a, i) => <Avatar key={i} a={a} />)}
      {list.length > max ? <span className="pj-muted">+{list.length - max}</span> : null}
    </span>
  );
}
/** 아바타 + 이름(목록 담당 칸). */
export function Who({ list }: { list: Assignee[] }) {
  if (!list.length) return <span className="pj-muted">—</span>;
  const first = list[0]!;
  return <span className="pj-who" title={list.map((a) => a.name).join(", ")}><Avatar a={first} /><span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{first.name}{list.length > 1 ? ` +${list.length - 1}` : ""}</span></span>;
}

export function Label({ l }: { l: LabelRef }) {
  return <span className="pj-label">{l.name}</span>;
}

export function SubBar({ done, total }: { done: number; total: number }) {
  if (!total) return null;
  return (
    <span className="pj-sub" title={`하위 작업 ${done}/${total}`}>
      <span><span style={{ width: `${Math.round((done / total) * 100)}%` }} /></span>{done}/{total}
    </span>
  );
}

export function Due({ dueOn, today, done, suffix }: { dueOn: string | null; today: string; done?: boolean; suffix?: string }) {
  if (!dueOn) return null;
  const tone = dueTone(dueOn, today, done);
  return <span className={`pj-due ${tone}`} title={`마감 ${dueOn}${tone === "over" ? " · 지남" : ""}`}>{dotDate(dueOn)}{suffix ?? (tone === "over" && !done ? " 지남" : "")}</span>;
}

export function Comments({ n }: { n: number }) {
  if (!n) return null;
  return <span style={{ whiteSpace: "nowrap" }} title={`댓글 ${n}개`}><span aria-hidden="true">▢</span> {n}</span>;
}

/** 바깥 누르기·Esc로 닫는다. */
export function useDismiss(ref: React.RefObject<HTMLElement | null>, on: boolean, close: () => void) {
  useEffect(() => {
    if (!on) return;
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [on, ref, close]);
}

/** 단추 + 펼침 메뉴. children은 닫기 함수를 받는다. */
export function Pop({ label, button, children, right, className = "btn", ariaLabel, disabled, title }: {
  label?: ReactNode; button?: (open: boolean, toggle: () => void) => ReactNode; children: (close: () => void) => ReactNode;
  right?: boolean; className?: string; ariaLabel?: string; disabled?: boolean; title?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const [side, setSide] = useState<"left" | "right" | null>(null);
  const close = () => setOpen(false);
  useDismiss(ref, open, close);
  // 메뉴가 잘리면(보드 첫 열처럼 스크롤 칸 왼쪽 끝) 반대쪽으로 편다.
  useLayoutEffect(() => {
    if (!open) { setSide(null); return; }
    const m = ref.current?.querySelector<HTMLElement>(":scope > .menu");
    if (!m) return;
    let clip = { left: 0, right: window.innerWidth };
    for (let el = ref.current?.parentElement; el; el = el.parentElement) {
      if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(el).overflowX)) { const r = el.getBoundingClientRect(); clip = { left: Math.max(clip.left, r.left), right: Math.min(clip.right, r.right) }; }
    }
    const r = m.getBoundingClientRect();
    if (r.left < clip.left) setSide("left");
    else if (r.right > clip.right) setSide("right");
  }, [open]);
  const alignRight = side ? side === "right" : right;
  return (
    <span ref={ref} className={`pj-pop${alignRight ? " right" : ""}`}>
      {button ? button(open, () => setOpen((v) => !v)) : (
        <button type="button" className={className} aria-haspopup="menu" aria-expanded={open} aria-label={ariaLabel} title={title} disabled={disabled} onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}>{label}</button>
      )}
      {open ? <div className="menu" role="menu" onClick={(e) => e.stopPropagation()}>{children(close)}</div> : null}
    </span>
  );
}

/** 대화상자 틀(role=dialog, Esc·바깥 누르기로 닫힘). */
export function Dialog({ title, onClose, children, width }: { title: string; onClose: () => void; children: ReactNode; width?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, true, onClose);
  useFocusTrap(ref);
  // 글을 쓰는 칸부터: 첫 칸이 고르기 칸이면 제목을 치다가 그 값이 바뀌므로.
  useEffect(() => {
    const box = ref.current;
    (box?.querySelector<HTMLElement>("[autofocus], [data-autofocus]") ?? box?.querySelector<HTMLElement>('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=date]), textarea') ?? box?.querySelector<HTMLElement>("input, select, textarea, button"))?.focus();
  }, []);
  return (
    <div className="scrim">
      <div ref={ref} className="dialog" role="dialog" aria-modal="true" aria-label={title} style={width ? { width: `min(${width}px, 92vw)` } : undefined}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function Switch({ on, onChange, label, disabled, sm, title }: { on: boolean; onChange?: (v: boolean) => void; label: string; disabled?: boolean; sm?: boolean; title?: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} title={title} disabled={disabled} className={`pj-switch${sm ? " sm" : ""}`} onClick={() => onChange?.(!on)} />;
}

/** 화면 아래 알림 한 줄(저장 실패·충돌). */
export function Notice() {
  const n = useNotice();
  return n ? (
    <div className="pj-notice" role="status" aria-live="polite">
      {n.text}
      {n.action && <button type="button" className="pj-notice-act" onClick={n.action.run}>{n.action.label}</button>}
    </div>
  ) : null;
}

export const STATUS_PILL: Record<string, string> = { idea: "구상", todo: "할 일", active: "진행", done: "완료" };
