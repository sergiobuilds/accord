import { EventDialog } from "../components/EventDialog";
import { ManualActivityDialog } from "../components/ManualActivityDialog";
import { MiniCalendar } from "../components/MiniCalendar";
import { TaskDialog } from "../components/TaskDialog";
import { Button } from "@astryxdesign/core/Button";
import { allDayOn, timedEvents } from "../lib/allday";
import { chips, human, slots, totals } from "../lib/activity";
import { capLanes, lanes } from "../lib/lanes";
import { errText } from "../lib/q-projects";
import { useMembers, useSettings } from "../lib/q-settings";
import { moveRange, nextHalfHourSlot, rangeFromDrag, resizeEndRange, snapQuarter } from "../lib/timebox";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { type AttributedActivity } from "../lib/q-time";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../components/Icon";
import { addDays, dayParts, fmtDuration, fmtHm, kstDayRange, kstHours, kstIso, todayKst } from "../lib/dates";
import {
  useActivity, useCapture, useCarryTasks, useCreateEvent, useCreateRecord, useCreateTask, useDayEvents, useDayTasks,
  useDeleteTask, useGoals, useInbox, useRecords, useRoles, useUpdateEvent, useUpdateInbox, useUpdateRecord, useUpdateTask,
} from "../lib/queries";
import { roleColor, roleMap } from "../lib/roles";
import { RECURRENCE_LABEL, STATUS_LABEL, STATUS_MARK, type CalEvent, type LifeRole, type Task, type TaskStatus } from "../lib/types";
import { normalizeWikiUrl, wikiFindUrl } from "../lib/wiki";
import { josa } from "../lib/josa";
import { useFlipMenu } from "../lib/useFlip";

const HOUR_H = 36;
const DRAG_TASK_MIME = "application/x-accord-day-task";
const DRAG_REORDER_MIME = "application/x-accord-prio-reorder";

type EventModalState =
  | null
  | { event: CalEvent }
  | { event: null; from?: string; to?: string; title?: string; roleId?: string; taskId?: string | null };

type ActModalState =
  | null
  | { activity: AttributedActivity }
  | { activity: null; from?: string; to?: string };

/** DAY 장: 왼쪽 오늘의 우선업무·미결 확인·팀 작업·오늘의 기록, 오른쪽 타임박스(계획 | 시간축 | 실제). */
export function DayPage() {
  const { ws, date } = useParams({ from: "/w/$ws/day/$date" });
  const navigate = useNavigate();
  const p = dayParts(date);
  const go = (d: string) => void navigate({ to: "/w/$ws/day/$date", params: { ws, date: d } });
  const today = todayKst();
  const settings = useSettings();
  const weekStartsOn = (settings.data?.weekStartsOn ?? 0) as 0 | 1;
  const wikiUrl = settings.data?.wikiUrl;
  const roles = useRoles(ws);
  const dayEvents = useDayEvents(ws, date);
  const [calOpen, setCalOpen] = useState(false);
  const [scheduleReq, setScheduleReq] = useState<{ title: string; roleId: string; taskId: string } | null>(null);

  const scheduledByTask = useMemo(() => {
    const map = new Map<string, CalEvent>();
    for (const e of dayEvents.data ?? []) {
      if (!e.taskId) continue;
      const cur = map.get(e.taskId);
      if (!cur || (cur.allDay && !e.allDay)) map.set(e.taskId, e);
    }
    return map;
  }, [dayEvents.data]);

  return (
    <>
      <header className="day-head">
        <h1 className="sr-only">{`Day · ${p.long}`}</h1>
        <div className="day-date-trigger-wrap">
          <button
            type="button"
            className="day-date-trigger"
            aria-expanded={calOpen}
            aria-label={`${p.long} · 날짜 고르기`}
            title="눌러서 달력으로 날짜 이동"
            onClick={() => setCalOpen((v) => !v)}
          >
            <span className="day-num tnum">{p.day}</span>
            <span className="day-meta">
              <span style={{ color: p.weekdayIndex === 0 ? "var(--sunday)" : p.weekdayIndex === 6 ? "var(--saturday)" : undefined }}>{p.weekday}</span>
              <span className="page-sub">{p.month} ▾</span>
            </span>
          </button>
          {calOpen ? (
            <MiniCalendar
              date={date}
              weekStartsOn={weekStartsOn}
              onPick={go}
              onClose={() => setCalOpen(false)}
            />
          ) : null}
        </div>
        <div className="day-nav">
          <button className="nav-btn" aria-label="전날" onClick={() => go(addDays(date, -1))}>‹</button>
          <button className="nav-btn wide" onClick={() => go(today)} disabled={date === today}>오늘</button>
          <button className="nav-btn" aria-label="다음 날" onClick={() => go(addDays(date, 1))}>›</button>
        </div>
      </header>
      <div className="day-grid">
        <div className="day-left">
          <Priorities
            ws={ws}
            date={date}
            roles={roles.data}
            wikiUrl={wikiUrl}
            scheduledByTask={scheduledByTask}
            onSchedule={(t) => setScheduleReq({ title: t.title, roleId: t.roleId ?? "", taskId: t.id })}
          />
          <DayFollowUpsCard ws={ws} date={date} />
        </div>
        <Timebox
          ws={ws}
          date={date}
          roles={roles.data}
          isToday={date === today}
          scheduleReq={scheduleReq}
          onScheduleHandled={() => setScheduleReq(null)}
        />
      </div>
      <div className="day-below day-below-single">
        <DayNotesCard ws={ws} date={date} />
      </div>
    </>
  );
}

/* ================= 오늘 확인할 미결 (다음 확인 날짜 <= date) ================= */

function DayFollowUpsCard({ ws, date }: { ws: string; date: string }) {
  const inbox = useInbox(ws);
  const openRecords = useRecords(ws, { open: true });
  const updateInbox = useUpdateInbox(ws);
  const updateRecord = useUpdateRecord(ws);
  const createTask = useCreateTask(ws);

  const dueInbox = useMemo(
    () => (inbox.data ?? []).filter((i) => i.state !== "resolved" && i.state !== "discarded" && i.nextCheckOn && i.nextCheckOn <= date),
    [inbox.data, date],
  );
  const dueRecords = useMemo(
    () => (openRecords.data ?? []).filter((r) => !r.resolvedAt && r.nextCheckOn && r.nextCheckOn <= date),
    [openRecords.data, date],
  );
  if (!dueInbox.length && !dueRecords.length) return null;

  return (
    <section className="card day-followups" aria-labelledby="followups-h">
      <div className="card-head">
        <h2 id="followups-h" className="card-title">오늘 확인할 미결</h2>
        <span className="hint tnum">{dueInbox.length + dueRecords.length}건</span>
      </div>
      <ul className="day-notes-list">
        {dueInbox.slice(0, 5).map((item) => (
          <li key={`in-${item.id}`} className="followup-row">
            <Link className="followup-link" to="/w/$ws/records/inbox" params={{ ws }}>
              <span className="pill pill-danger">미결</span>
              <span className="day-notes-title">{item.body.split("\n")[0]}</span>
            </Link>
            <button
              type="button"
              className="team-add"
              onClick={() => void createTask.mutateAsync({ title: item.body.split("\n")[0]!.slice(0, 180), plannedOn: date, priorityLetter: "A", priorityNumber: 1 })}
            >
              우선업무
            </button>
            <button
              type="button"
              className="team-add"
              onClick={() => updateInbox.mutate({ id: item.id, version: item.version, state: "resolved" })}
            >
              해결
            </button>
          </li>
        ))}
        {dueRecords.slice(0, 5).map((r) => (
          <li key={`rec-${r.id}`} className="followup-row">
            <Link className="followup-link" to="/w/$ws/records" params={{ ws }} search={{ date: r.recordedOn, id: r.id }}>
              <span className="pill">확인</span>
              <span className="day-notes-title">{r.title}</span>
            </Link>
            <button
              type="button"
              className="team-add"
              onClick={() => void createTask.mutateAsync({ title: r.title, plannedOn: date, priorityLetter: "A", priorityNumber: 1 })}
            >
              우선업무
            </button>
            <button
              type="button"
              className="team-add"
              onClick={() => updateRecord.mutate({ id: r.id, version: r.version, resolved: true })}
            >
              해결
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ================= 오늘의 기록 (빠른 메모) ================= */

function DayNotesCard({ ws, date }: { ws: string; date: string }) {
  const q = useRecords(ws, { on: date });
  const create = useCreateRecord(ws);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const list = q.data ?? [];
  const submit = async () => {
    const raw = text.trim();
    if (!raw || create.isPending) return;
    const lines = raw.split(/\r?\n/);
    const firstIdx = lines.findIndex((l) => l.trim().length > 0);
    const title = (firstIdx >= 0 ? lines[firstIdx]!.trim() : raw).slice(0, 180);
    const body = firstIdx >= 0 ? lines.slice(firstIdx + 1).join("\n").trim() : "";
    setErr(null);
    setText("");
    try {
      await create.mutateAsync({ title, body, recordedOn: date, groupId: null });
    } catch {
      setText((cur) => cur || raw);
      setErr("기록을 남기지 못했어요.");
    }
  };
  return (
    <section className="card day-notes" aria-labelledby="day-notes-h">
      <div className="card-head">
        <h2 id="day-notes-h" className="card-title">{date === todayKst() ? "오늘의 기록" : "이날의 기록"}</h2>
        <Link className="team-more" to="/w/$ws/records" params={{ ws }} search={{ date }}>기록 ›</Link>
      </div>
      {list.length ? (
        <ul className="day-notes-list">
          {list.slice(0, 8).map((r) => (
            <li key={r.id}>
              <Link className="day-notes-row" to="/w/$ws/records" params={{ ws }} search={{ date, id: r.id }}>
                <span className="day-notes-dot" aria-hidden="true">✎</span>
                <span className="day-notes-body">
                  <span className="day-notes-title">{r.title}</span>
                  {r.body ? <span className="day-notes-preview hint">{r.body.split(/\r?\n/)[0]}</span> : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <form
        className="day-notes-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <textarea
          className="field day-notes-textarea"
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              void submit();
            }
          }}
          placeholder="오늘 일어난 일, 아이디어, 회의 메모를 자유롭게 적어 두세요… (Ctrl+Enter 저장)"
          aria-label="오늘 남길 메모"
        />
        <div className="day-notes-foot">
          <span className="hint">{list.length ? `이날 기록 ${list.length}건` : "첫 줄은 제목, 아래 줄은 본문으로 저장돼요."}</span>
          <button className="btn btn-primary" disabled={!text.trim() || create.isPending}>기록 남기기</button>
        </div>
      </form>
      {err ? <p className="team-note error-text" role="alert">{err}</p> : null}
    </section>
  );
}

/* ================= 오늘의 우선업무 ================= */

function sortTasks(a: Task, b: Task) {
  const la = a.priorityLetter ?? "Z", lb = b.priorityLetter ?? "Z";
  if (la !== lb) return la < lb ? -1 : 1;
  return (a.priorityNumber ?? 99) - (b.priorityNumber ?? 99) || a.position - b.position;
}

function Priorities({
  ws,
  date,
  roles,
  wikiUrl,
  scheduledByTask,
  onSchedule,
}: {
  ws: string;
  date: string;
  roles?: LifeRole[];
  wikiUrl?: string;
  scheduledByTask: Map<string, CalEvent>;
  onSchedule: (t: Task) => void;
}) {
  const tasks = useDayTasks(ws, date);
  const carry = useCarryTasks(ws, date);
  const goals = useGoals(ws);
  const update = useUpdateTask(ws);
  const { isError: updateErr, error: updateError, reset: resetUpdate } = update;
  useEffect(() => {
    if (!updateErr) return;
    const t = window.setTimeout(() => resetUpdate(), 4000);
    return () => window.clearTimeout(t);
  }, [updateErr, updateError, resetUpdate]);
  const rm = roleMap(roles);
  const quickInputRef = useRef<HTMLInputElement>(null);
  const [detailModal, setDetailModal] = useState<null | { task: Task | null; linked?: CalEvent }>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable=true], [role=dialog], .menu")) return;
      e.preventDefault();
      quickInputRef.current?.focus();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  const [picking, setPicking] = useState(false);
  const carryWrapRef = useRef<HTMLDivElement>(null);
  useOutside(carryWrapRef, picking, () => setPicking(false));
  const list = useMemo(() => [...(tasks.data ?? [])].sort(sortTasks), [tasks.data]);
  const carryCount = carry.data?.length ?? 0;

  const reorder = (draggedId: string, targetId: string) => {
    if (draggedId === targetId) return;
    const a = list.find((x) => x.id === draggedId);
    const b = list.find((x) => x.id === targetId);
    if (!a || !b) return;
    update.mutate({
      id: a.id,
      version: a.version,
      priorityLetter: b.priorityLetter,
      priorityNumber: b.priorityNumber,
      position: b.position,
    });
    update.mutate({
      id: b.id,
      version: b.version,
      priorityLetter: a.priorityLetter,
      priorityNumber: a.priorityNumber,
      position: a.position,
    });
  };

  return (
    <section className="card prio" aria-labelledby="prio-h">
      <div className="card-head">
        <div className="prio-head-left">
          <h2 id="prio-h" className="card-title">{date === todayKst() ? "오늘의 우선업무" : "이날 우선업무"}</h2>
          {list.length ? <span className="hint tnum">{list.filter((t) => t.status === "done").length}/{list.length}</span> : null}
        </div>
        <div className="prio-head-acts" ref={carryWrapRef}>
          {carryCount > 0 ? (
            <button
              type="button"
              className="prio-detail-add"
              aria-expanded={picking}
              title={`못 끝낸 일 ${carryCount}건에서 가져오기`}
              onClick={() => setPicking((v) => !v)}
            >
              {`+ 못 끝낸 일 ${carryCount}`}
            </button>
          ) : null}
          <button
            type="button"
            className="prio-detail-add"
            title="상세 옵션으로 우선업무 추가"
            onClick={() => setDetailModal({ task: null })}
          >
            + 상세
          </button>
          {picking ? <CarryPicker ws={ws} date={date} tasks={carry.data ?? []} roles={rm} onClose={() => setPicking(false)} /> : null}
        </div>
      </div>
      {tasks.isError ? <div className="empty error-text">우선업무를 불러오지 못했어요.</div> : null}
      <div className="prio-col-head" aria-hidden="true">
        <span>상태</span>
        <span>ABC</span>
        <span>우선업무</span>
      </div>
      <ul className="prio-list prio-table">
        {list.map((t) => (
          <TaskRow
            key={t.id}
            t={t}
            ws={ws}
            date={date}
            wikiUrl={wikiUrl}
            scheduled={scheduledByTask.get(t.id)}
            onSchedule={() => onSchedule(t)}
            onEditDetail={() => setDetailModal({ task: t, linked: scheduledByTask.get(t.id) })}
            onReorder={(srcId) => reorder(srcId, t.id)}
          />
        ))}
        <QuickAddRow ws={ws} date={date} existing={list} inputRef={quickInputRef} />
        {Array.from({ length: Math.max(0, 8 - list.length) }, (_, idx) => (
          <li
            key={`blank-${idx}`}
            className="prio-row prio-blank-row"
            aria-hidden="true"
            onClick={() => quickInputRef.current?.focus()}
          >
            <span className="prio-cell-st" />
            <span className="prio-cell-abc" />
            <span className="prio-cell-body" />
          </li>
        ))}
      </ul>
      {updateErr ? <div className="empty error-text" role="alert">{errText(updateError, "바꾸지")}</div> : null}
      {detailModal ? (
        <TaskDialog
          key={detailModal.task ? `${detailModal.task.id}-${detailModal.task.version}-${detailModal.linked?.id ?? ""}` : `new-${date}`}
          ws={ws}
          date={date}
          roles={roles}
          goals={goals.data}
          wikiUrl={wikiUrl}
          task={detailModal.task}
          linkedEvent={detailModal.linked ?? null}
          defaultNumber={Math.max(0, ...list.filter((x) => x.priorityLetter === "A").map((x) => x.priorityNumber ?? 0)) + 1}
          onClose={() => setDetailModal(null)}
        />
      ) : null}
    </section>
  );
}

function TaskRow({
  t,
  ws,
  date,
  wikiUrl,
  scheduled,
  onSchedule,
  onEditDetail,
  onReorder,
}: {
  t: Task;
  ws: string;
  date: string;
  wikiUrl?: string;
  scheduled?: CalEvent;
  onSchedule: () => void;
  onEditDetail: () => void;
  onReorder: (srcId: string) => void;
}) {
  const members = useMembers(ws);
  const [menu, setMenu] = useState<false | "menu" | "defer" | "delegate" | "block" | "cancel">(false);
  const [rankOpen, setRankOpen] = useState(false);
  const [deferDay, setDeferDay] = useState(addDays(date, 1));
  const [delegateTo, setDelegateTo] = useState(t.delegatedTo ?? "");
  const [followUp, setFollowUp] = useState(t.followUpOn ?? "");
  const [reason, setReason] = useState(t.statusReason ?? "");
  const [dropOver, setDropOver] = useState(false);
  const menuRef = useFlipMenu<HTMLDivElement>(!!menu);
  const update = useUpdateTask(ws);
  const del = useDeleteTask(ws);
  const ref = useRef<HTMLLIElement>(null);
  useOutside(ref, !!menu || rankOpen, () => { setMenu(false); setRankOpen(false); });
  const closed = t.status === "done" || t.status === "cancelled";
  const scheduledLabel = scheduled
    ? scheduled.allDay
      ? "종일"
      : `${fmtHm(Math.max(0, kstHours(scheduled.startsAt, date)))}–${fmtHm(Math.min(24, kstHours(scheduled.endsAt, date)))}`
    : null;
  const set = (status: TaskStatus, extra: Partial<Task> = {}) => { setMenu(false); update.mutate({ id: t.id, version: t.version, status, ...extra }); };
  const datalistId = `delegates-${t.id}`;

  return (
    <li
      ref={ref}
      className={`prio-row${closed ? " closed" : ""}${dropOver ? " drop-over" : ""}`}
      draggable={!closed}
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TASK_MIME, JSON.stringify({ id: t.id, title: t.title, roleId: t.roleId ?? "" }));
        e.dataTransfer.setData(DRAG_REORDER_MIME, t.id);
        e.dataTransfer.effectAllowed = "copyMove";
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(DRAG_REORDER_MIME)) {
          e.preventDefault();
          if (!dropOver) setDropOver(true);
        }
      }}
      onDragLeave={() => setDropOver(false)}
      onDrop={(e) => {
        setDropOver(false);
        const srcId = e.dataTransfer.getData(DRAG_REORDER_MIME);
        if (srcId && srcId !== t.id) {
          e.preventDefault();
          onReorder(srcId);
        }
      }}
    >
      <span className="prio-cell-st">
        <button
          type="button"
          className="status-btn"
          onClick={() => { setRankOpen(false); setMenu((v) => (v ? false : "menu")); }}
          aria-expanded={!!menu}
          aria-label={`${STATUS_LABEL[t.status]} · 상태·위임·연기 바꾸기`}
          title={`${STATUS_LABEL[t.status]} · 눌러서 ✓•‖◎→✕ 상태 변경`}
        >
          {STATUS_MARK[t.status]}
        </button>
      </span>
      <span className="prio-cell-abc">
        <button
          type="button"
          className={`prio-rank prio-rank-btn tnum prio-rank-${(t.priorityLetter ?? "none").toLowerCase()}`}
          aria-label={`순위 ${t.priorityLetter ? `${t.priorityLetter}${t.priorityNumber ?? ""}` : "없음"} 바꾸기`}
          aria-expanded={rankOpen}
          title="눌러서 순위 바로 바꾸기"
          onClick={() => { setMenu(false); setRankOpen((v) => !v); }}
        >
          {t.priorityLetter ? `${t.priorityLetter}${t.priorityNumber ?? ""}` : "–"}
        </button>
      </span>
      {rankOpen ? (
        <div className="menu rank-pop" role="dialog" aria-label="순위 고르기">
          <div className="rank-pop-row">
            {(["A", "B", "C"] as const).map((L) => (
              <button
                key={L}
                type="button"
                aria-pressed={t.priorityLetter === L}
                onClick={() => {
                  update.mutate({ id: t.id, version: t.version, priorityLetter: L, priorityNumber: t.priorityNumber ?? 1 });
                }}
              >
                {L}
              </button>
            ))}
          </div>
          <div className="rank-pop-row">
            {[1, 2, 3, 4, 5].map((num) => (
              <button
                key={num}
                type="button"
                aria-pressed={(t.priorityNumber ?? 1) === num}
                onClick={() => {
                  update.mutate({ id: t.id, version: t.version, priorityLetter: t.priorityLetter ?? "A", priorityNumber: num });
                  setRankOpen(false);
                }}
              >
                {num}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div className="prio-cell-body">
        <span className="prio-title" onDoubleClick={() => onEditDetail()}>
          <span className="prio-title-inner">
            <span>{t.title}</span>
            {scheduledLabel && !closed ? (
              <button type="button" className="prio-badge prio-time-badge tnum" onClick={onSchedule} title="배치된 시간 고치기">
                {scheduledLabel}
              </button>
            ) : null}
            {t.recurrence ? <span className="prio-badge" title={`반복 · ${RECURRENCE_LABEL[t.recurrence]}`}>↻ {RECURRENCE_LABEL[t.recurrence]}</span> : null}
            {t.status === "delegated" && t.delegatedTo ? (() => {
              const extHref = normalizeWikiUrl(wikiUrl) ? wikiFindUrl(wikiUrl, t.delegatedTo) : null;
              return extHref ? (
                <a
                  className="prio-badge prio-wiki-badge"
                  href={extHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  title={`위키에서 '${t.delegatedTo}' 보기`}
                >
                  {`◎ ${t.delegatedTo} ↗`}
                </a>
              ) : (
                <Link
                  className="prio-badge prio-wiki-badge"
                  to="/w/$ws/wiki"
                  params={{ ws }}
                  search={{ find: t.delegatedTo }}
                  onClick={(e) => e.stopPropagation()}
                  title={`위키에서 '${t.delegatedTo}' 보기`}
                >
                  {`◎ ${t.delegatedTo}`}
                </Link>
              );
            })() : null}
            {t.status === "blocked" ? (
              <span className="prio-badge prio-blocked-badge" title={t.statusReason || "멈춤"}>
                {`‖ ${t.statusReason || "멈춤"}`}
              </span>
            ) : null}
            {!closed && t.followUpOn ? (
              <span className="prio-badge tnum" title="확인 예정일">{`확인 ${t.followUpOn.slice(5).replace("-", "/")}`}</span>
            ) : null}
            {(t.status === "deferred" || t.status === "cancelled" || t.status === "delegated") && t.statusReason ? (
              <span className="prio-badge prio-reason-badge" title={t.statusReason}>{t.statusReason}</span>
            ) : null}
            {(t.carryCount ?? 0) > 0 ? <span className="prio-badge">{`이월 ${t.carryCount}회`}</span> : null}
          </span>
        </span>
        <span className="row-actions">
          {!closed ? (
            <button
              type="button"
              className={`icon-btn row-more${scheduled ? " is-scheduled" : ""}`}
              aria-label={scheduled ? `${t.title} 배치된 시간 고치기` : `${t.title} 타임박스에 배치`}
              title={scheduledLabel ? `배치된 시간 고치기 (${scheduledLabel})` : "타임박스에 배치"}
              onClick={onSchedule}
            >
              <Icon name="time" size={13} />
            </button>
          ) : null}
          <button className="icon-btn row-more" aria-label={`${t.title} 메뉴`} aria-expanded={!!menu} onClick={() => { setRankOpen(false); setMenu((v) => (v ? false : "menu")); }}><Icon name="more" size={14} /></button>
        </span>
      </div>
      {menu && (
        <div ref={menuRef} className="menu" role="menu" style={{ left: 6, top: 34, minWidth: 200 }}>
          {menu === "menu" ? (
            <>
              {t.status === "done" ? (
                <button role="menuitem" onClick={() => set("open", { statusReason: "", followUpOn: null })}>○ 할 일로 되돌리기</button>
              ) : (
                <>
                  <button role="menuitem" onClick={() => set("done")}>✓ 완료</button>
                  <button role="menuitem" onClick={() => set("in_progress")}>• 진행 중</button>
                  <button role="menuitem" onClick={() => { setReason(t.statusReason ?? ""); setFollowUp(t.followUpOn ?? ""); setMenu("block"); }}>‖ 멈춤 / 보류</button>
                  <button role="menuitem" onClick={() => { setDelegateTo(t.delegatedTo ?? ""); setFollowUp(t.followUpOn ?? ""); setReason(t.statusReason ?? ""); setMenu("delegate"); }}>◎ 위임</button>
                  <button role="menuitem" onClick={() => set("deferred", { plannedOn: addDays(date, 1) })}>→ 내일로 연기</button>
                  <button role="menuitem" onClick={() => { setDeferDay(addDays(date, 1)); setReason(t.statusReason ?? ""); setMenu("defer"); }}>→ 날짜·사유 지정 연기</button>
                  <button role="menuitem" onClick={() => { setReason(t.statusReason ?? ""); setMenu("cancel"); }}>✕ 취소</button>
                  {t.status !== "open" ? <button role="menuitem" onClick={() => set("open", { statusReason: "", followUpOn: null })}>○ 할 일로 되돌리기</button> : null}
                </>
              )}
              <hr />
              <button role="menuitem" onClick={() => { setMenu(false); onEditDetail(); }}>상세 고치기</button>
              {!closed ? (
                <button role="menuitem" onClick={() => { setMenu(false); onSchedule(); }}>
                  {scheduledLabel ? `배치된 시간 고치기 (${scheduledLabel})` : "타임박스에 배치"}
                </button>
              ) : null}
              <hr />
              <button role="menuitem" className="btn-danger" onClick={() => { setMenu(false); if (confirm(`"${t.title}"${josa(t.title, "을")} 지울까요? 되돌릴 수 없어요.`)) del.mutate(t.id); }}>지우기</button>
            </>
          ) : menu === "delegate" ? (
            <form
              style={{ padding: 6, display: "flex", flexDirection: "column", gap: 6 }}
              onSubmit={(e) => {
                e.preventDefault();
                set("delegated", { delegatedTo: delegateTo.trim(), followUpOn: followUp || null, statusReason: reason.trim() });
              }}
            >
              <label className="hint" style={{ paddingLeft: 2 }}>위임 대상</label>
              <input className="field" list={datalistId} value={delegateTo} onChange={(e) => setDelegateTo(e.target.value)} placeholder="이름 또는 이메일" autoFocus aria-label="위임 대상" maxLength={120} />
              <datalist id={datalistId}>
                {(members.data ?? []).map((m) => <option key={m.userId} value={m.displayName || m.email} />)}
              </datalist>
              <label className="hint" style={{ paddingLeft: 2 }}>확인 예정일 (선택)</label>
              <input className="field" type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} aria-label="확인 예정일" />
              <label className="hint" style={{ paddingLeft: 2 }}>부탁한 내용 / 메모 (선택)</label>
              <input className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="예: 초안 검토 후 회신" aria-label="위임 메모" maxLength={300} />
              <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-ghost" onClick={() => setMenu("menu")}>뒤로</button>
                <button className="btn btn-primary">위임</button>
              </div>
            </form>
          ) : menu === "block" ? (
            <form
              style={{ padding: 6, display: "flex", flexDirection: "column", gap: 6 }}
              onSubmit={(e) => {
                e.preventDefault();
                set("blocked", { statusReason: reason.trim(), followUpOn: followUp || null });
              }}
            >
              <label className="hint" style={{ paddingLeft: 2 }}>왜 멈췄나요?</label>
              <input className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="예: 상대방 자료 회신 대기" autoFocus aria-label="멈춘 이유" maxLength={300} />
              <label className="hint" style={{ paddingLeft: 2 }}>다시 볼 날짜 (선택)</label>
              <input className="field" type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} aria-label="다시 볼 날짜" />
              <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-ghost" onClick={() => setMenu("menu")}>뒤로</button>
                <button className="btn btn-primary">멈춤 표시</button>
              </div>
            </form>
          ) : menu === "cancel" ? (
            <form
              style={{ padding: 6, display: "flex", flexDirection: "column", gap: 6 }}
              onSubmit={(e) => {
                e.preventDefault();
                set("cancelled", { statusReason: reason.trim() });
              }}
            >
              <label className="hint" style={{ paddingLeft: 2 }}>취소 사유 (선택)</label>
              <input className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="예: 중복 일정으로 제외" autoFocus aria-label="취소 사유" maxLength={300} />
              <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-ghost" onClick={() => setMenu("menu")}>뒤로</button>
                <button className="btn btn-primary">취소</button>
              </div>
            </form>
          ) : (
            <form
              style={{ padding: 6, display: "flex", flexDirection: "column", gap: 6 }}
              onSubmit={(e) => {
                e.preventDefault();
                if (deferDay) set("deferred", { plannedOn: deferDay, statusReason: reason.trim() });
              }}
            >
              <label className="hint" style={{ paddingLeft: 2 }}>연기할 날짜</label>
              <input className="field" type="date" value={deferDay} onChange={(e) => setDeferDay(e.target.value)} required autoFocus aria-label="연기할 날짜" />
              <label className="hint" style={{ paddingLeft: 2 }}>연기 사유 (선택)</label>
              <input className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="예: 회의 일정 변경" aria-label="연기 사유" maxLength={300} />
              <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-ghost" onClick={() => setMenu("menu")}>뒤로</button>
                <button className="btn btn-primary" disabled={!deferDay}>옮기기</button>
              </div>
            </form>
          )}
        </div>
      )}
    </li>
  );
}

const RANK_PREFIX = /^([ABCabc])([1-9]?)\s+(.+)$/;

function QuickAddRow({
  ws,
  date,
  existing,
  inputRef,
}: {
  ws: string;
  date: string;
  existing: Task[];
  inputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const create = useCreateTask(ws);
  const [title, setTitle] = useState("");
  const [letter, setLetter] = useState<"A" | "B" | "C">("A");
  const [focused, setFocused] = useState(false);
  const sent = useRef<Record<string, number>>({});
  const nextFor = (l: "A" | "B" | "C") =>
    Math.max(sent.current[l] ?? 0, ...existing.filter((t) => t.priorityLetter === l).map((t) => t.priorityNumber ?? 0)) + 1;
  const nextNum = nextFor(letter);

  const submit = async () => {
    const raw = title.trim();
    if (!raw || create.isPending) return;
    const m = RANK_PREFIX.exec(raw);
    const chosenLetter = (m ? m[1]!.toUpperCase() : letter) as "A" | "B" | "C";
    const chosenNum = m && m[2] ? Number(m[2]) : nextFor(chosenLetter);
    const cleanTitle = m ? m[3]!.trim() : raw;
    if (!cleanTitle) return;
    setTitle("");
    sent.current[chosenLetter] = Math.max(sent.current[chosenLetter] ?? 0, chosenNum);
    inputRef.current?.focus();
    try {
      await create.mutateAsync({
        title: cleanTitle,
        plannedOn: date,
        priorityLetter: chosenLetter,
        priorityNumber: chosenNum,
        roleId: null,
        recurrence: null,
      });
    } catch {
      setTitle((cur) => cur || raw);
    }
  };

  return (
    <li className="prio-row prio-add-row" onClick={() => inputRef.current?.focus()}>
      <span className="prio-cell-st" />
      <span className="prio-cell-abc">
        <button
          type="button"
          className="prio-rank prio-rank-btn tnum"
          title="클릭해서 A/B/C 순위 변경"
          aria-label={`순위 ${letter}${nextNum} 변경`}
          onClick={(e) => {
            e.stopPropagation();
            setLetter((l) => (l === "A" ? "B" : l === "B" ? "C" : "A"));
          }}
        >
          {letter}{nextNum}
        </button>
      </span>
      <span className="prio-cell-body">
        <input
          ref={inputRef}
          className="prio-quick-input"
          placeholder={focused || existing.length === 0 ? "할 일 입력 후 Enter… (예: B1 전화)" : ""}
          value={title}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void submit();
            }
          }}
          aria-label="우선업무 추가"
          aria-keyshortcuts="N"
        />
      </span>
    </li>
  );
}

function CarryPicker({ ws, date, tasks, roles, onClose }: { ws: string; date: string; tasks: Task[]; roles: Map<string, LifeRole>; onClose: () => void }) {
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [dateFor, setDateFor] = useState<string | null>(null);
  const [pickedDate, setPickedDate] = useState(addDays(date, 1));
  const update = useUpdateTask(ws);
  const capture = useCapture(ws);
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, true, onClose);
  const move = async () => {
    for (const t of tasks.filter((x) => sel.has(x.id))) await update.mutateAsync({ id: t.id, version: t.version, plannedOn: date });
    onClose();
  };
  const sendToInbox = async (t: Task) => {
    await capture.mutateAsync(t.title);
    await update.mutateAsync({ id: t.id, version: t.version, status: "cancelled" });
  };
  return (
    <div ref={ref} className="menu carry-pop" role="dialog" aria-label="못 끝낸 일 고르기">
      <div className="hint" style={{ padding: "6px 8px" }}>{date === todayKst() ? "오늘" : `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일에`} 다시 할 일만 골라 주세요. 나머지는 그대로 남아요.</div>
      {[...tasks].sort((a, b) => (a.plannedOn ?? "").localeCompare(b.plannedOn ?? "") || sortTasks(a, b)).map((t) => (
        <div key={t.id} className="carry-row-wrap">
          <label className="carry-item">
            <input type="checkbox" checked={sel.has(t.id)} onChange={(e) => { const n = new Set(sel); if (e.target.checked) n.add(t.id); else n.delete(t.id); setSel(n); }} />
            <span className="role-dot" style={{ background: roleColor(t.roleId ? roles.get(t.roleId) : undefined) }} />
            <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
              {t.title}
              {(t.carryCount ?? 0) > 0 ? <span className="prio-badge">이월 {t.carryCount}회</span> : null}
            </span>
            <span className="hint tnum">{t.plannedOn?.slice(5).replace("-", "/")}</span>
          </label>
          <div className="carry-quick">
            <button type="button" className="btn-link" onClick={() => setDateFor(dateFor === t.id ? null : t.id)}>다른 날</button>
            <button type="button" className="btn-link" onClick={() => void sendToInbox(t)}>미결함</button>
            <button type="button" className="btn-link danger" onClick={() => update.mutate({ id: t.id, version: t.version, status: "cancelled" })}>취소</button>
          </div>
          {dateFor === t.id ? (
            <form
              style={{ display: "flex", gap: 4, padding: "0 8px 6px 26px" }}
              onSubmit={(e) => {
                e.preventDefault();
                if (pickedDate) {
                  update.mutate({ id: t.id, version: t.version, plannedOn: pickedDate, status: "deferred" });
                  setDateFor(null);
                }
              }}
            >
              <input className="field" type="date" style={{ height: 24, flex: 1 }} value={pickedDate} onChange={(e) => setPickedDate(e.target.value)} aria-label="옮길 날짜" />
              <button className="btn" style={{ height: 24 }}>이동</button>
            </form>
          ) : null}
        </div>
      ))}
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 6, padding: 6 }}>
        <button className="btn btn-ghost" onClick={onClose}>닫기</button>
        <button className="btn btn-primary" disabled={sel.size === 0 || update.isPending} onClick={() => void move()}>{`${date === todayKst() ? "오늘로" : `${Number(date.slice(5, 7))}/${Number(date.slice(8))}로`}${sel.size ? ` ${sel.size}건` : ""} 옮기기`}</button>
      </div>
    </div>
  );
}

/** 「+N」 겹친 일정 묶음: 눌러서 고칠 일정을 고른다. 바깥을 누르거나 Esc면 닫힌다. */
function MorePop({ top, items, onClose, onPick }: { top: number; items: { e: CalEvent; s: number; f: number }[]; onClose: () => void; onPick: (e: CalEvent) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, true, onClose);
  useEffect(() => { ref.current?.querySelector("button")?.focus(); }, []);
  return (
    <div ref={ref} className="menu tb-more-pop" role="menu" aria-label="겹친 일정" style={{ top, right: 0 }} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      {items.map((b) => (
        <button key={`${b.e.id}-${b.e.startsAt}`} role="menuitem" onClick={() => onPick(b.e)} title={b.e.title}>
          <span className="tnum hint">{fmtHm(b.s)}–{fmtHm(b.f)}</span><span className="tb-more-title">{b.e.title}</span>
        </button>
      ))}
    </div>
  );
}

/* ================= 타임박스 ================= */

type DragOp =
  | { kind: "create-plan"; anchor: number; current: number }
  | { kind: "create-actual"; anchor: number; current: number }
  | { kind: "move"; event: CalEvent; origS: number; origF: number; startY: number; curS: number; curF: number; moved: boolean }
  | { kind: "resize"; event: CalEvent; origS: number; origF: number; startY: number; curF: number; moved: boolean };

function Timebox({
  ws,
  date,
  roles,
  isToday,
  scheduleReq,
  onScheduleHandled,
}: {
  ws: string;
  date: string;
  roles?: LifeRole[];
  isToday: boolean;
  scheduleReq: { title: string; roleId: string; taskId: string } | null;
  onScheduleHandled: () => void;
}) {
  const events = useDayEvents(ws, date);
  const createEvent = useCreateEvent(ws);
  const updateEvent = useUpdateEvent(ws);
  const { from, to } = kstDayRange(date);
  const activity = useActivity(ws, from, to);
  const [editing, setEditing] = useState<EventModalState>(null);
  const [editingAct, setEditingAct] = useState<ActModalState>(null);
  const [slotInspect, setSlotInspect] = useState<{ hr: number; col: number } | null>(null);
  const [showEarly, setShowEarly] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [drag, setDrag] = useState<DragOp | null>(null);
  const [now, setNow] = useState(() => new Date());
  const planColRef = useRef<HTMLDivElement>(null);
  const actualColRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t); }, []);

  useEffect(() => {
    if (!scheduleReq) return;
    const list = events.data ?? [];
    const existing = list.find((e) => e.taskId === scheduleReq.taskId && !e.allDay) ?? list.find((e) => e.taskId === scheduleReq.taskId);
    if (existing) {
      setEditing({ event: existing });
    } else {
      const nowH = kstHours(new Date().toISOString(), date);
      const [s, f] = isToday ? nextHalfHourSlot(nowH) : [9, 10];
      setEditing({
        event: null,
        title: scheduleReq.title,
        roleId: scheduleReq.roleId,
        taskId: scheduleReq.taskId,
        from: fmtHm(s),
        to: fmtHm(f),
      });
    }
    onScheduleHandled();
  }, [scheduleReq, events.data, date, isToday, onScheduleHandled]);

  const allDay = allDayOn(events.data ?? [], date);
  const blocks = timedEvents(events.data ?? []).map((e) => ({ e, s: Math.max(0, kstHours(e.startsAt, date)), f: Math.min(24, kstHours(e.endsAt, date)) }));
  const { show: blockLanes, more } = capLanes(blocks, lanes(blocks), 2);
  const [moreOpen, setMoreOpen] = useState<number | null>(null);

  const actualRaw = activity.data ?? [];
  const actualById = useMemo(() => new Map(actualRaw.map((a) => [a.id, a])), [actualRaw]);
  const peopleActs = useMemo(() => human(actualRaw), [actualRaw]);
  const actSum = useMemo(() => totals(peopleActs, date), [peopleActs, date]);
  const actSlots = useMemo(() => slots(peopleActs, date), [peopleActs, date]);
  const actChips = useMemo(() => chips(peopleActs), [peopleActs]);
  const actualTotal = actSum.focus + actSum.neutral + actSum.distract;

  const hasEarlyData = useMemo(
    () => blocks.some((b) => b.s < 6) || actSlots.slice(0, 36).some(Boolean),
    [blocks, actSlots],
  );
  const start = showEarly || hasEarlyData ? 0 : 6;
  const end = 24;
  const hours = Array.from({ length: end - start }, (_, i) => start + i);
  const planned = blocks.reduce((sum, b) => sum + (b.f - b.s), 0);
  const nowH = kstHours(now.toISOString(), date);
  const showNow = isToday && nowH >= start && nowH <= end;
  const y = (h: number) => (h - start) * HOUR_H;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = 0;
  }, [date, start]);

  const dragRef = useRef<DragOp | null>(null);
  dragRef.current = drag;
  useEffect(() => {
    if (!drag) return;
    const onMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      if (cur.kind === "create-plan" && planColRef.current) {
        const rect = planColRef.current.getBoundingClientRect();
        const h = snapQuarter(e.clientY - rect.top, HOUR_H, start, end);
        setDrag({ ...cur, current: h });
      } else if (cur.kind === "create-actual" && actualColRef.current) {
        const rect = actualColRef.current.getBoundingClientRect();
        const h = snapQuarter(e.clientY - rect.top, HOUR_H, start, end);
        setDrag({ ...cur, current: h });
      } else if (cur.kind === "move") {
        const dy = e.clientY - cur.startY;
        const moved = cur.moved || Math.abs(dy) > 5;
        const [ns, nf] = moveRange(cur.origS, cur.origF, dy / HOUR_H, 0, 24);
        setDrag({ ...cur, curS: ns, curF: nf, moved });
      } else if (cur.kind === "resize") {
        const dy = e.clientY - cur.startY;
        const moved = cur.moved || Math.abs(dy) > 3;
        const [, nf] = resizeEndRange(cur.origS, cur.origF, dy / HOUR_H, 24);
        setDrag({ ...cur, curF: nf, moved });
      }
    };
    const onUp = () => {
      const cur = dragRef.current;
      setDrag(null);
      if (!cur) return;
      if (cur.kind === "create-plan") {
        const [s, f] = rangeFromDrag(cur.anchor, cur.current, start, end, 60);
        setEditing({ event: null, from: fmtHm(s), to: fmtHm(f) });
      } else if (cur.kind === "create-actual") {
        const [s, f] = rangeFromDrag(cur.anchor, cur.current, start, end, 60);
        setEditingAct({ activity: null, from: fmtHm(s), to: fmtHm(f) });
      } else if (cur.kind === "move") {
        if (!cur.moved || (cur.curS === cur.origS && cur.curF === cur.origF)) {
          setEditing({ event: cur.event });
        } else {
          updateEvent.mutate({
            id: cur.event.id,
            version: cur.event.version,
            startsAt: kstIso(date, fmtHm(cur.curS)),
            endsAt: kstIso(date, fmtHm(cur.curF)),
          });
        }
      } else if (cur.kind === "resize") {
        if (cur.moved && cur.curF !== cur.origF) {
          updateEvent.mutate({
            id: cur.event.id,
            version: cur.event.version,
            endsAt: kstIso(date, fmtHm(cur.curF)),
          });
        }
      }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp, { once: true });
    window.addEventListener("pointercancel", onUp, { once: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [drag === null, start, end, date, updateEvent]);

  const onPlanPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest(".tb-block, .menu")) return;
    if (!planColRef.current) return;
    const rect = planColRef.current.getBoundingClientRect();
    const h = snapQuarter(e.clientY - rect.top, HOUR_H, start, end);
    setDrag({ kind: "create-plan", anchor: h, current: h });
  };

  const onActualPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest(".tb-cell, .tb-slot-pop, button")) return;
    if (!actualColRef.current) return;
    setSlotInspect(null);
    const rect = actualColRef.current.getBoundingClientRect();
    const h = snapQuarter(e.clientY - rect.top, HOUR_H, start, end);
    setDrag({ kind: "create-actual", anchor: h, current: h });
  };

  const onDropPriority = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDropActive(false);
    const raw = e.dataTransfer.getData(DRAG_TASK_MIME);
    if (!raw || !planColRef.current) return;
    let payload: { id: string; title: string; roleId?: string };
    try {
      payload = JSON.parse(raw) as { id: string; title: string; roleId?: string };
    } catch {
      return;
    }
    const rect = planColRef.current.getBoundingClientRect();
    const s = Math.min(end - 0.5, snapQuarter(e.clientY - rect.top, HOUR_H, start, end));
    const existing = (events.data ?? []).find((ev) => ev.taskId === payload.id && !ev.allDay);
    if (existing) {
      const dur = Math.max(0.5, kstHours(existing.endsAt, date) - kstHours(existing.startsAt, date));
      const f = Math.min(end, s + dur);
      updateEvent.mutate({
        id: existing.id,
        version: existing.version,
        startsAt: kstIso(date, fmtHm(s)),
        endsAt: kstIso(date, fmtHm(f)),
      });
      return;
    }
    const f = Math.min(end, s + 1);
    createEvent.mutate({
      title: payload.title,
      startsAt: kstIso(date, fmtHm(s)),
      endsAt: kstIso(date, fmtHm(f)),
      roleId: payload.roleId || null,
      taskId: payload.id,
      kind: "block",
    });
  };

  const draftRange = drag?.kind === "create-plan" ? rangeFromDrag(drag.anchor, drag.current, start, end, 60) : null;
  const draftActual = drag?.kind === "create-actual" ? rangeFromDrag(drag.anchor, drag.current, start, end, 60) : null;

  const slotChips = useMemo(() => {
    if (!slotInspect) return [];
    const slotStart = slotInspect.hr + slotInspect.col / 6;
    const slotEnd = slotStart + 1 / 6;
    return actChips.filter((c) => {
      const s = Math.max(start, kstHours(c.startedAt, date));
      const f = Math.min(end, kstHours(c.endedAt, date));
      return f > slotStart && s < slotEnd;
    });
  }, [slotInspect, actChips, date]);

  return (
    <section className="card timebox" aria-label="계획 대비 실제 타임박스">
      <div className="card-head tb-top">
        <div className="tb-top-title">
          <h2 className="card-title">타임박스</h2>
          <span className="hint tnum">{fmtDuration(planned)}{actualTotal > 0 ? ` / ${fmtDuration(actualTotal)}` : ""}</span>
        </div>
        <div className="tb-top-acts">
          {!hasEarlyData ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              label={showEarly ? "06–24" : "00–05"}
              onClick={() => setShowEarly((v) => !v)}
            />
          ) : null}
          <Button type="button" variant="ghost" size="sm" label="+ 일정" onClick={() => setEditing({ event: null })} />
          <Button type="button" variant="ghost" size="sm" label="+ 실제" onClick={() => setEditingAct({ activity: null })} />
        </div>
      </div>
      {allDay.length ? (
        <div className="tb-allday" aria-label="종일 일정">
          <div className="tb-allday-list">
            {allDay.map((e) => (
              <button key={`${e.id}-${e.startsAt}`} className="tb-allday-item" onClick={() => setEditing({ event: e })} title={`${e.title} · 종일`} aria-label={`${e.title} 종일 고치기`}>
                {e.recurrence ? <span aria-hidden="true">↻</span> : null}
                {e.title}
              </button>
            ))}
          </div>
          <span className="tb-allday-label">종일</span>
          <div />
        </div>
      ) : null}
      <div ref={scrollRef} className="tb-scroll">
        <div className="tb-grid-head" aria-hidden="true">
          <span>Plan</span>
          <span>T</span>
          <span>Do</span>
        </div>
        <div className="tb-body" style={{ height: (end - start) * HOUR_H, ["--hour-h" as string]: `${HOUR_H}px` }}>
          {hours.map((h) => <div key={h} className="tb-hour" style={{ top: y(h) }} aria-hidden="true" />)}
          <div
            ref={planColRef}
            className={`tb-col tb-plan${dropActive ? " drop" : ""}`}
            onPointerDown={onPlanPointerDown}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes(DRAG_TASK_MIME)) {
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
                if (!dropActive) setDropActive(true);
              }
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropActive(false);
            }}
            onDrop={onDropPriority}
            title="빈 칸을 누르거나 끌어 일정을 추가하세요"
          >
            {draftRange ? (
              <div className="tb-draft" style={{ top: y(draftRange[0]) + 1, height: Math.max(18, (draftRange[1] - draftRange[0]) * HOUR_H - 2) }}>
                <span className="tnum">{fmtHm(draftRange[0])} – {fmtHm(draftRange[1])}</span>
              </div>
            ) : null}
            {blocks.map(({ e, s, f }, i) => {
              const isMoving = drag?.kind === "move" && drag.event.id === e.id && drag.event.startsAt === e.startsAt;
              const isResizing = drag?.kind === "resize" && drag.event.id === e.id && drag.event.startsAt === e.startsAt;
              const dispS = Math.max(start, isMoving ? drag.curS : s);
              const dispF = Math.min(end, isMoving ? drag.curF : isResizing ? drag.curF : f);
              if (dispF <= dispS) return null;
              const h = (dispF - dispS) * HOUR_H;
              const shown = blockLanes[i];
              if (shown === null) return null;
              const { lane, cols } = shown ?? { lane: 0, cols: 1 };
              return (
                <div
                  key={`${e.id}-${e.startsAt}`}
                  role="button"
                  tabIndex={0}
                  className={`tb-block${h < 52 || cols > 1 ? " short" : ""}${isMoving || isResizing ? " is-dragging" : ""}`}
                  style={{
                    top: y(dispS) + 2,
                    height: Math.max(16, h - 4),
                    ...(cols > 1 ? { left: `calc((100% - 6px) * ${lane / cols} + 3px)`, right: "auto", width: `calc((100% - 6px) / ${cols} - 3px)` } : null),
                  }}
                  onPointerDown={(ev) => {
                    if (ev.button !== 0 || (ev.target as HTMLElement).closest(".tb-resize-handle")) return;
                    ev.stopPropagation();
                    setDrag({ kind: "move", event: e, origS: s, origF: f, startY: ev.clientY, curS: s, curF: f, moved: false });
                  }}
                  onKeyDown={(ev) => {
                    if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setEditing({ event: e }); }
                  }}
                  title={`${e.title} · ${fmtHm(dispS)}–${fmtHm(dispF)}${e.location ? ` · ${e.location}` : ""}`}
                  aria-label={`${e.title} ${fmtHm(dispS)}–${fmtHm(dispF)} 고치기`}
                >
                  <span className="tb-block-title">
                    {e.recurrence ? <span aria-hidden="true">↻</span> : null}
                    {e.title}
                  </span>
                  {h >= 30 && cols === 1 ? (
                    <span className="tb-block-time tnum">
                      {fmtHm(dispS)}–{fmtHm(dispF)}
                    </span>
                  ) : null}
                  <div
                    className="tb-resize-handle"
                    aria-hidden="true"
                    onPointerDown={(ev) => {
                      if (ev.button !== 0) return;
                      ev.stopPropagation();
                      setDrag({ kind: "resize", event: e, origS: s, origF: f, startY: ev.clientY, curF: f, moved: false });
                    }}
                  />
                </div>
              );
            })}
            {more.map((m, k) => (
              <button key={`more-${k}`} className="tb-block tb-more short" aria-expanded={moreOpen === k} aria-label={`겹친 일정 ${m.items.length}개 더 보기`}
                style={{ top: y(m.s) + 2, height: Math.max(16, (m.f - m.s) * HOUR_H - 4), left: "calc((100% - 6px) / 2 + 3px)", right: "auto", width: "calc((100% - 6px) / 2 - 3px)" }}
                onClick={() => setMoreOpen(moreOpen === k ? null : k)}>
                <span className="tb-block-title">+{m.items.length}</span>
              </button>
            ))}
            {moreOpen !== null && more[moreOpen] ? (
              <MorePop top={y(more[moreOpen].s) + 4} items={more[moreOpen].items.map((i) => blocks[i]!)} onClose={() => setMoreOpen(null)} onPick={(e) => { setMoreOpen(null); setEditing({ event: e }); }} />
            ) : null}
            {events.isSuccess && blocks.length === 0 && allDay.length === 0 && !draftRange ? (
              <div className="empty tb-empty-hint" style={{ top: y(Math.max(start, 9)) + 8 }}>빈 칸을 끌어 일정을 잡아 보세요.</div>
            ) : null}
          </div>
          <div className="tb-col tb-axis" aria-hidden="true">
            {hours.map((h) => <span key={h} className="tb-axis-num tnum" style={{ top: y(h) }}>{String(h).padStart(2, "0")}</span>)}
          </div>
          <div
            ref={actualColRef}
            className="tb-col tb-actual tb-slots-bg"
            onPointerDown={onActualPointerDown}
            title="빈 칸을 끌어 실제 한 일을 기록하거나, 채워진 칸을 눌러 상세를 확인하세요"
          >
            {draftActual ? (
              <div className="tb-draft tb-draft-actual" style={{ top: y(draftActual[0]) + 1, height: Math.max(16, (draftActual[1] - draftActual[0]) * HOUR_H - 2) }}>
                <span className="tnum">{fmtHm(draftActual[0])} – {fmtHm(draftActual[1])}</span>
              </div>
            ) : null}
            {actSlots.slice(start * 6, end * 6).map((cat, idx) => {
              if (!cat) return null;
              const slotIndex = start * 6 + idx;
              const hr = Math.floor(slotIndex / 6);
              const col = slotIndex % 6;
              const selected = slotInspect?.hr === hr && slotInspect?.col === col;
              return (
                <button
                  key={slotIndex}
                  type="button"
                  className={`tb-cell${selected ? " is-selected" : ""}`}
                  aria-label={`${String(hr).padStart(2, "0")}:${String(col * 10).padStart(2, "0")} 실제 기록 보기`}
                  title={`${String(hr).padStart(2, "0")}:${String(col * 10).padStart(2, "0")} · 눌러서 한 일 보기`}
                  style={{
                    top: y(hr) + 3,
                    left: `calc(${(col * 100) / 6}% + 1.5px)`,
                    width: "calc(100% / 6 - 3px)",
                  }}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setSlotInspect(selected ? null : { hr, col });
                  }}
                />
              );
            })}
            {slotInspect ? (
              <div
                className="menu tb-slot-pop"
                role="dialog"
                aria-label="실제 한 일 상세"
                style={{ top: Math.min(22 * HOUR_H, y(slotInspect.hr) + HOUR_H + 2), right: 4 }}
                onClick={(ev) => ev.stopPropagation()}
              >
                <div className="tb-slot-pop-head">
                  <b className="tnum">
                    {String(slotInspect.hr).padStart(2, "0")}:{String(slotInspect.col * 10).padStart(2, "0")} – {String(slotInspect.hr).padStart(2, "0")}:{String((slotInspect.col + 1) * 10).padStart(2, "0")}
                  </b>
                  <button type="button" className="btn-link" onClick={() => setSlotInspect(null)}>닫기</button>
                </div>
                {slotChips.length ? (
                  <div className="tb-slot-pop-list">
                    {slotChips.map((c) => {
                      const s = Math.max(start, kstHours(c.startedAt, date));
                      const f = Math.min(end, kstHours(c.endedAt, date));
                      const isManual = c.source === "manual";
                      const mins = `${Math.max(1, Math.round(c.minutes))}분`;
                      return (
                        <div key={`${c.id}-${c.startedAt}`} className="tb-slot-pop-row">
                          <span className="tb-slot-pop-name" title={c.detail || c.app}>{c.app}{c.detail ? ` · ${c.detail}` : ""}</span>
                          <span className="hint tnum">{fmtHm(s)}–{fmtHm(f)} ({mins})</span>
                          {isManual ? (
                            <button
                              type="button"
                              className="btn-link"
                              onClick={() => {
                                const full = actualById.get(c.id);
                                setSlotInspect(null);
                                if (full) setEditingAct({ activity: full });
                              }}
                            >
                              고치기
                            </button>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="hint" style={{ padding: "4px 6px" }}>기록된 상세 내용이 없어요.</div>
                )}
              </div>
            ) : null}
          </div>
          {showNow ? (
            <div className="now-line" style={{ top: y(nowH) }} role="img" aria-label={`지금 ${fmtHm(nowH)}`}><span className="now-pill tnum">{fmtHm(nowH)}</span></div>
          ) : null}
        </div>
      </div>
      {editing ? (
        editing.event ? (
          <EventDialog
            key={`${editing.event.id}-${editing.event.version}-${editing.event.startsAt}-${editing.event.endsAt}`}
            ws={ws}
            date={date}
            roles={roles}
            event={editing.event}
            latest={(events.data ?? []).find((x) => x.id === editing.event.id)}
            onClose={() => setEditing(null)}
          />
        ) : (
          <EventDialog
            key={`new-${editing.taskId ?? ""}-${editing.from ?? ""}-${editing.to ?? ""}`}
            ws={ws}
            date={date}
            roles={roles}
            event={null}
            initialFrom={editing.from}
            initialTo={editing.to}
            initialTitle={editing.title}
            initialRoleId={editing.roleId}
            initialTaskId={editing.taskId}
            onClose={() => setEditing(null)}
          />
        )
      ) : null}
      {editingAct ? (
        editingAct.activity ? (
          <ManualActivityDialog ws={ws} date={date} activity={editingAct.activity} onClose={() => setEditingAct(null)} />
        ) : (
          <ManualActivityDialog ws={ws} date={date} activity={null} initialFrom={editingAct.from} initialTo={editingAct.to} onClose={() => setEditingAct(null)} />
        )
      ) : null}
    </section>
  );
}

function useOutside(ref: React.RefObject<HTMLElement | null>, on: boolean, close: () => void) {
  useEffect(() => {
    if (!on) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", esc); };
  }, [on, ref, close]);
}
