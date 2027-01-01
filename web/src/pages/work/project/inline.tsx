// 보드·목록·묶음 작업에서 함께 쓰는 인라인 속성 팝오버와 완료 되돌리기 도우미.
import { useState } from "react";
import { api } from "../../../lib/api";
import { addDays, todayKst, weekStart } from "../../../lib/dates";
import { assigneeKey } from "../../../lib/projects";
import { clearNotice, errText, say, useCall } from "../../../lib/q-projects";
import { URGENCY, type AssigneeInput, type Stage, type TaskCard } from "../../../lib/work";
import { useAssigneeOptions } from "./common";
import { Avatars, Due, Pop, Urgency, Who } from "./ui";

const toInput = (a: TaskCard["assignees"][number]): AssigneeInput => ({ kind: "user", userId: a.userId });

/** 작업 단계 이동 + 완료 단계로 넘기면 12초간 '되돌리기' 알림을 띄운다. */
export function useMoveWithUndo(ws: string) {
  const call = useCall(ws);
  const move = (t: TaskCard, stage: Stage, afterTaskId: string | null, allStages: Stage[]) => {
    const prevStageId = t.stageId;
    const fromDone = prevStageId ? Boolean(allStages.find((s) => s.id === prevStageId)?.countsAsDone) : false;
    call.mutate(
      { method: "POST", path: `/tasks/${t.id}/move`, body: { version: t.version, stageId: stage.id, afterTaskId } },
      {
        onSuccess: (res) => {
          if (!stage.countsAsDone || fromDone || !prevStageId) return;
          const nextVer = (res as { task?: { version?: number } } | null)?.task?.version;
          say(`${t.key ?? t.title} 완료로 옮겼어요.`, {
            label: "되돌리기",
            run: () => {
              clearNotice();
              const sendUndo = (version: number) =>
                call.mutate({ method: "POST", path: `/tasks/${t.id}/move`, body: { version, stageId: prevStageId, afterTaskId: null } });
              if (typeof nextVer === "number") sendUndo(nextVer);
              else api<{ version: number }>(`/w/${ws}/tasks/${t.id}`).then((cur) => sendUndo(cur.version)).catch((e) => say(errText(e)));
            },
          });
        },
      },
    );
  };
  return move;
}

/** 목록 체크박스 토글 + 완료 시 '되돌리기' 알림. */
export function useToggleDoneWithUndo(ws: string) {
  const call = useCall(ws);
  return (t: TaskCard) => {
    const nextStatus = t.status === "done" ? "open" : "done";
    call.mutate(
      { method: "PATCH", path: `/tasks/${t.id}`, body: { version: t.version, status: nextStatus } },
      {
        onSuccess: (res) => {
          if (nextStatus !== "done") return;
          const nextVer = (res as { version?: number } | null)?.version;
          say(`${t.key ?? t.title} 완료했어요.`, {
            label: "되돌리기",
            run: () => {
              clearNotice();
              const sendUndo = (version: number) =>
                call.mutate({ method: "PATCH", path: `/tasks/${t.id}`, body: { version, status: "open" } });
              if (typeof nextVer === "number") sendUndo(nextVer);
              else api<{ version: number }>(`/w/${ws}/tasks/${t.id}`).then((cur) => sendUndo(cur.version)).catch((e) => say(errText(e)));
            },
          });
        },
      },
    );
  };
}

/** 상태(단계) 인라인 선택 팝오버. */
export function InlineStagePop({ t, stages, onMove }: { t: TaskCard; stages: Stage[]; onMove: (t: TaskCard, s: Stage) => void }) {
  const cur = stages.find((s) => s.id === t.stageId);
  return (
    <Pop
      ariaLabel="단계 바꾸기"
      button={(_open, toggle) => (
        <button type="button" className="pj-inline-chip" onClick={(e) => { e.stopPropagation(); toggle(); }}>
          <span className="pj-dot" style={{ background: cur?.countsAsDone ? "var(--ink)" : "var(--text-muted)", width: 6, height: 6 }} />
          <span>{cur?.name ?? "상태"}</span>
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="menu-label">단계</div>
          {stages.map((s) => (
            <button key={s.id} role="menuitemradio" aria-checked={s.id === t.stageId} disabled={s.id === t.stageId}
              onClick={() => { close(); onMove(t, s); }}>
              <span className="pj-dot" style={{ background: s.countsAsDone ? "var(--ink)" : "var(--text-muted)" }} />{s.name}
            </button>
          ))}
        </>
      )}
    </Pop>
  );
}

/** 우선순위 인라인 선택 팝오버. */
export function InlineUrgencyPop({ ws, t, subtleEmpty }: { ws: string; t: TaskCard; subtleEmpty?: boolean }) {
  const call = useCall(ws);
  const patch = (urgency: 0 | 1 | 2 | 3 | null) =>
    call.mutate({ method: "PATCH", path: `/tasks/${t.id}`, body: { version: t.version, urgency } });
  return (
    <Pop
      ariaLabel="우선순위 바꾸기"
      button={(_open, toggle) => (
        <button type="button" className={`pj-inline-chip${t.urgency === null && subtleEmpty ? " subtle-empty" : ""}`}
          title={t.urgency !== null ? `우선순위 ${URGENCY[t.urgency]}` : "우선순위 지정"}
          onClick={(e) => { e.stopPropagation(); toggle(); }}>
          {t.urgency !== null ? <Urgency u={t.urgency} /> : <span>우선</span>}
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="menu-label">우선순위</div>
          <button role="menuitemradio" aria-checked={t.urgency === null} onClick={() => { close(); patch(null); }}>없음</button>
          {URGENCY.map((label, i) => (
            <button key={label} role="menuitemradio" aria-checked={t.urgency === i} onClick={() => { close(); patch(i as 0 | 1 | 2 | 3); }}>
              <Urgency u={i as 0 | 1 | 2 | 3} /><span>{label}</span>
            </button>
          ))}
        </>
      )}
    </Pop>
  );
}

/** 담당자 인라인 선택 팝오버. */
export function InlineAssigneePop({ ws, t, mode = "avatars", subtleEmpty }: { ws: string; t: TaskCard; mode?: "avatars" | "who"; subtleEmpty?: boolean }) {
  const call = useCall(ws);
  const { opts } = useAssigneeOptions(ws);
  const cur = t.assignees.map(assigneeKey);
  const toggleKey = (k: string) => {
    const next = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
    const assignees = next
      .map((id) => opts.find((o) => o.key === id)?.input ?? (t.assignees.find((a) => assigneeKey(a) === id) ? toInput(t.assignees.find((a) => assigneeKey(a) === id)!) : null))
      .filter((x): x is AssigneeInput => x !== null);
    call.mutate({ method: "PATCH", path: `/tasks/${t.id}`, body: { version: t.version, assignees } });
  };
  return (
    <Pop
      ariaLabel="담당자 바꾸기"
      right
      button={(_open, toggle) => (
        <button type="button" className={`pj-inline-chip${!t.assignees.length && subtleEmpty ? " subtle-empty" : ""}`} title="담당자 지정" onClick={(e) => { e.stopPropagation(); toggle(); }}>
          {t.assignees.length ? (mode === "who" ? <Who list={t.assignees} /> : <Avatars list={t.assignees} />) : <span>+ 담당</span>}
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="menu-label">담당</div>
          {opts.map((o) => {
            const on = cur.includes(o.key);
            return (
              <button key={o.key} role="menuitemcheckbox" aria-checked={on} onClick={() => { close(); toggleKey(o.key); }}>
                {on ? "✓ " : ""}{o.label}
              </button>
            );
          })}
          {cur.length ? <><hr /><button role="menuitem" onClick={() => { close(); call.mutate({ method: "PATCH", path: `/tasks/${t.id}`, body: { version: t.version, assignees: [] } }); }}>담당 비우기</button></> : null}
        </>
      )}
    </Pop>
  );
}

/** 마감일 인라인 선택 팝오버. */
export function InlineDuePop({ ws, t, subtleEmpty }: { ws: string; t: TaskCard; subtleEmpty?: boolean }) {
  const call = useCall(ws);
  const today = todayKst();
  const [dateVal, setDateVal] = useState(t.dueOn ?? "");
  const setDue = (dueOn: string | null) =>
    call.mutate({ method: "PATCH", path: `/tasks/${t.id}`, body: { version: t.version, dueOn } });
  const nextMon = addDays(weekStart(today), 8);
  return (
    <Pop
      ariaLabel="마감일 바꾸기"
      right
      button={(_open, toggle) => (
        <button type="button" className={`pj-inline-chip${!t.dueOn && subtleEmpty ? " subtle-empty" : ""}`}
          title="마감일 지정" onClick={(e) => { e.stopPropagation(); setDateVal(t.dueOn ?? ""); toggle(); }}>
          {t.dueOn ? <Due dueOn={t.dueOn} today={today} done={t.status === "done"} suffix="" /> : <span>마감</span>}
        </button>
      )}
    >
      {(close) => (
        <div className="pj-due-pop">
          <div className="menu-label">마감일</div>
          <input type="date" className="field" value={dateVal}
            onChange={(e) => { const v = e.target.value || null; setDateVal(v ?? ""); close(); setDue(v); }} />
          <button type="button" onClick={() => { close(); setDue(today); }}>오늘 ({today.slice(5).replace("-", ".")})</button>
          <button type="button" onClick={() => { close(); setDue(addDays(today, 1)); }}>내일 ({addDays(today, 1).slice(5).replace("-", ".")})</button>
          <button type="button" onClick={() => { close(); setDue(nextMon); }}>다음 주 월 ({nextMon.slice(5).replace("-", ".")})</button>
          {t.dueOn ? <><hr /><button type="button" onClick={() => { close(); setDue(null); }}>마감일 비우기</button></> : null}
        </div>
      )}
    </Pop>
  );
}
