// 목록 보기(§12): 자연 단계 순서, 완료 그룹 기본 접힘·최근순·페이징, 인라인 상태·우선·담당·마감 조작.
import { useState } from "react";
import { todayKst } from "../../../lib/dates";
import { groupBy, sortDoneTasks } from "../../../lib/projects";
import { type Board } from "../../../lib/q-projects";
import { URGENCY, type Stage, type TaskCard } from "../../../lib/work";
import { QuickAddInput } from "./common";
import { InlineAssigneePop, InlineDuePop, InlineStagePop, InlineUrgencyPop, useMoveWithUndo, useToggleDoneWithUndo } from "./inline";
import { Comments, Dot, Due, Label, SubBar, Urgency, Who } from "./ui";

export type ListGroup = "stage" | "urgency" | "assignee" | "none";
export const GROUP_LABEL: Record<ListGroup, string> = { stage: "상태", urgency: "우선순위", assignee: "담당", none: "없음" };

/** 표 한 줄(목록·백로그·묶음 모아보기). stages와 ws를 넘기면 인라인 상태·우선·담당·마감 편집이 동작한다. */
export function TaskRow({
  ws, t, today, stages, onOpen, onToggle,
}: {
  ws?: string; t: TaskCard; today: string; stages?: Stage[]; onOpen: (id: string) => void; onToggle?: (t: TaskCard) => void;
}) {
  const moveWithUndo = useMoveWithUndo(ws ?? "");
  const done = t.status === "done";
  const inline = Boolean(ws);
  return (
    <div role="row" className={`pj-tr row${done || t.status === "cancelled" ? " closed" : ""}`} onClick={() => onOpen(t.id)}>
      <span role="cell">
        <button className="pj-circle" role="checkbox" aria-checked={done} aria-label={done ? `${t.title} 다시 열기` : `${t.title} 끝내기`} disabled={!onToggle}
          onClick={(e) => { e.stopPropagation(); onToggle?.(t); }}>{done ? "✓" : ""}</button>
      </span>
      <span role="cell" className="key">{t.key}</span>
      <span role="cell" className="ttl">
        <Dot color={t.roleColor} size={6} />
        <button onClick={(e) => { e.stopPropagation(); onOpen(t.id); }}>{t.title}</button>
        {t.blockedBy.length ? <span className="pj-flag" title={`막힘 · ${t.blockedBy.map((b) => b.key ?? b.title).join(", ")}`}>막힘</span> : null}
        {stages && ws ? <span className="pj-row-stage"><InlineStagePop t={t} stages={stages} onMove={(task, s) => moveWithUndo(task, s, null, stages)} /></span> : null}
      </span>
      <span role="cell">{inline && ws ? <InlineUrgencyPop ws={ws} t={t} /> : <Urgency u={t.urgency} />}</span>
      <span role="cell">{inline && ws ? <InlineAssigneePop ws={ws} t={t} mode="who" /> : <Who list={t.assignees} />}</span>
      <span role="cell" className="labels">{t.labels.map((l) => <Label key={l.id} l={l} />)}</span>
      <span role="cell">{inline && ws ? <InlineDuePop ws={ws} t={t} /> : <Due dueOn={t.dueOn} today={today} done={done} suffix="" />}</span>
      <span role="cell"><SubBar {...t.subtasks} /></span>
      <span role="cell" className="num"><Comments n={t.commentCount} /></span>
    </div>
  );
}

export function ListHead({ sort, onSort }: { sort?: "asc" | "desc" | null; onSort?: () => void }) {
  return (
    <div role="row" className="pj-tr head">
      <span role="columnheader"><span className="sr-only">상태</span></span><span role="columnheader">번호</span><span role="columnheader">제목</span><span role="columnheader">우선</span><span role="columnheader">담당</span><span role="columnheader">라벨</span>
      <span role="columnheader" aria-sort={sort === "asc" ? "ascending" : sort === "desc" ? "descending" : "none"}>
        {onSort ? <button onClick={onSort} aria-label="마감으로 정렬">마감 {sort === "asc" ? "↑" : sort === "desc" ? "↓" : ""}</button> : "마감"}
      </span>
      <span role="columnheader">하위</span><span role="columnheader"><span className="sr-only">댓글</span></span>
    </div>
  );
}

export function useToggleDone(ws: string) {
  return useToggleDoneWithUndo(ws);
}

export function ListView({ ws, board, group, hideDone, onOpen }: { ws: string; board: Board; group: ListGroup; hideDone?: boolean; onOpen: (id: string) => void }) {
  const today = todayKst();
  const [sort, setSort] = useState<"asc" | "desc" | null>("asc");
  const stages = board.stages;
  // 완료 그룹은 기본 접힘 상태로 시작한다.
  const [folded, setFolded] = useState<Set<string>>(() => new Set(stages.filter((s) => s.countsAsDone).map((s) => s.id)));
  const [adding, setAdding] = useState<string | null>(null);
  const [doneLimit, setDoneLimit] = useState(10);
  const toggle = useToggleDoneWithUndo(ws);

  const rawAll = stages.flatMap((s) => s.tasks);
  const activeAll = rawAll.filter((t) => t.status !== "cancelled" && !t.archivedAt);
  const cancelled = rawAll.filter((t) => t.status === "cancelled" && !t.archivedAt);
  const archived = rawAll.filter((t) => Boolean(t.archivedAt));

  const sorted = (list: TaskCard[], isDoneGroup?: boolean) => {
    if (isDoneGroup) return sortDoneTasks(list);
    if (!sort) return list;
    const k = (t: TaskCard) => t.dueOn ?? (sort === "asc" ? "9999" : "0000");
    return [...list].sort((a, b) => (sort === "asc" ? k(a).localeCompare(k(b)) : k(b).localeCompare(k(a))) || a.position - b.position);
  };

  const visibleStages = hideDone ? stages.filter((s) => !s.countsAsDone) : stages;
  const groups: { key: string; name: string; stageId?: string; isDone?: boolean; tasks: TaskCard[] }[] =
    group === "stage"
      ? visibleStages.map((s) => ({
          key: s.id,
          name: s.name,
          stageId: s.id,
          isDone: s.countsAsDone,
          tasks: s.tasks.filter((t) => t.status !== "cancelled" && !t.archivedAt),
        }))
      : group === "urgency"
        ? groupBy(hideDone ? activeAll.filter((t) => t.status !== "done") : activeAll, (t) => String(t.urgency ?? "x"), ["3", "2", "1", "0", "x"]).map((g) => ({ key: g.key, name: g.key === "x" ? "우선순위 없음" : URGENCY[Number(g.key)]!, tasks: g.items }))
        : group === "assignee"
          ? groupBy(hideDone ? activeAll.filter((t) => t.status !== "done") : activeAll, (t) => (t.assignees[0]?.name ?? "담당 없음")).map((g) => ({ key: g.key, name: g.key, tasks: g.items }))
          : [{ key: "all", name: "전체", tasks: hideDone ? activeAll.filter((t) => t.status !== "done") : activeAll }];

  if (cancelled.length) groups.push({ key: "__cancelled", name: "취소됨", isDone: true, tasks: cancelled });
  if (archived.length) groups.push({ key: "__archived", name: "보관됨", isDone: true, tasks: archived });

  const fold = (k: string) => setFolded((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  return (
    <div className="pj-table" role="table" aria-label="작업 목록">
      <ListHead sort={sort} onSort={() => setSort(sort === "asc" ? "desc" : sort === "desc" ? null : "asc")} />
      {groups.map((g) => {
        const isFolded = folded.has(g.key);
        const list = sorted(g.tasks, g.isDone);
        const shown = g.isDone ? list.slice(0, doneLimit) : list;
        const hiddenCount = g.isDone ? Math.max(0, list.length - shown.length) : 0;
        return (
          <div key={g.key} role="rowgroup">
            {group !== "none" || g.key.startsWith("__") ? (
              <div className="pj-group">
                <button aria-expanded={!isFolded} onClick={() => fold(g.key)}>{isFolded ? "▸" : "▾"} {g.name}<span className="n">{g.tasks.length}</span></button>
                {g.stageId && !g.isDone ? <button className="add" onClick={() => setAdding(adding === g.key ? null : g.key)} aria-label={`${g.name}에 추가`}>+ 추가</button> : null}
              </div>
            ) : null}
            {adding === g.key && g.stageId ? <div className="pj-addrow"><QuickAddInput ws={ws} projectId={board.project.id} extra={{ stageId: g.stageId }} autoFocus onDone={() => setAdding(null)} /></div> : null}
            {!isFolded ? shown.map((t) => <TaskRow key={t.id} ws={ws} t={t} today={today} stages={stages} onOpen={onOpen} onToggle={toggle} />) : null}
            {!isFolded && hiddenCount > 0 ? (
              <div className="pj-list-more">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDoneLimit((n) => n + 20)}>
                  이전 완료 {hiddenCount}건 더 보기
                </button>
              </div>
            ) : null}
          </div>
        );
      })}
      {!rawAll.length ? <div className="empty">작업이 없어요. 묶음 머리의 + 추가로 넣어 보세요.</div> : null}
    </div>
  );
}
