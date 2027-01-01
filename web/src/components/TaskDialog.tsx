// 우선업무 상세 등록·수정 모달 (알람 제외).
// 3탭: 기본 / 반복 / 타임박스 배치.
import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { ApiError } from "../lib/api";
import { addDays, fmtHm, kstHours, kstIso, todayKst } from "../lib/dates";
import { useFocusTrap } from "../lib/focusTrap";
import { josa } from "../lib/josa";
import { useMembers } from "../lib/q-settings";
import { useCreateEvent, useCreateTask, useDeleteEvent, useDeleteTask, useAddTaskComment, useTaskActivity, useUpdateEvent, useUpdateTask } from "../lib/queries";
import { nextHalfHourSlot } from "../lib/timebox";
import {
  RECURRENCE_LABEL, STATUS_LABEL, type CalEvent, type Goal, type LifeRole, type Recurrence, type Task, type TaskStatus,
} from "../lib/types";
import { extractWikiLinks, normalizeWikiUrl, wikiFindUrl } from "../lib/wiki";
import { RoleSelect } from "./RoleSelect";
import { SharedWriteNotice } from "./SharedWriteNotice";

type Tab = "basic" | "repeat" | "timebox" | "history";

const FIELD_LABEL: Record<string, string> = {
  title: "제목",
  status: "상태",
  stage: "단계",
  urgency: "긴급도",
  startOn: "시작일",
  dueOn: "마감일",
  plannedOn: "예정일",
  delegatedTo: "위임 대상",
  statusReason: "사유",
  followUpOn: "확인 예정일",
  estimate: "예상 시간",
  assignees: "담당자",
  labels: "라벨",
  milestone: "마일스톤",
  archived: "보관",
};

interface Props {
  ws: string;
  date: string;
  roles?: LifeRole[];
  goals?: Goal[];
  wikiUrl?: string;
  task: Task | null;
  linkedEvent?: CalEvent | null;
  defaultLetter?: "A" | "B" | "C";
  defaultNumber?: number;
  onClose: () => void;
}

const STATUS_OPTS: TaskStatus[] = ["open", "in_progress", "blocked", "done", "delegated", "deferred", "cancelled"];
const LETTERS: ("A" | "B" | "C")[] = ["A", "B", "C"];

export function TaskDialog({
  ws,
  date,
  roles,
  goals,
  wikiUrl,
  task,
  linkedEvent,
  defaultLetter = "A",
  defaultNumber = 1,
  onClose,
}: Props) {
  const box = useRef<HTMLFormElement>(null);
  useFocusTrap(box);
  const members = useMembers(ws);
  const createTask = useCreateTask(ws);
  const updateTask = useUpdateTask(ws);
  const deleteTask = useDeleteTask(ws);
  const createEvent = useCreateEvent(ws);
  const updateEvent = useUpdateEvent(ws);
  const deleteEvent = useDeleteEvent(ws);

  const [tab, setTab] = useState<Tab>("basic");
  const [title, setTitle] = useState(task?.title ?? "");
  const [letter, setLetter] = useState<"A" | "B" | "C">(task?.priorityLetter ?? defaultLetter);
  const [priorityNum, setPriorityNum] = useState<number>(task?.priorityNumber ?? defaultNumber);
  const [plannedOn, setPlannedOn] = useState(task?.plannedOn ?? date);
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? "open");
  const [deferDate, setDeferDate] = useState(addDays(task?.plannedOn ?? date, 1));
  const [delegatedTo, setDelegatedTo] = useState(task?.delegatedTo ?? "");
  const [statusReason, setStatusReason] = useState(task?.statusReason ?? "");
  const [followUpOn, setFollowUpOn] = useState(task?.followUpOn ?? "");
  const [commentText, setCommentText] = useState("");
  const [roleId, setRoleId] = useState(task?.roleId ?? "");
  const [goalId, setGoalId] = useState(task?.goalId ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const activity = useTaskActivity(ws, task?.id ?? null);
  const addComment = useAddTaskComment(ws, task?.id ?? "");

  const [recurrence, setRecurrence] = useState<"" | Recurrence>(task?.recurrence ?? "");
  const [hasUntil, setHasUntil] = useState(Boolean(task?.recurrenceUntil));
  const [recurrenceUntil, setRecurrenceUntil] = useState(task?.recurrenceUntil ?? "");

  const isToday = date === todayKst();
  const [defS, defF] = linkedEvent
    ? [Math.max(0, Math.min(23.75, kstHours(linkedEvent.startsAt, date))), Math.max(0.25, Math.min(24, kstHours(linkedEvent.endsAt, date)))]
    : isToday ? nextHalfHourSlot(kstHours(new Date().toISOString(), date)) : [9, 10];
  const [placeOnTimebox, setPlaceOnTimebox] = useState(Boolean(linkedEvent));
  const [allDay, setAllDay] = useState(Boolean(linkedEvent?.allDay));
  const [from, setFrom] = useState(fmtHm(defS));
  const [to, setTo] = useState(fmtHm(defF));
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const datalistId = `tdlg-delegates-${task?.id ?? "new"}`;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) { setTab("basic"); setErr("무엇을 할지 적어 주세요."); return; }
    const num = Math.max(1, Math.min(99, Number(priorityNum) || 1));
    if (placeOnTimebox && !allDay && to <= from) {
      setTab("timebox");
      setErr("끝 시각이 시작 시각보다 늦어야 해요.");
      return;
    }
    if (recurrence && hasUntil && !recurrenceUntil) {
      setTab("repeat");
      setErr("반복 종료일을 골라 주세요.");
      return;
    }

    const nextPlannedOn = status === "deferred" && deferDate ? deferDate : plannedOn || null;
    const rec = recurrence || null;
    const recUntil = rec && hasUntil ? (recurrenceUntil || null) : null;

    setErr(null);
    setSaving(true);
    try {
      const taskBody = {
        title: trimmed,
        description: description.trim(),
        status,
        priorityLetter: letter,
        priorityNumber: num,
        plannedOn: nextPlannedOn,
        roleId: roleId || null,
        goalId: goalId || null,
        delegatedTo: status === "delegated" ? delegatedTo.trim() : (task?.delegatedTo ?? ""),
        statusReason: statusReason.trim(),
        followUpOn: followUpOn || null,
        recurrence: rec,
        recurrenceUntil: recUntil,
      };
      const savedTask = task
        ? await updateTask.mutateAsync({ id: task.id, version: task.version, ...taskBody })
        : await createTask.mutateAsync(taskBody);

      if (placeOnTimebox) {
        const targetDay = nextPlannedOn ?? date;
        const startsAt = allDay ? kstIso(targetDay, "00:00") : kstIso(targetDay, from);
        const endsAt = allDay ? new Date(Date.parse(kstIso(targetDay, "00:00")) + 86_400_000).toISOString() : kstIso(targetDay, to);
        const eventBody = {
          title: trimmed,
          startsAt,
          endsAt,
          roleId: roleId || null,
          allDay,
        };
        if (linkedEvent) {
          await updateEvent.mutateAsync({ id: linkedEvent.id, version: linkedEvent.version, ...eventBody });
        } else {
          await createEvent.mutateAsync({ ...eventBody, kind: "block", taskId: savedTask.id });
        }
      }
      onClose();
    } catch (x) {
      setErr(x instanceof ApiError && x.status === 409 ? "다른 곳에서 먼저 고쳤어요. 닫았다가 다시 열어 주세요." : "저장하지 못했어요.");
    } finally {
      setSaving(false);
    }
  };

  const removeLinked = async () => {
    if (!linkedEvent) return;
    if (!confirm("연결된 타임박스 일정을 뺄까요? 우선업무는 남아요.")) return;
    try {
      await deleteEvent.mutateAsync(linkedEvent.id);
      setPlaceOnTimebox(false);
      onClose();
    } catch {
      setErr("일정을 빼지 못했어요.");
    }
  };

  const removeTask = async () => {
    if (!task) return;
    if (!confirm(`"${task.title}"${josa(task.title, "을")} 지울까요? 되돌릴 수 없어요.`)) return;
    try {
      await deleteTask.mutateAsync(task.id);
      onClose();
    } catch {
      setErr("지우지 못했어요.");
    }
  };

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        ref={box}
        className="dialog tdlg"
        role="dialog"
        aria-modal="true"
        aria-label={task ? "우선업무 상세 고치기" : "우선업무 상세 추가"}
        onSubmit={(e) => void save(e)}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
      >
        <div className="tdlg-head">
          <h2>{task ? "우선업무 상세" : "우선업무 추가"}</h2>
          <div className="seg tdlg-tabs" role="tablist" aria-label="우선업무 옵션">
            <button type="button" role="tab" aria-selected={tab === "basic"} aria-pressed={tab === "basic"} onClick={() => setTab("basic")}>기본</button>
            <button type="button" role="tab" aria-selected={tab === "repeat"} aria-pressed={tab === "repeat"} onClick={() => setTab("repeat")}>
              반복{recurrence ? " ·" : ""}
            </button>
            <button type="button" role="tab" aria-selected={tab === "timebox"} aria-pressed={tab === "timebox"} onClick={() => setTab("timebox")}>
              타임박스 배치{placeOnTimebox ? " ·" : ""}
            </button>
            {task ? (
              <button type="button" role="tab" aria-selected={tab === "history"} aria-pressed={tab === "history"} onClick={() => setTab("history")}>
                이력{activity.data?.length ? ` ${activity.data.length}` : ""}
              </button>
            ) : null}
          </div>
        </div>
        <SharedWriteNotice ws={ws} content="우선업무를" />

        {tab === "basic" ? (
          <div className="tdlg-pane" role="tabpanel" aria-label="기본">
            <input
              className="field"
              autoFocus
              required
              maxLength={200}
              placeholder="무엇을 할까요?"
              aria-label="내용"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <div className="tdlg-row">
              <span className="tdlg-label">순위</span>
              <span className="seg" role="group" aria-label="우선순위 등급">
                {LETTERS.map((L) => (
                  <button key={L} type="button" aria-pressed={letter === L} onClick={() => setLetter(L)}>{L}</button>
                ))}
              </span>
              <input
                className="field tnum"
                type="number"
                min={1}
                max={99}
                style={{ width: 58 }}
                aria-label="우선순위 번호"
                value={priorityNum}
                onChange={(e) => setPriorityNum(Number(e.target.value))}
              />
              <span className="tdlg-label" style={{ marginLeft: "auto" }}>날짜</span>
              <input className="field" type="date" aria-label="날짜" value={plannedOn} onChange={(e) => setPlannedOn(e.target.value)} />
            </div>
            <div className="tdlg-row">
              <span className="tdlg-label">상태</span>
              <select className="field" aria-label="진행상태" value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
                {STATUS_OPTS.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
              {status === "deferred" ? (
                <>
                  <span className="tdlg-label">연기일</span>
                  <input className="field" type="date" aria-label="연기할 날짜" value={deferDate} onChange={(e) => setDeferDate(e.target.value)} />
                </>
              ) : null}
              {status === "delegated" || status === "blocked" ? (
                <>
                  <span className="tdlg-label">{status === "delegated" ? "확인일" : "다시 보기"}</span>
                  <input className="field" type="date" aria-label={status === "delegated" ? "확인 예정일" : "다시 볼 날짜"} value={followUpOn} onChange={(e) => setFollowUpOn(e.target.value)} />
                </>
              ) : null}
            </div>
            {status === "delegated" || status === "blocked" || status === "deferred" || status === "cancelled" || status === "in_progress" ? (
              <div className="tdlg-ctx">
                {status === "delegated" ? (
                  <div className="tdlg-row">
                    <span className="tdlg-label">대상</span>
                    <input
                      className="field"
                      style={{ flex: 1 }}
                      list={datalistId}
                      maxLength={120}
                      placeholder="위임 대상 (이름 또는 이메일)"
                      aria-label="위임 대상"
                      value={delegatedTo}
                      onChange={(e) => setDelegatedTo(e.target.value)}
                    />
                    <datalist id={datalistId}>
                      {(members.data ?? []).map((m) => <option key={m.userId} value={m.displayName || m.email} />)}
                    </datalist>
                    {(() => {
                      const q = delegatedTo.trim();
                      if (!q) return null;
                      const extHref = normalizeWikiUrl(wikiUrl) ? wikiFindUrl(wikiUrl, q) : null;
                      return extHref ? (
                        <a className="btn btn-ghost tdlg-wiki-btn" href={extHref} target="_blank" rel="noopener noreferrer">위키 열기 ↗</a>
                      ) : (
                        <Link className="btn btn-ghost tdlg-wiki-btn" to="/w/$ws/wiki" params={{ ws }} search={{ find: q }} onClick={onClose}>위키 열기</Link>
                      );
                    })()}
                  </div>
                ) : null}
                <div className="tdlg-row">
                  <span className="tdlg-label">
                    {status === "blocked" ? "멈춘 이유" : status === "deferred" ? "연기 사유" : status === "cancelled" ? "취소 사유" : status === "delegated" ? "위임 내용" : "진행 메모"}
                  </span>
                  <input
                    className="field"
                    style={{ flex: 1 }}
                    maxLength={300}
                    placeholder={
                      status === "blocked"
                        ? "예: 상대방 자료 회신 대기"
                        : status === "deferred"
                          ? "예: 우선순위 조정"
                          : status === "cancelled"
                            ? "예: 중복으로 제외"
                            : status === "delegated"
                              ? "예: 초안 검토 후 회신 요청"
                              : "현재 진행 상황이나 이슈 (선택)"
                    }
                    aria-label="상태 사유"
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                  />
                </div>
              </div>
            ) : null}
            <div className="tdlg-row">
              <span className="tdlg-label">역할</span>
              <RoleSelect ws={ws} roles={roles} value={roleId} onChange={setRoleId} style={{ flex: 1 }} />
              <span className="tdlg-label">목표</span>
              <select className="field" style={{ flex: 1 }} aria-label="연결 목표" value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                <option value="">목표 없음</option>
                {(goals ?? []).filter((g) => g.status === "active" || g.id === goalId).map((g) => (
                  <option key={g.id} value={g.id}>{g.title}</option>
                ))}
              </select>
            </div>
            <textarea
              className="field"
              rows={2}
              placeholder="메모 (선택 · [[김대리]] 처럼 적으면 위키 링크)"
              aria-label="메모"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            {(() => {
              const links = extractWikiLinks(`${description}\n${statusReason}`);
              if (!links.length) return null;
              return (
                <div className="tdlg-row">
                  <span className="tdlg-label">위키</span>
                  <div className="tdlg-pills">
                    {links.map((name) => {
                      const extHref = normalizeWikiUrl(wikiUrl) ? wikiFindUrl(wikiUrl, name) : null;
                      return extHref ? (
                        <a key={name} className="prio-badge prio-wiki-badge" href={extHref} target="_blank" rel="noopener noreferrer">{`${name} ↗`}</a>
                      ) : (
                        <Link key={name} className="prio-badge prio-wiki-badge" to="/w/$ws/wiki" params={{ ws }} search={{ find: name }} onClick={onClose}>{name}</Link>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        ) : null}

        {tab === "repeat" ? (
          <div className="tdlg-pane" role="tabpanel" aria-label="반복">
            <div className="tdlg-row">
              <span className="tdlg-label">반복</span>
              <div className="tdlg-pills" role="group" aria-label="반복 주기">
                <button type="button" className="toggle-pill" aria-pressed={recurrence === ""} onClick={() => { setRecurrence(""); setHasUntil(false); setRecurrenceUntil(""); }}>없음</button>
                {(Object.keys(RECURRENCE_LABEL) as Recurrence[]).map((k) => (
                  <button key={k} type="button" className="toggle-pill" aria-pressed={recurrence === k} onClick={() => setRecurrence(k)}>{RECURRENCE_LABEL[k]}</button>
                ))}
              </div>
            </div>
            {recurrence ? (
              <>
                <div className="tdlg-row">
                  <span className="tdlg-label">종료</span>
                  <span className="seg" role="group" aria-label="반복 종료 여부">
                    <button type="button" aria-pressed={!hasUntil} onClick={() => { setHasUntil(false); setRecurrenceUntil(""); }}>종료일 없음</button>
                    <button type="button" aria-pressed={hasUntil} onClick={() => setHasUntil(true)}>종료일 지정</button>
                  </span>
                  {hasUntil ? (
                    <input className="field" type="date" aria-label="반복 종료일" value={recurrenceUntil} onChange={(e) => setRecurrenceUntil(e.target.value)} />
                  ) : null}
                </div>
                <p className="hint" style={{ margin: 0 }}>완료하면 다음 회차 우선업무가 자동으로 만들어져요.</p>
              </>
            ) : (
              <p className="hint" style={{ margin: 0 }}>반복 주기를 고르면 완료할 때마다 다음 회차가 자동 생성됩니다.</p>
            )}
          </div>
        ) : null}

        {tab === "timebox" ? (
          <div className="tdlg-pane" role="tabpanel" aria-label="타임박스 배치">
            <label className="tdlg-check">
              <input type="checkbox" checked={placeOnTimebox} onChange={(e) => setPlaceOnTimebox(e.target.checked)} />
              <span>이 업무를 타임박스 일정에도 배치</span>
            </label>
            {placeOnTimebox ? (
              <div className="tdlg-row">
                <label className="hint" style={{ display: "inline-flex", alignItems: "center", gap: 4, whiteSpace: "nowrap" }}>
                  <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
                  종일
                </label>
                {!allDay ? (
                  <>
                    <input className="field" type="time" step={300} aria-label="시작" value={from} onChange={(e) => setFrom(e.target.value)} />
                    <span className="hint">–</span>
                    <input className="field" type="time" step={300} aria-label="끝" value={to} onChange={(e) => setTo(e.target.value)} />
                  </>
                ) : null}
                {linkedEvent ? (
                  <button type="button" className="btn btn-ghost btn-danger" style={{ marginLeft: "auto" }} onClick={() => void removeLinked()}>연결 일정 빼기</button>
                ) : null}
              </div>
            ) : (
              <p className="hint" style={{ margin: 0 }}>체크하면 저장할 때 우선업무와 연결된 일정 블록을 타임박스에 함께 만듭니다.</p>
            )}
          </div>
        ) : null}

        {tab === "history" && task ? (
          <div className="tdlg-pane" role="tabpanel" aria-label="이력">
            <div className="tdlg-row">
              <input
                className="field"
                style={{ flex: 1 }}
                placeholder="경과 메모 남기기 (예: 김대리에게 1차 자료 전달 완료)"
                aria-label="경과 메모"
                value={commentText}
                maxLength={8000}
                onChange={(e) => setCommentText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const text = commentText.trim();
                    if (!text || addComment.isPending) return;
                    addComment.mutate(text, { onSuccess: () => setCommentText("") });
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-primary"
                disabled={!commentText.trim() || addComment.isPending}
                onClick={() => {
                  const text = commentText.trim();
                  if (!text) return;
                  addComment.mutate(text, { onSuccess: () => setCommentText("") });
                }}
              >
                남기기
              </button>
            </div>
            {activity.isPending ? <p className="hint" style={{ margin: 0 }}>이력을 불러오는 중…</p> : null}
            {activity.isError ? <p className="error-text" style={{ margin: 0 }}>이력을 불러오지 못했어요.</p> : null}
            {!activity.isPending && !activity.data?.length ? <p className="hint" style={{ margin: 0 }}>아직 기록된 변경·메모가 없어요.</p> : null}
            {activity.data?.length ? (
              <ul className="tdlg-history-list">
                {activity.data.map((item) => {
                  const when = new Date(item.createdAt).toLocaleString("ko-KR", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
                  if (item.kind === "comment") {
                    return (
                      <li key={item.id} className="tdlg-history-item">
                        <div className="tdlg-history-meta">
                          <span>{item.actor.name || "메모"}</span>
                          <span className="tnum">{when}</span>
                        </div>
                        <div className="tdlg-history-body">{item.body}</div>
                      </li>
                    );
                  }
                  const ch = item.change;
                  const f = ch?.field ?? "";
                  const label = FIELD_LABEL[f] ?? f;
                  const fmtVal = (v: string | null | undefined) => {
                    if (!v) return "없음";
                    if (f === "status") return STATUS_LABEL[v as TaskStatus] ?? v;
                    return v;
                  };
                  const extDelegateHref = f === "delegatedTo" && ch?.to && normalizeWikiUrl(wikiUrl) ? wikiFindUrl(wikiUrl, ch.to) : null;
                  const internalDelegate = f === "delegatedTo" && ch?.to && !extDelegateHref ? ch.to : null;
                  return (
                    <li key={item.id} className="tdlg-history-item">
                      <div className="tdlg-history-meta">
                        <span>{`${label} 변경`}</span>
                        <span className="tnum">{when}</span>
                      </div>
                      <div className="tdlg-history-body">
                        {fmtVal(ch?.from)} →{" "}
                        {extDelegateHref ? (
                          <a className="prio-badge prio-wiki-badge" href={extDelegateHref} target="_blank" rel="noopener noreferrer">{`${ch?.to} ↗`}</a>
                        ) : internalDelegate ? (
                          <Link className="prio-badge prio-wiki-badge" to="/w/$ws/wiki" params={{ ws }} search={{ find: internalDelegate }} onClick={onClose}>{internalDelegate}</Link>
                        ) : (
                          <strong>{fmtVal(ch?.to)}</strong>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        ) : null}

        <div className="tdlg-foot">
          {err ? <span className="error-text" role="alert" style={{ flexBasis: "100%" }}>{err}</span> : null}
          {task ? (
            <button type="button" className="btn btn-ghost btn-danger" onClick={() => void removeTask()}>지우기</button>
          ) : null}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn btn-ghost" onClick={onClose}>닫기</button>
          <button type="submit" className="btn btn-primary" disabled={!title.trim() || saving}>{saving ? "저장 중…" : "저장"}</button>
        </div>
      </form>
    </div>
  );
}
