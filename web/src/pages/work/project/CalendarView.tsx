// 달력 보기(§14): 한 달 주 단위 막대. 막대 끌기 = 기간 옮기기, 빈 날 끌기 = 새 작업. 키보드 대안 있음.
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { addDays, todayKst } from "../../../lib/dates";
import { HOLIDAYS } from "../../../lib/holidays";
import { daysBetween, layoutWeek, monthWeeks, shiftDates } from "../../../lib/projects";
import { errText, useCalendar, useCall, type CalendarBar } from "../../../lib/q-projects";
import { useDatePatch } from "./dates";
import { Dialog, rc, tint } from "./ui";

const WD = ["일", "월", "화", "수", "목", "금", "토"];
const DRAG = "text/cal-bar";

export function CalendarView({ ws, projectId, from, onOpen }: { ws: string; projectId: string; from?: string; onOpen: (id: string) => void }) {
  const navigate = useNavigate();
  const today = todayKst();
  const anchor = from ?? today;
  const weeks = monthWeeks(anchor);
  const start = weeks[0]!, end = addDays(weeks[weeks.length - 1]!, 6);
  const cal = useCalendar(ws, projectId, start, end);
  const patchDates = useDatePatch(ws, projectId);
  const month = anchor.slice(0, 7);
  const [sel, setSel] = useState<{ a: string; b: string } | null>(null);
  const [creating, setCreating] = useState<{ from: string; to: string } | null>(null);
  const [drag, setDrag] = useState<{ id: string; grab: string } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const selecting = useRef(false);

  useEffect(() => {
    const up = () => {
      if (!selecting.current) return;
      selecting.current = false;
      setSel((s) => {
        if (s) setCreating({ from: s.a <= s.b ? s.a : s.b, to: s.a <= s.b ? s.b : s.a });
        return null;
      });
    };
    document.addEventListener("mouseup", up);
    return () => document.removeEventListener("mouseup", up);
  }, []);

  const go = (d: string) => void navigate({ to: "/w/$ws/projects/$id", params: { ws, id: projectId }, search: { view: "calendar", from: d } });
  const monthShift = (n: number) => {
    const y = Number(month.slice(0, 4)), m = Number(month.slice(5, 7)) - 1 + n;
    const d = new Date(Date.UTC(y, m, 1));
    go(d.toISOString().slice(0, 10));
  };
  const bars = cal.data?.bars ?? [];
  const asBar = (b: CalendarBar) => ({ ...b, startOn: b.startOn, dueOn: b.endOn ?? b.dueOn });
  const shift = (b: CalendarBar, edge: "move" | "due", delta: number) => {
    const n = shiftDates(b.startOn, b.dueOn, edge, delta);
    void patchDates(b.taskId, n);
  };
  const inSel = (d: string) => !!sel && d >= (sel.a <= sel.b ? sel.a : sel.b) && d <= (sel.a <= sel.b ? sel.b : sel.a);

  return (
    <>
      <div className="pj-toolbar">
        <b style={{ fontSize: "var(--fs-15)", color: "var(--text-primary)" }}>{month.slice(0, 4)}년 {Number(month.slice(5, 7))}월</b>
        <button className="btn" aria-label="이전 달" onClick={() => monthShift(-1)}>‹</button>
        <button className="btn" onClick={() => go(today)} disabled={month === today.slice(0, 7)}>오늘</button>
        <button className="btn" aria-label="다음 달" onClick={() => monthShift(1)}>›</button>
        <span className="right">
          <span className="hint pj-cal-hint" style={{ fontSize: "var(--fs-11-5)" }}>막대를 끌면 시작일·마감일이 바뀌어요 · 빈 날을 끌면 새 작업 · 막대에서 ←→ 옮기기, Shift+←→ 마감</span>
        </span>
      </div>
      {cal.isError ? <div className="error-text" role="alert">{errText(cal.error, "달력을 불러오지")}</div> : null}
      <div className="pj-cal" role="grid" aria-label={`${Number(month.slice(5, 7))}월 달력`} aria-busy={cal.isPending}>
        <div className="pj-cal-wd" role="row">{WD.map((w, i) => <span key={w} role="columnheader" style={{ color: i === 0 ? "var(--sunday)" : i === 6 ? "var(--saturday)" : undefined }}>{w}</span>)}</div>
        {weeks.map((w) => {
          const placed = layoutWeek(bars.map(asBar), w);
          const lanes = placed.reduce((m, p) => Math.max(m, p.lane + 1), 0);
          return (
            <div key={w} className="pj-cal-week" role="row" style={{ minHeight: Math.max(96, 28 + lanes * 21 + 6) }}>
              {Array.from({ length: 7 }, (_, i) => {
                const d = addDays(w, i);
                const color = i === 0 || HOLIDAYS[d]?.off ? "var(--sunday)" : i === 6 ? "var(--saturday)" : undefined;
                return (
                  <button key={d} role="gridcell" className={`pj-cal-day${d.slice(0, 7) !== month ? " out" : ""}${inSel(d) ? " sel" : ""}${hover === d ? " hover" : ""}`}
                    aria-label={`${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일 · 새 작업`}
                    onMouseDown={(e) => { if (e.button !== 0) return; e.preventDefault(); selecting.current = true; setSel({ a: d, b: d }); }}
                    onMouseEnter={() => { if (selecting.current) setSel((s) => (s ? { ...s, b: d } : s)); }}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setCreating({ from: d, to: d }); } }}
                    onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG)) { e.preventDefault(); setHover(d); } }}
                    onDragLeave={() => setHover((h) => (h === d ? null : h))}
                    onDrop={(e) => {
                      e.preventDefault(); setHover(null);
                      if (!drag) return;
                      const b = bars.find((x) => x.taskId === drag.id);
                      setDrag(null);
                      if (b) shift(b, "move", daysBetween(drag.grab, d));
                    }}>
                    <span className={d === today ? "today" : undefined} style={d === today ? undefined : { color }}>{Number(d.slice(8))}</span>
                  </button>
                );
              })}
              {placed.map((p) => {
                const b = p.bar as CalendarBar & { dueOn: string | null };
                const orig = bars.find((x) => x.taskId === b.taskId)!;
                const dueHere = orig.dueOn && orig.dueOn >= w && orig.dueOn <= addDays(w, 6) && !p.clipRight;
                return (
                  <button key={b.taskId} className={`pj-calbar${orig.done ? " done" : ""}${p.clipLeft ? " clip-l" : ""}${drag?.id === b.taskId ? " dragging" : ""}`} draggable
                    title={`${orig.key ?? ""} ${orig.title}${orig.isMilestone ? " · 마일스톤" : ""}`}
                    style={{
                      left: `calc(${p.col}/7*100% + 3px)`, width: `calc(${p.span}/7*100% - 6px)`, top: 28 + p.lane * 21,
                      background: tint(orig.roleColor, orig.done ? 20 : 13), ["--bar-color" as string]: rc(orig.roleColor),
                    }}
                    onClick={() => onOpen(b.taskId)}
                    onDragStart={(e) => {
                      const r = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
                      const col = Math.min(6, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * 7)));
                      e.dataTransfer.setData(DRAG, b.taskId); e.dataTransfer.effectAllowed = "move";
                      setDrag({ id: b.taskId, grab: addDays(w, col) });
                    }}
                    onDragEnd={() => { setDrag(null); setHover(null); }}
                    onKeyDown={(e) => {
                      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
                      e.preventDefault();
                      shift(orig, e.shiftKey ? "due" : "move", e.key === "ArrowLeft" ? -1 : 1);
                    }}>
                    <span className="t">{orig.isMilestone ? "◆ " : ""}{orig.title}</span>
                    {/* 하루짜리 칩은 놓인 칸이 곧 마감일이라 제목에 자리를 준다. */}
                    {dueHere && p.span > 1 ? <span className="due">{Number(orig.dueOn!.slice(8))}일 마감</span> : null}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
      {cal.data && !bars.length ? <p className="hint" style={{ margin: 0 }}>이 달에 날짜가 있는 작업이 없어요. 빈 날을 눌러 새 작업을 만들어 보세요.</p> : null}
      {creating ? <CreateOnDates ws={ws} projectId={projectId} range={creating} onClose={() => setCreating(null)} /> : null}
    </>
  );
}

function CreateOnDates({ ws, projectId, range, onClose }: { ws: string; projectId: string; range: { from: string; to: string }; onClose: () => void }) {
  const [title, setTitle] = useState("");
  const [err, setErr] = useState("");
  const call = useCall(ws, { quiet: true });
  const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`;
  return (
    <Dialog title={`새 작업 · ${md(range.from)}${range.to !== range.from ? ` – ${md(range.to)}` : ""}`} onClose={onClose}>
      <form style={{ display: "flex", flexDirection: "column", gap: 10 }} onSubmit={async (e) => {
        e.preventDefault();
        if (!title.trim()) return;
        try { await call.mutateAsync({ method: "POST", path: "/tasks", body: { projectId, title: title.trim(), startOn: range.from, dueOn: range.to } }); onClose(); }
        catch (x) { setErr(errText(x, "만들지")); }
      }}>
        <input className="field" aria-label="제목" placeholder="제목" value={title} onChange={(e) => setTitle(e.target.value)} />
        {err ? <span className="error-text" role="alert">{err}</span> : null}
        <span style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>닫기</button>
          <button className="btn btn-primary" disabled={!title.trim() || call.isPending}>만들기</button>
        </span>
      </form>
    </Dialog>
  );
}
