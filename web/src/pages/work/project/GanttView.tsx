// 간트 보기(§15): 막대(진행 채움), 마일스톤, 막는 관계 선. 막대 끝 끌기 + 키보드 대안.
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { addDays, todayKst } from "../../../lib/dates";
import { HOLIDAYS } from "../../../lib/holidays";
import { dotDate, ganttBar, shiftDates } from "../../../lib/projects";
import { errText, useBoard, useGantt, type Gantt } from "../../../lib/q-projects";
import type { Assignee } from "../../../lib/work";
import { useDatePatch } from "./dates";
import { Avatars, Dot, rc, tint } from "./ui";

type Zoom = "day" | "week" | "month";
const SPAN: Record<Zoom, number> = { day: 28, week: 84, month: 120 };
const ROW = 34;

export function GanttView({ ws, projectId, from, onOpen }: { ws: string; projectId: string; from?: string; onOpen: (id: string) => void }) {
  const navigate = useNavigate();
  const today = todayKst();
  const [zoom, setZoom] = useState<Zoom>("day");
  const days = SPAN[zoom];
  const start = from ?? `${today.slice(0, 7)}-01`;
  const end = addDays(start, days - 1);
  const g = useGantt(ws, projectId, start, end);
  const board = useBoard(ws, projectId);
  const patchDates = useDatePatch(ws, projectId);
  const who = new Map<string, Assignee[]>((board.data?.stages ?? []).flatMap((s) => s.tasks.map((t) => [t.id, t.assignees] as const)));
  const lane = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ id: string; edge: "start" | "due" | "move"; x0: number; delta: number; moved: boolean } | null>(null);
  const go = (d: string) => void navigate({ to: "/w/$ws/projects/$id", params: { ws, id: projectId }, search: { view: "gantt", from: d } });
  const dayList = Array.from({ length: days }, (_, i) => addDays(start, i));
  const rows = g.data?.rows ?? [];
  const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`;
  const colW = () => (lane.current?.getBoundingClientRect().width ?? 1) / days;

  const shown = (r: Gantt["rows"][number]) => (drag && drag.id === r.taskId && drag.delta ? shiftDates(r.startOn, r.dueOn, drag.edge, drag.delta) : r);
  const commit = (r: Gantt["rows"][number], edge: "start" | "due" | "move", delta: number) => {
    if (!delta) return;
    const n = shiftDates(r.startOn, r.dueOn, edge, delta);
    void patchDates(r.taskId, edge === "move" ? n : edge === "start" ? { startOn: n.startOn, ...(r.dueOn ? {} : { dueOn: n.dueOn }) } : { dueOn: n.dueOn, ...(r.startOn ? {} : { startOn: n.startOn }) });
  };
  const pointer = (r: Gantt["rows"][number], edge: "start" | "due" | "move") => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setDrag({ id: r.taskId, edge, x0: e.clientX, delta: 0, moved: false });
    },
  });
  const onMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const dx = e.clientX - drag.x0;
    const delta = Math.round(dx / colW());
    if (delta !== drag.delta || (!drag.moved && Math.abs(dx) > 3)) setDrag({ ...drag, delta, moved: drag.moved || Math.abs(dx) > 3 });
  };
  const onUp = (r: Gantt["rows"][number]) => {
    if (!drag || drag.id !== r.taskId) return;
    const d = drag;
    setDrag(null);
    if (!d.moved) onOpen(r.taskId);
    else commit(r, d.edge, d.delta);
  };
  const key = (r: Gantt["rows"][number]) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter") { e.preventDefault(); onOpen(r.taskId); return; }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    commit(r, e.shiftKey ? "due" : e.altKey ? "start" : "move", e.key === "ArrowLeft" ? -1 : 1);
  };
  const idx = new Map(rows.map((r, i) => [r.taskId, i]));
  const deps = (g.data?.dependencies ?? []).map((dp) => {
    const a = rows.find((r) => r.taskId === dp.fromTaskId), b = rows.find((r) => r.taskId === dp.toTaskId);
    if (!a || !b) return null;
    const pa = ganttBar(a.startOn, a.dueOn, start, days), pb = ganttBar(b.startOn, b.dueOn, start, days);
    if (!pa || !pb) return null;
    const x1 = (pa.left + pa.width) * 10, y1 = idx.get(a.taskId)! * ROW + ROW / 2;
    const x2 = pb.left * 10, y2 = idx.get(b.taskId)! * ROW + ROW / 2;
    const mid = Math.max(x1 + 4, Math.min(x2 - 4, x1 + 6));
    return { id: dp.id, late: dp.late, d: `M${x1} ${y1} H${mid} V${y2} H${x2}` };
  }).filter((x): x is NonNullable<typeof x> => x !== null);

  return (
    <>
      <div className="pj-toolbar">
        <b style={{ fontSize: "var(--fs-15)", color: "var(--text-primary)" }}>{md(start)} – {start.slice(0, 7) === end.slice(0, 7) ? `${Number(end.slice(8))}일` : md(end)}</b>
        <button className="nav-btn" aria-label="앞으로" onClick={() => go(addDays(start, -Math.round(days / 2)))}>‹</button>
        <button className="nav-btn wide" onClick={() => go(`${today.slice(0, 7)}-01`)}>이번 달</button>
        <button className="nav-btn" aria-label="뒤로" onClick={() => go(addDays(start, Math.round(days / 2)))}>›</button>
        <span className="pj-tabs" role="tablist" aria-label="눈금">
          {(["day", "week", "month"] as Zoom[]).map((z) => <button key={z} role="tab" aria-selected={zoom === z} onClick={() => setZoom(z)}>{z === "day" ? "일" : z === "week" ? "주" : "월"}</button>)}
        </span>
        <span className="pj-g-legend"><i aria-hidden="true" />막는 관계 · 앞 일이 늦으면 뒤 일도 밀림</span>
        <span className="right">
          <span className="hint" style={{ fontSize: "var(--fs-11-5)" }}>막대 끝을 끌어 기간 바꾸기 · 막대에서 ←→, Shift(마감)·Alt(시작)</span>
        </span>
      </div>
      {g.isError ? <div className="error-text" role="alert">{errText(g.error, "간트를 불러오지")}</div> : null}
      <div className="pj-gantt" role="grid" aria-label="간트" aria-busy={g.isPending}>
        <div className="pj-g-left">
          <div className="pj-g-lh">작업</div>
          {rows.map((r) => (
            <div key={r.taskId} className="pj-g-row" role="row">
              <span className="key">{r.key}</span><Dot color={r.roleColor} size={6} />
              <button className="t" onClick={() => onOpen(r.taskId)}>{r.title}</button>
              <Avatars list={who.get(r.taskId) ?? []} max={2} />
            </div>
          ))}
        </div>
        <div className="pj-g-right" ref={lane} onPointerMove={onMove}>
          <div className="pj-g-days" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}>
            {dayList.map((d) => {
              const wd = new Date(`${d}T00:00:00Z`).getUTCDay();
              const label = zoom === "day" ? String(Number(d.slice(8))) : zoom === "week" ? (wd === 0 ? dotDate(d) : "") : d.slice(8) === "01" ? `${Number(d.slice(5, 7))}월` : "";
              const color = wd === 0 || HOLIDAYS[d]?.off ? "var(--sunday)" : wd === 6 ? "var(--saturday)" : undefined;
              return <span key={d} className={d === today ? "today" : undefined} style={{ color, overflow: "visible" }}>{label}</span>;
            })}
          </div>
          <div className="pj-g-grid" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}>
            {dayList.map((d) => { const wd = new Date(`${d}T00:00:00Z`).getUTCDay(); return <i key={d} className={`${wd === 0 || wd === 6 ? "we" : ""}${d === today ? " today" : ""}`} />; })}
          </div>
          {rows.map((r) => {
            const s = shown(r);
            const pos = ganttBar(s.startOn, s.dueOn, start, days);
            const pct = Math.round(r.progress * 100);
            return (
              <div key={r.taskId} className="pj-g-lane">
                {pos && r.isMilestone ? (
                  <button className="pj-g-ms" style={{ left: `calc(${(pos.left + 0.5) / days * 100}% - 5px)` }} title="마일스톤" aria-label={`마일스톤 ${r.title} ${s.dueOn ? md(s.dueOn) : ""}`}
                    {...pointer(r, "move")} onPointerUp={() => onUp(r)} onKeyDown={key(r)}>
                    <i />{r.title} {s.dueOn ? dotDate(s.dueOn) : ""}
                  </button>
                ) : pos ? (
                  <button className="pj-g-bar" style={{ left: `${(pos.left / days) * 100}%`, width: `${(pos.width / days) * 100}%`, background: tint(r.roleColor, r.done ? 25 : 18) }}
                    aria-label={`${r.key ?? ""} ${r.title} ${s.startOn ? md(s.startOn) : ""}–${s.dueOn ? md(s.dueOn) : ""} 진행 ${pct}%`}
                    {...pointer(r, "move")} onPointerUp={() => onUp(r)} onKeyDown={key(r)}>
                    <span className="fill" style={{ width: `${pct}%`, background: rc(r.roleColor) }} />
                    <span className="lbl">{pct}%</span>
                    {!pos.clipLeft ? <span className="h s" aria-hidden="true" {...pointer(r, "start")} onPointerUp={(e) => { e.stopPropagation(); onUp(r); }} /> : null}
                    {!pos.clipRight ? <span className="h e" aria-hidden="true" {...pointer(r, "due")} onPointerUp={(e) => { e.stopPropagation(); onUp(r); }} /> : null}
                  </button>
                ) : (
                  <span className="hint" style={{ position: "absolute", top: 9, left: 6 }}>{(s.startOn ?? s.dueOn ?? "") < start ? "← 앞 기간" : "뒤 기간 →"}</span>
                )}
              </div>
            );
          })}
          {deps.length ? (
            <svg className="pj-g-deps" width="100%" height={rows.length * ROW} viewBox={`0 0 ${days * 10} ${rows.length * ROW}`} preserveAspectRatio="none" aria-hidden="true">
              {deps.map((d) => <path key={d.id} d={d.d} vectorEffect="non-scaling-stroke" strokeDasharray={d.late ? "4 3" : undefined} />)}
            </svg>
          ) : null}
        </div>
      </div>
      {g.data ? (
        <p className="hint" style={{ margin: 0 }}>
          {!rows.length ? "이 기간에 날짜가 있는 작업이 없어요. " : ""}
          {g.data.undatedCount ? `날짜 없는 작업 ${g.data.undatedCount}건은 백로그에 있어요. ` : ""}
          막는 관계는 작업 상세 › 관계에서 추가할 수 있어요. 점선은 앞 일 마감이 뒤 일 시작보다 늦은 관계예요.
        </p>
      ) : null}
      {drag && drag.moved ? <span className="sr-only" aria-live="polite">{drag.delta > 0 ? `${drag.delta}일 뒤로` : drag.delta < 0 ? `${-drag.delta}일 앞으로` : "제자리"}</span> : null}
    </>
  );
}
