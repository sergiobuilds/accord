// 백로그 보기(§13): 기간 창(이번 주기) + 날짜 없는 작업, 여러 개 골라 일괄 변경.
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { addDays, todayKst, weekStart } from "../../../lib/dates";
import { dur, windowLabel } from "../../../lib/projects";
import { errText, say, useBacklog, useCall, useLabels, useStages } from "../../../lib/q-projects";
import type { TaskCard } from "../../../lib/work";
import { QuickAddInput, useAssigneeOptions } from "./common";
import { ListHead, TaskRow, useToggleDone } from "./ListView";
import { Dot, Label, Pop, Urgency } from "./ui";
import { josa } from "../../../lib/josa";

const DRAG = "text/backlog-id";

export function BacklogView({ ws, projectId, from, onOpen }: { ws: string; projectId: string; from?: string; onOpen: (id: string) => void }) {
  const navigate = useNavigate();
  const today = todayKst();
  const bl = useBacklog(ws, projectId, from);
  const stages = useStages(ws, projectId).data ?? [];
  const labels = useLabels(ws, projectId).data ?? [];
  const { opts } = useAssigneeOptions(ws);
  const call = useCall(ws);
  const toggle = useToggleDone(ws);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [overSched, setOverSched] = useState(false);
  const [overBacklog, setOverBacklog] = useState(false);
  if (bl.isPending) return <div className="pj-loading">불러오는 중…</div>;
  if (bl.isError || !bl.data) return <div className="empty error-text" role="alert">{errText(bl.error, "백로그를 불러오지")}</div>;
  const { window: win, scheduled, backlog } = bl.data;
  const ids = [...sel].filter((id) => backlog.some((t) => t.id === id) || scheduled.some((t) => t.id === id));
  const shift = (days: number) => void navigate({ to: "/w/$ws/projects/$id", params: { ws, id: projectId }, search: { view: "backlog", from: addDays(win.from, days) } });
  const bulk = async (set: Record<string, unknown>, done: string) => {
    if (!ids.length) return;
    try {
      await call.mutateAsync({ method: "POST", path: "/tasks/bulk", body: { ids, set } });
      setSel(new Set());
      say(done);
    } catch { /* 알림은 useCall이 띄움 */ }
  };
  const flip = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toWindow = (list: string[]) => call.mutate({ method: "POST", path: "/tasks/bulk", body: { ids: list, set: { dueOn: win.to } } });
  const unschedule = (list: string[]) => call.mutate({ method: "POST", path: "/tasks/bulk", body: { ids: list, set: { startOn: null, dueOn: null } } });
  const drag = (t: TaskCard) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => { e.dataTransfer.setData(DRAG, sel.has(t.id) ? [...sel].join(",") : t.id); e.dataTransfer.effectAllowed = "move"; },
  });
  const zone = (setOver: (v: boolean) => void, onDrop: (list: string[]) => void) => ({
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes(DRAG)) { e.preventDefault(); setOver(true); } },
    onDragLeave: (e: React.DragEvent) => { if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setOver(false); },
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); const v = e.dataTransfer.getData(DRAG); if (v) onDrop(v.split(",")); },
  });
  const isThis = win.from === weekStart(today);
  return (
    <div className="pj-bl">
      <div className="pj-bl-main">
        <section className={`pj-table${overSched ? " drop" : ""}`} aria-label="이번 주기" {...zone(setOverSched, (l) => toWindow(l.filter((id) => backlog.some((t) => t.id === id))))}>
          <div className="pj-sec-head">
            <h3>{isThis ? "이번 주기" : "주기"} · {windowLabel(win.from, win.to)}</h3>
            <span className="hint">{win.count}건 · 예상 {dur(win.estimateMinutes)} / 쓸 수 있는 시간 {dur(win.availableMinutes)}</span>
            {win.overMinutes > 0 ? <span className="pj-pill warn">{dur(win.overMinutes)} 넘침</span> : null}
            <span style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
              <button className="nav-btn" aria-label="앞 기간" onClick={() => shift(-14)}>‹</button>
              <button className="nav-btn wide" disabled={isThis} onClick={() => void navigate({ to: "/w/$ws/projects/$id", params: { ws, id: projectId }, search: { view: "backlog" } })}>이번 주</button>
              <button className="nav-btn" aria-label="뒤 기간" onClick={() => shift(14)}>›</button>
            </span>
          </div>
          <div role="table" aria-label="이번 주기 작업">
            <ListHead />
            {scheduled.map((t) => (
              <div key={t.id} {...drag(t)}><TaskRow t={t} today={today} onOpen={onOpen} onToggle={toggle} /></div>
            ))}
          </div>
          {!scheduled.length ? <div className="empty">이 기간에 시작·마감이 걸린 작업이 없어요. 백로그에서 끌어 오거나 골라서 옮겨 주세요.</div> : null}
        </section>
        <section className={`pj-table${overBacklog ? " drop" : ""}`} aria-label="백로그" {...zone(setOverBacklog, (l) => unschedule(l.filter((id) => scheduled.some((t) => t.id === id))))}>
          <div className="pj-sec-head"><h3>백로그</h3><span className="hint">{backlog.length}건 · 끌어서 주기 바꾸기 (주기 작업을 여기로 끌면 날짜를 비움)</span></div>
          <div role="listbox" aria-multiselectable="true" aria-label="백로그 작업">
            {backlog.map((t) => (
              <div key={t.id} role="option" aria-selected={sel.has(t.id)} className="pj-blr" {...drag(t)}
                onKeyDown={(e) => { if (e.key === " ") { e.preventDefault(); flip(t.id); } }}>
                <button className="pj-check" role="checkbox" aria-checked={sel.has(t.id)} aria-label={`${t.title} 고르기`} onClick={() => flip(t.id)}>{sel.has(t.id) ? "✓" : ""}</button>
                <span className="key">{t.key}</span>
                <span className="ttl"><Dot color={t.roleColor} size={6} /><button onClick={() => onOpen(t.id)}>{t.title}</button></span>
                <span><Urgency u={t.urgency} /></span>
                <span className="lbls">{t.labels.map((l) => <Label key={l.id} l={l} />)}</span>
                <span className="nodate">날짜 없음</span>
              </div>
            ))}
          </div>
          {!backlog.length ? <div className="empty">날짜 없는 열린 작업이 없어요.</div> : null}
          <div className="pj-addrow"><QuickAddInput ws={ws} projectId={projectId} label="백로그에 빠른 추가" /></div>
        </section>
      </div>
      <aside className="pj-side" aria-label="고른 작업">
        <div className="pj-side-count">{ids.length ? `${ids.length}건 골랐음` : "고른 작업 없음"}</div>
        {!ids.length ? <p className="hint" style={{ margin: 0 }}>백로그 행의 네모를 눌러 골라 주세요(Space). 고른 작업을 한꺼번에 바꿀 수 있어요.</p> : null}
        <div className="acts">
          <button className="btn btn-primary" disabled={!ids.length} onClick={() => void bulk({ dueOn: win.to }, `${ids.length}건을 ${windowLabel(win.from, win.to)}로 옮겼어요(마감 ${win.to}).`)}>이번 주기로 옮기기</button>
          <Pop label="상태 바꾸기" disabled={!ids.length}>
            {(close) => stages.map((s) => <button key={s.id} role="menuitem" onClick={() => { close(); void bulk({ stageId: s.id }, `${s.name}(으)로 옮겼어요.`); }}><span className="pj-dot" style={{ background: s.countsAsDone ? "var(--ink)" : "var(--text-muted)" }} />{s.name}</button>)}
          </Pop>
          <Pop label="담당 정하기" disabled={!ids.length}>
            {(close) => opts.map((o) => <button key={o.key} role="menuitem" onClick={() => { close(); void bulk({ addAssignees: [o.input] }, `담당에 ${o.label}${josa(o.label, "을")} 넣었어요.`); }}>{o.label}</button>)}
          </Pop>
          <Pop label="라벨 붙이기" disabled={!ids.length}>
            {(close) => labels.length ? labels.map((l) => <button key={l.id} role="menuitem" onClick={() => { close(); void bulk({ addLabelIds: [l.id] }, `라벨 ${l.name}${josa(l.name, "을")} 붙였어요.`); }}><span className="pj-dot" style={{ background: "var(--text-muted)" }} />{l.name}</button>) : <div className="menu-label">라벨이 없어요. 프로젝트 위 「설정」에서 먼저 만들어 주세요.</div>}
          </Pop>
        </div>
        <hr />
        <button className="btn btn-ghost" style={{ alignSelf: "flex-start", padding: 0 }} disabled={!ids.length}
          onClick={() => { if (confirm(`${ids.length}건을 보관할까요? 보드·목록에서 숨겨지고, 작업 상세에서 되돌릴 수 있어요.`)) void bulk({ archived: true }, `${ids.length}건을 보관했어요.`); }}>보관하기</button>
      </aside>
    </div>
  );
}
