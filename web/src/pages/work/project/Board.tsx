// 보드 보기(§10): 단계 열, 카드 끌어 옮기기 + 인라인 조작, 완료 열 접기/페이징/일괄 보관, 열 하단 빠른 추가.
import { useEffect, useRef, useState } from "react";
import { todayKst } from "../../../lib/dates";
import { afterIdFor, afterIdForStep, sortDoneTasks } from "../../../lib/projects";
import { say, useCall, type Board, type BoardStage } from "../../../lib/q-projects";
import { URGENCY, type TaskCard } from "../../../lib/work";
import { useAssigneeOptions, useQuickAdd } from "./common";
import { InlineAssigneePop, InlineDuePop, InlineUrgencyPop, useMoveWithUndo } from "./inline";
import { Comments, Label, Pop, SubBar } from "./ui";

const DRAG = "text/task-id";

export function BoardView({
  ws, board, hideDone, selectedId, onOpen,
}: {
  ws: string; board: Board; hideDone?: boolean; selectedId?: string; onOpen: (id: string) => void;
}) {
  const call = useCall(ws);
  const moveWithUndo = useMoveWithUndo(ws);
  const [adding, setAdding] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<{ stage: string; before: string | null } | null>(null);
  const [doneCollapsed, setDoneCollapsed] = useState(false);
  const [doneLimit, setDoneLimit] = useState(10);

  const stages = board.stages;
  const visibleStages = hideDone ? stages.filter((s) => !s.countsAsDone) : stages;

  // Alt+화살표로 옮긴 카드는 다른 열에 새로 그려져 초점이 문서 처음으로 빠진다. 옮긴 카드 제목으로 돌려준다.
  const refocus = useRef<string | null>(null);
  useEffect(() => {
    const id = refocus.current;
    if (!id) return;
    const el = document.querySelector<HTMLElement>(`.pj-card[data-task="${id}"] .pj-card-title`);
    if (!el) return;
    refocus.current = null;
    if (document.activeElement !== el) el.focus({ preventScroll: false });
  }, [board]);

  const find = (id: string) => {
    for (const s of stages) { const t = s.tasks.find((x) => x.id === id); if (t) return { t, s }; }
    return null;
  };
  const dropOn = (stage: BoardStage, before: string | null) => {
    if (!dragId) return;
    const order = stage.tasks.map((t) => t.id);
    const after = afterIdFor(order, dragId, before);
    const hit = find(dragId);
    setDragId(null); setOver(null);
    if (!hit) return;
    if (hit.s.id === stage.id) {
      const cur = order.indexOf(dragId);
      const prev = cur > 0 ? order[cur - 1]! : null;
      if (prev === after) return;
    }
    moveWithUndo(hit.t, stage, after, stages);
  };
  const step = (t: TaskCard, s: BoardStage, dir: -1 | 1) => {
    const after = afterIdForStep(s.tasks.map((x) => x.id), t.id, dir);
    if (after !== undefined) moveWithUndo(t, s, after, stages);
  };
  const toStage = (t: TaskCard, target: BoardStage) =>
    moveWithUndo(t, target, target.tasks.length ? target.tasks[target.tasks.length - 1]!.id : null, stages);
  const neighbor = (s: BoardStage, dir: -1 | 1) => visibleStages[visibleStages.findIndex((x) => x.id === s.id) + dir];

  const archiveAllDone = async (tasks: TaskCard[]) => {
    if (!tasks.length) return;
    if (!confirm(`완료 열의 작업 ${tasks.length}건을 모두 보관할까요? (필터에서 '보관한 작업도 보기'로 다시 찾을 수 있어요.)`)) return;
    try {
      for (let i = 0; i < tasks.length; i += 200) {
        const ids = tasks.slice(i, i + 200).map((t) => t.id);
        await call.mutateAsync({ method: "POST", path: "/tasks/bulk", body: { ids, set: { archived: true } } });
      }
      say(`완료 작업 ${tasks.length}건을 보관했어요.`);
    } catch { /* 오류 알림은 useCall이 띄움 */ }
  };

  if (!stages.length) return <div className="empty">단계가 없어요. 설정 › 단계에서 단계를 추가해 주세요.</div>;
  return (
    <div className="pj-board">
      {visibleStages.map((s) => {
        const isDoneCol = s.countsAsDone;
        if (isDoneCol && doneCollapsed) {
          return (
            <section key={s.id} className="pj-col collapsed" aria-label={`${s.name} ${s.tasks.length}건 (접힘)`}
              onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG)) { e.preventDefault(); setOver({ stage: s.id, before: null }); } }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
              onDrop={(e) => { e.preventDefault(); dropOn(s, null); }}>
              <button type="button" className="pj-col-expand" title="완료 열 펼치기" onClick={() => setDoneCollapsed(false)}>
                <span>▸</span>
                <span className="nm">{s.name}</span>
                <span className="n">{s.tasks.length}</span>
              </button>
            </section>
          );
        }

        const ordered = isDoneCol ? sortDoneTasks(s.tasks) : s.tasks;
        const shown = isDoneCol ? ordered.slice(0, doneLimit) : ordered;
        const hiddenDoneCount = isDoneCol ? Math.max(0, ordered.length - shown.length) : 0;

        return (
          <section key={s.id} aria-label={`${s.name} ${s.tasks.length}건`}
            className={`pj-col${over?.stage === s.id && over.before === null ? " drop" : ""}`}
            onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG)) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; if (over?.stage !== s.id || over.before !== null) setOver({ stage: s.id, before: null }); } }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
            onDrop={(e) => { e.preventDefault(); dropOn(s, over?.stage === s.id ? over.before : null); }}>
            <div className="pj-col-head">
              {isDoneCol ? (
                <button type="button" className="pj-col-fold" title="완료 열 접기" aria-label="완료 열 접기" onClick={() => setDoneCollapsed(true)}>▾</button>
              ) : null}
              <span className="pj-dot" style={{ background: s.countsAsDone ? "var(--ink)" : "var(--text-muted)", width: 6, height: 6 }} aria-hidden="true" />
              <span>{s.name}</span>
              <span className="n">{s.tasks.length}{s.count !== s.tasks.length ? `/${s.count}` : ""}</span>
              {s.wipLimit ? <span className={`lim${s.overLimit ? " over" : ""}`} title={s.overLimit ? "동시 한도를 넘었어요(표시만 하고 막지는 않아요)" : "동시 한도"}>{`한도 ${s.wipLimit}`}</span> : null}
              <span className="pj-col-acts">
                {isDoneCol && s.tasks.length > 0 ? (
                  <Pop ariaLabel="완료 열 메뉴" className="add" label="⋯" right>
                    {(close) => (
                      <>
                        <button role="menuitem" onClick={() => { close(); setDoneCollapsed(true); }}>완료 열 접기</button>
                        <button role="menuitem" onClick={() => { close(); void archiveAllDone(ordered); }}>완료 작업 모두 보관 ({ordered.length}건)</button>
                      </>
                    )}
                  </Pop>
                ) : null}
                {!isDoneCol ? (
                  <button className="add" aria-label={`${s.name}에 추가`} onClick={() => setAdding(adding === s.id ? null : s.id)}>+</button>
                ) : null}
              </span>
            </div>

            {shown.map((t) => (
              <article key={t.id}
                className={`pj-card${dragId === t.id ? " dragging" : ""}${over?.stage === s.id && over.before === t.id ? " drop-before" : ""}`}
                aria-current={selectedId === t.id} data-task={t.id} draggable
                onClick={() => onOpen(t.id)}
                onDragStart={(e) => { e.dataTransfer.setData(DRAG, t.id); e.dataTransfer.effectAllowed = "move"; setDragId(t.id); }}
                onDragEnd={() => { setDragId(null); setOver(null); }}
                onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG)) { e.preventDefault(); e.stopPropagation(); if (over?.before !== t.id) setOver({ stage: s.id, before: t.id }); } }}
                onDrop={(e) => { e.preventDefault(); e.stopPropagation(); dropOn(s, t.id); }}
                onKeyDown={(e) => {
                  if (!e.altKey) return;
                  const n = e.key === "ArrowLeft" ? neighbor(s, -1) : e.key === "ArrowRight" ? neighbor(s, 1) : undefined;
                  if (n) { e.preventDefault(); refocus.current = t.id; toStage(t, n); }
                  else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); refocus.current = t.id; step(t, s, e.key === "ArrowUp" ? -1 : 1); }
                }}>
                <span className="pj-card-top">
                  <span>{t.key ?? ""}</span>
                  {t.isMilestone ? <span title="마일스톤">◆</span> : null}
                  <span className="pj-card-top-right">
                    <InlineAssigneePop ws={ws} t={t} mode="avatars" subtleEmpty />
                    <Pop ariaLabel={`${t.title} 옮기기 메뉴`} className="card-more" label="⋯" right>
                      {(close) => (
                        <>
                          <div className="menu-label">단계로 옮기기</div>
                          {stages.map((x) => (
                            <button key={x.id} role="menuitemradio" aria-checked={x.id === s.id} disabled={x.id === s.id} onClick={() => { close(); toStage(t, x); }}>
                              <span className="pj-dot" style={{ background: x.countsAsDone ? "var(--ink)" : "var(--text-muted)" }} />{x.name}
                            </button>
                          ))}
                          <hr />
                          <button role="menuitem" disabled={s.tasks[0]?.id === t.id} onClick={() => { close(); step(t, s, -1); }}>↑ 위로 (Alt+↑)</button>
                          <button role="menuitem" disabled={s.tasks[s.tasks.length - 1]?.id === t.id} onClick={() => { close(); step(t, s, 1); }}>↓ 아래로 (Alt+↓)</button>
                          <button role="menuitem" disabled={s.tasks[0]?.id === t.id} onClick={() => { close(); moveWithUndo(t, s, null, stages); }}>맨 위로</button>
                          <hr />
                          <button role="menuitem" onClick={() => { close(); onOpen(t.id); }}>상세 열기</button>
                        </>
                      )}
                    </Pop>
                  </span>
                </span>
                <button className="pj-card-title" onClick={(e) => { e.stopPropagation(); onOpen(t.id); }} aria-describedby={`kb-${t.id}`}>{t.title}</button>
                <span id={`kb-${t.id}`} className="sr-only">Alt+화살표로 단계와 순서를 옮길 수 있어요.</span>
                {t.blockedBy.length ? <span className="pj-blocked">{`막힘 · ${t.blockedBy.map((b) => b.key ?? b.title).join(", ")}`}</span> : null}
                <span className="pj-card-meta">
                  <InlineUrgencyPop ws={ws} t={t} subtleEmpty />
                  {t.labels.map((l) => <Label key={l.id} l={l} />)}
                  <SubBar {...t.subtasks} />
                  <Comments n={t.commentCount} />
                  <span style={{ marginLeft: "auto" }}><InlineDuePop ws={ws} t={t} subtleEmpty /></span>
                </span>
              </article>
            ))}

            {hiddenDoneCount > 0 ? (
              <button type="button" className="pj-col-more" onClick={() => setDoneLimit((n) => n + 20)}>
                {`이전 완료 ${hiddenDoneCount}건 더 보기`}
              </button>
            ) : null}

            {!s.tasks.length && adding !== s.id ? (
              <div className="hint" style={{ padding: "6px 4px" }}>{s.count ? "필터에 맞는 작업이 없어요." : "여기로 끌어 놓거나 아래에서 추가하세요."}</div>
            ) : null}

            {!isDoneCol ? (
              adding === s.id ? (
                <BoardQuickComposer ws={ws} projectId={board.project.id} stageId={s.id} onDone={() => setAdding(null)} />
              ) : (
                <button type="button" className="pj-col-add-btn" onClick={() => setAdding(s.id)}>+ 작업 추가</button>
              )
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

/** 열 하단 빠른 작업 입력기: 제목 + 우선순위·담당·마감 미니 선택. */
function BoardQuickComposer({ ws, projectId, stageId, onDone }: { ws: string; projectId: string; stageId: string; onDone: () => void }) {
  const [title, setTitle] = useState("");
  const [urgency, setUrgency] = useState<0 | 1 | 2 | 3 | null>(null);
  const [assigneeKey, setAssigneeKey] = useState<string>("");
  const [dueOn, setDueOn] = useState("");
  const { opts } = useAssigneeOptions(ws);
  const qa = useQuickAdd(ws, projectId);
  const today = todayKst();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = title.trim();
    if (!raw) return;
    setTitle("");
    const extra: Record<string, unknown> = { stageId };
    if (urgency !== null) extra.urgency = urgency;
    if (dueOn) extra.dueOn = dueOn;
    if (assigneeKey) {
      const hit = opts.find((o) => o.key === assigneeKey);
      if (hit) extra.assignees = [hit.input];
    }
    if (!(await qa.add(raw, extra))) setTitle((cur) => cur || raw);
  };

  return (
    <form className="pj-quick-box" onSubmit={submit}>
      <input className="pj-quick-input" value={title} onChange={(e) => setTitle(e.target.value)}
        placeholder="작업 제목 · Enter로 추가" aria-label="새 작업 제목" autoFocus
        onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onDone(); } }} />
      <div className="pj-quick-foot">
        <Pop ariaLabel="우선순위" className="pj-inline-chip" label={urgency !== null ? URGENCY[urgency] : "우선"}>
          {(close) => (
            <>
              <button type="button" onClick={() => { close(); setUrgency(null); }}>없음</button>
              {URGENCY.map((u, i) => <button type="button" key={u} onClick={() => { close(); setUrgency(i as 0 | 1 | 2 | 3); }}>{u}</button>)}
            </>
          )}
        </Pop>
        <Pop ariaLabel="담당" className="pj-inline-chip" label={assigneeKey ? opts.find((o) => o.key === assigneeKey)?.label ?? "담당" : "담당"}>
          {(close) => (
            <>
              <button type="button" onClick={() => { close(); setAssigneeKey(""); }}>지정 안 함</button>
              {opts.map((o) => <button type="button" key={o.key} onClick={() => { close(); setAssigneeKey(o.key); }}>{o.label}</button>)}
            </>
          )}
        </Pop>
        <input type="date" className="pj-quick-date" aria-label="마감일" value={dueOn} min={today.slice(0, 4) + "-01-01"} onChange={(e) => setDueOn(e.target.value)} />
        <span style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
          <button type="button" className="btn btn-ghost btn-xs" onClick={onDone}>취소</button>
          <button type="submit" className="btn btn-primary btn-xs" disabled={!title.trim() || qa.pending}>추가</button>
        </span>
      </div>
    </form>
  );
}
