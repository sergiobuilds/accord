import { EventDialog } from "../components/EventDialog";
import { capLanes, lanes } from "../lib/lanes";
import { useSettings } from "../lib/q-settings";
import { snapQuarter } from "../lib/timebox";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { addDays, fmtDuration, fmtHm, kstHours, md, todayKst, weekNumber, weekStart } from "../lib/dates";
import { HOLIDAYS } from "../lib/holidays";
import { useCompass, useCreateTask, useEventsRange, useRoles, useTasksRange, useUpdateTask } from "../lib/queries";
import { roleColor } from "../lib/roles";
import { allDayOn, timedEvents } from "../lib/allday";
import { STATUS_LABEL, STATUS_MARK, type CalEvent, type Task, type TaskStatus } from "../lib/types";

export const DRAG_COMPASS_MIME = "application/x-accord-compass-goal";

/** 주간 기준에서 요일을 고른 목표(그 주의 그날 칸에 보인다). 주간 기준·WEEK·DAY가 같이 쓴다. */
export function useCompassPins(ws: string, start: string) {
  const compass = useCompass(ws, weekStart(start, 0)).data;
  const roleList = useRoles(ws, true).data;
  return (compass?.goals ?? []).filter((g) => g.day !== null).map((g) => ({ id: g.id, day: g.day!, title: g.title, done: g.done, color: roleColor(roleList?.find((r) => r.id === g.roleId)) }));
}

const WD_ALL = ["일", "월", "화", "수", "목", "금", "토"];
const NEXT_STATUS: Partial<Record<TaskStatus, TaskStatus>> = { open: "in_progress", in_progress: "done", done: "open" };
export const LEGEND_FULL = "✓ 완료 · • 진행 · ◎ 위임 · → 연기 · ✕ 취소 · ○ 처리 안 됨";

export function sortTasks(a: Task, b: Task) {
  const la = a.priorityLetter ?? "Z", lb = b.priorityLetter ?? "Z";
  if (la !== lb) return la < lb ? -1 : 1;
  return (a.priorityNumber ?? 99) - (b.priorityNumber ?? 99) || a.position - b.position;
}
export const mark = (t: Task) => STATUS_MARK[t.status] || "○";
export const dayColor = (d: string) => {
  const w = new Date(`${d}T00:00:00Z`).getUTCDay();
  return w === 0 || HOLIDAYS[d]?.off ? "var(--sunday)" : w === 6 ? "var(--saturday)" : undefined;
};

/** WEEK 장: 일~토(또는 월~일) 7일 일정 계획과 아래 ABC 우선업무. */
export function WeekPage() {
  const { ws, date } = useParams({ from: "/w/$ws/week/$date" });
  const navigate = useNavigate();
  const settings = useSettings();
  const weekStartsOn = (settings.data?.weekStartsOn ?? 0) as 0 | 1;
  const start = weekStart(date, weekStartsOn);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const end = days[6]!;
  const today = todayKst();
  const from = new Date(`${start}T00:00:00+09:00`).toISOString();
  const to = new Date(`${addDays(end, 1)}T00:00:00+09:00`).toISOString();
  const tasks = useTasksRange(ws, start, end);
  const events = useEventsRange(ws, from, to);
  const thisWeek = weekStart(today, weekStartsOn);
  const rel = start === thisWeek ? "이번 주" : start === addDays(thisWeek, -7) ? "지난주" : start === addDays(thisWeek, 7) ? "다음 주" : "";
  const wn = weekNumber(start);
  const allTasks = tasks.data ?? [];
  const evs = timedEvents(events.data ?? []);
  const planned = evs.reduce((s, e) => s + (Date.parse(e.endsAt) - Date.parse(e.startsAt)) / 3_600_000, 0);
  const done = allTasks.filter((t) => t.status === "done").length;
  const go = (d: string) => void navigate({ to: "/w/$ws/week/$date", params: { ws, date: d } });

  return (
    <>
      <header className="page-head">
        <h1 className="page-title" style={{ fontSize: "var(--fs-26, 24px)" }}>{`${md(start)} – ${md(end)}`}</h1>
        <span className="page-sub">{`${rel ? `${rel} · ` : ""}${wn.year}년 ${wn.week}주`}</span>
        <div className="day-nav">
          <button className="nav-btn" aria-label="지난주" onClick={() => go(addDays(start, -7))}>‹</button>
          <button className="nav-btn wide" onClick={() => go(today)} disabled={start === thisWeek}>이번 주</button>
          <button className="nav-btn" aria-label="다음 주" onClick={() => go(addDays(start, 7))}>›</button>
        </div>
        <div className="head-right">
          <span>{`계획 ${fmtDuration(planned)} · 완료 ${done}/${allTasks.length}`}</span>
        </div>
      </header>
      <WeekBoard ws={ws} start={start} hourHeight={34} />
    </>
  );
}

type WeekEventModal = null | {
  date: string;
  event: CalEvent | null;
  from?: string;
  to?: string;
  title?: string;
  roleId?: string;
  taskId?: string | null;
};

/** 7일 주간 판. compact면 날마다 건수만 줄여 보인다(주간 기준·주요업무). */
export function WeekBoard({
  ws,
  start,
  compact = false,
  hourHeight = 36,
  onDropTask,
  onDropCompassGoal,
  pinned = [],
}: {
  ws: string;
  start: string;
  compact?: boolean;
  hourHeight?: number;
  onDropTask?: (day: string, taskId: string) => void;
  onDropCompassGoal?: (day: string, goal: { id: string; title: string; roleId: string | null; version: number }) => void;
  pinned?: { id: string; day: number; title: string; color: string; done: boolean }[];
}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const end = days[6]!;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t); }, []);
  const today = todayKst(now);
  const from = new Date(`${start}T00:00:00+09:00`).toISOString();
  const to = new Date(`${addDays(end, 1)}T00:00:00+09:00`).toISOString();
  const tasks = useTasksRange(ws, start, end);
  const events = useEventsRange(ws, from, to);
  const rolesQ = useRoles(ws);
  const updateTask = useUpdateTask(ws);
  const createTask = useCreateTask(ws);

  const [addingDay, setAddingDay] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [evModal, setEvModal] = useState<WeekEventModal>(null);

  const allTasks = tasks.data ?? [];
  const allEvs = events.data ?? [];
  const evs = timedEvents(allEvs);
  const hasAllDay = days.some((d) => allDayOn(allEvs, d).length > 0);
  const hourStart = 8, hourEnd = 22;
  const hours = Array.from({ length: hourEnd - hourStart }, (_, i) => hourStart + i);
  const y = (h: number) => (h - hourStart) * hourHeight;
  const nowH = kstHours(now.toISOString(), today);
  const nowAt = days.includes(today) && nowH >= hourStart && nowH < hourEnd ? nowH : null;

  const handleDropTask = (day: string, taskId: string) => {
    if (onDropTask) {
      onDropTask(day, taskId);
      return;
    }
    const found = allTasks.find((x) => x.id === taskId);
    if (found && found.plannedOn !== day) {
      updateTask.mutate({ id: found.id, version: found.version, plannedOn: day });
    }
  };

  const handleDropCompass = (day: string, raw: string) => {
    let g: { id: string; title: string; roleId: string | null; version: number };
    try {
      g = JSON.parse(raw) as { id: string; title: string; roleId: string | null; version: number };
    } catch {
      return; // 잘못된 드래그 데이터 무시
    }
    if (onDropCompassGoal) {
      onDropCompassGoal(day, g);
    } else {
      createTask.mutate({ title: g.title, plannedOn: day, roleId: g.roleId, priorityLetter: "A", priorityNumber: 1 });
    }
  };

  const drop = (d: string) => ({
    onDragOver: (e: React.DragEvent) => {
      if (e.dataTransfer.types.includes("text/task-id") || e.dataTransfer.types.includes(DRAG_COMPASS_MIME)) {
        e.preventDefault();
        (e.currentTarget as HTMLElement).classList.add("drop");
      }
    },
    onDragLeave: (e: React.DragEvent) => (e.currentTarget as HTMLElement).classList.remove("drop"),
    onDrop: (e: React.DragEvent) => {
      (e.currentTarget as HTMLElement).classList.remove("drop");
      const cg = e.dataTransfer.getData(DRAG_COMPASS_MIME);
      if (cg) { handleDropCompass(d, cg); return; }
      const id = e.dataTransfer.getData("text/task-id");
      if (id) handleDropTask(d, id);
    },
  });

  const submitQuickTask = (d: string) => {
    const v = newTitle.trim();
    if (!v) return;
    const nextNum = Math.max(0, ...allTasks.filter((t) => t.plannedOn === d && t.priorityLetter === "A").map((t) => t.priorityNumber ?? 0)) + 1;
    setNewTitle("");
    createTask.mutate({ title: v, plannedOn: d, priorityLetter: "A", priorityNumber: nextNum });
  };

  return (
      <section className={`card week${compact ? " compact" : ""}`} aria-label="주간">
        <div className="wk-row wk-head">
          <div />
          {days.map((d) => {
            const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
            return (
              <Link key={d} {...drop(d)} to="/w/$ws/day/$date" params={{ ws, date: d }} className={`wk-day${d === today ? " today" : ""}`}>
                <div><b className={d === today ? "wk-today-num" : undefined} style={d === today ? undefined : { color: dayColor(d) }} aria-current={d === today ? "date" : undefined}>{Number(d.slice(8))}</b> <span style={{ color: dayColor(d) }}>{WD_ALL[dow]}</span>{HOLIDAYS[d] ? <span className="hint"> {HOLIDAYS[d]!.name}</span> : null}</div>
                {compact ? pinned.filter((p) => p.day === dow).map((p) => <div key={p.id} className={`wk-pin${p.done ? " done" : ""}`} title={p.title}>{p.title}</div>) : null}
              </Link>
            );
          })}
        </div>
        {hasAllDay ? (
          <div className="wk-row wk-allday" aria-label="종일 일정">
            <div className="wk-allday-label">종일</div>
            {days.map((d) => (
              <div key={d} className="wk-allday-cell">
                {allDayOn(allEvs, d).map((e) => (
                  <Link key={`${e.id}-${e.startsAt}`} to="/w/$ws/day/$date" params={{ ws, date: d }} className="wk-allday-item" title={`${e.title} · 종일`}>
                    {e.title}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        ) : null}
        <div className="wk-row wk-body" style={{ height: hours.length * hourHeight }}>
          <div className="wk-axis">{hours.filter((h) => h % (compact || hourHeight < 32 ? 4 : 2) === 0).map((h) => <span key={h} className="tnum" style={{ top: y(h) }}>{h}</span>)}</div>
          {hours.map((h) => <div key={h} className="wk-hour" style={{ top: y(h) }} />)}
          {days.map((d) => (
            <WeekDay
              key={d}
              d={d}
              evs={evs}
              y={y}
              hUnit={hourHeight}
              hourStart={hourStart}
              hourEnd={hourEnd}
              ws={ws}
              isToday={d === today}
              nowY={d === today && nowAt !== null ? y(nowAt) : null}
              nowLabel={nowAt !== null ? fmtHm(nowAt) : ""}
              onOpenEvent={(event) => setEvModal({ date: d, event })}
              onNewEvent={(fromH, prefill) => {
                const s = Math.min(hourEnd - 0.5, fromH);
                setEvModal({ date: d, event: null, from: fmtHm(s), to: fmtHm(Math.min(hourEnd, s + 1)), ...prefill });
              }}
              allTasks={allTasks}
            />
          ))}
        </div>
        <div className="wk-row wk-prio">
          <div className="wk-prio-label">우선업무</div>
          {days.map((d) => {
            const t = allTasks.filter((x) => x.plannedOn === d).sort(sortTasks);
            const isAdding = addingDay === d;
            return (
              <ul key={d} className="wk-prio-list" {...drop(d)}>
                {t.slice(0, 8).map((x) => (
                  <li
                    key={x.id}
                    className={x.status === "done" || x.status === "cancelled" ? "closed" : ""}
                    draggable={x.status !== "done" && x.status !== "cancelled"}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/task-id", x.id);
                      e.dataTransfer.setData("application/x-accord-task-meta", JSON.stringify({ id: x.id, title: x.title, roleId: x.roleId ?? "" }));
                      e.dataTransfer.effectAllowed = "move";
                    }}
                  >
                    <button
                      type="button"
                      className="wk-mark-btn"
                      aria-label={`${x.title} 상태 ${STATUS_LABEL[x.status]} · 눌러서 바꾸기`}
                      title={STATUS_LABEL[x.status]}
                      onClick={() => updateTask.mutate({ id: x.id, version: x.version, status: NEXT_STATUS[x.status] ?? "open" })}
                    >
                      {mark(x)}
                    </button>
                    <span className="hint tnum">{x.priorityLetter}{x.priorityNumber}</span>
                    <span className="wk-t" title={x.title}>{x.title}</span>
                  </li>
                ))}
                {t.length > 8 ? <li><Link className="wk-more" to="/w/$ws/day/$date" params={{ ws, date: d }}>{`+${t.length - 8}건 더`}</Link></li> : null}
                {isAdding ? (
                  <li>
                    <form
                      className="wk-inline-add"
                      onSubmit={(e) => { e.preventDefault(); submitQuickTask(d); }}
                    >
                      <input
                        className="field"
                        autoFocus
                        value={newTitle}
                        placeholder="할 일 · Enter"
                        aria-label={`${d} 우선업무 추가`}
                        onChange={(e) => setNewTitle(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Escape") { setAddingDay(null); setNewTitle(""); } }}
                        onBlur={() => { if (!newTitle.trim()) setAddingDay(null); }}
                      />
                    </form>
                  </li>
                ) : (
                  <li>
                    <button
                      type="button"
                      className="wk-more wk-add-btn"
                      onClick={() => { setAddingDay(d); setNewTitle(""); }}
                    >
                      + 추가
                    </button>
                  </li>
                )}
              </ul>
            );
          })}
        </div>
        {evModal ? (
          <EventDialog
            ws={ws}
            date={evModal.date}
            roles={rolesQ.data}
            event={evModal.event}
            latest={evModal.event ? allEvs.find((x) => x.id === evModal.event?.id) : undefined}
            initialFrom={evModal.from}
            initialTo={evModal.to}
            initialTitle={evModal.title}
            initialRoleId={evModal.roleId}
            initialTaskId={evModal.taskId}
            onClose={() => setEvModal(null)}
          />
        ) : null}
      </section>
  );
}

function WeekDay({
  d,
  evs,
  y,
  hUnit,
  hourStart,
  hourEnd,
  ws,
  isToday,
  nowY = null,
  nowLabel = "",
  onOpenEvent,
  onNewEvent,
  allTasks,
}: {
  d: string;
  evs: CalEvent[];
  y: (h: number) => number;
  hUnit: number;
  hourStart: number;
  hourEnd: number;
  ws: string;
  isToday: boolean;
  nowY?: number | null;
  nowLabel?: string;
  onOpenEvent: (event: CalEvent) => void;
  onNewEvent: (fromHour: number, prefill?: { title?: string; roleId?: string; taskId?: string | null }) => void;
  allTasks: Task[];
}) {
  const navigate = useNavigate();
  const planRef = useRef<HTMLDivElement>(null);
  const blocks = evs.map((e) => ({ e, s: Math.max(hourStart, kstHours(e.startsAt, d)), f: Math.min(hourEnd, kstHours(e.endsAt, d)) })).filter((b) => b.f > b.s);
  const { show: blockLanes, more } = capLanes(blocks, lanes(blocks), 2);
  const openDay = () => void navigate({ to: "/w/$ws/day/$date", params: { ws, date: d } });

  return (
    <div className={`wk-col one${isToday ? " today" : ""}`}>
      <div
        ref={planRef}
        className="wk-plan"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest(".wk-block") || !planRef.current) return;
          const rect = planRef.current.getBoundingClientRect();
          const h = Math.floor(snapQuarter(e.clientY - rect.top, hUnit, hourStart, hourEnd));
          onNewEvent(h);
        }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes(DRAG_COMPASS_MIME) || e.dataTransfer.types.includes("application/x-accord-task-meta") || e.dataTransfer.types.includes("text/task-id")) {
            e.preventDefault();
            e.currentTarget.classList.add("drop");
          }
        }}
        onDragLeave={(e) => e.currentTarget.classList.remove("drop")}
        onDrop={(e) => {
          e.currentTarget.classList.remove("drop");
          if (!planRef.current) return;
          const rect = planRef.current.getBoundingClientRect();
          const h = Math.floor(snapQuarter(e.clientY - rect.top, hUnit, hourStart, hourEnd));
          const cg = e.dataTransfer.getData(DRAG_COMPASS_MIME);
          if (cg) {
            e.preventDefault();
            try {
              const g = JSON.parse(cg) as { title: string; roleId: string | null };
              onNewEvent(h, { title: g.title, roleId: g.roleId ?? "" });
            } catch {
              return; // 잘못된 드래그 데이터 무시
            }
            return;
          }
          const metaRaw = e.dataTransfer.getData("application/x-accord-task-meta");
          if (metaRaw) {
            e.preventDefault();
            try {
              const m = JSON.parse(metaRaw) as { id: string; title: string; roleId?: string };
              onNewEvent(h, { title: m.title, roleId: m.roleId ?? "", taskId: m.id });
            } catch {
              return; // 잘못된 드래그 데이터 무시
            }
            return;
          }
          const taskId = e.dataTransfer.getData("text/task-id");
          if (taskId) {
            const found = allTasks.find((t) => t.id === taskId);
            if (found) {
              e.preventDefault();
              onNewEvent(h, { title: found.title, roleId: found.roleId ?? "", taskId: found.id });
            }
          }
        }}
        title="빈 칸을 누르거나 목표·업무를 끌어 일정 추가"
      >
        {blocks.map(({ e, s, f }, i) => {
          const shown = blockLanes[i];
          if (shown === null) return null;
          const { lane, cols } = shown ?? { lane: 0, cols: 1 };
          return (
          <button key={`${e.id}-${e.startsAt}`} className="wk-block" style={{ top: y(s) + 1, height: Math.max(16, (f - s) * hUnit - 2), ...(cols > 1 ? { left: `${(lane * 100) / cols}%`, right: "auto", width: `calc(${100 / cols}% - 1px)` } : null) }} title={e.title}
            onClick={(ev) => { ev.stopPropagation(); onOpenEvent(e); }}>
            {e.recurrence ? <span aria-hidden="true">↻</span> : null}
            {e.title}
          </button>
          );
        })}
        {more.map((m) => (
          <button key={`more-${m.s}`} className="wk-block wk-fold" style={{ top: y(m.s) + 1, height: Math.max(16, (m.f - m.s) * hUnit - 2), left: "50%", right: "auto", width: "calc(50% - 1px)" }}
            title={m.items.map((i) => blocks[i]!.e.title).join("\n")} aria-label={`겹친 일정 ${m.items.length}개 더 · 이날 열기`} onClick={(ev) => { ev.stopPropagation(); openDay(); }}>
            +{m.items.length}
          </button>
        ))}
      </div>
      {nowY !== null ? <div className="wk-now" style={{ top: nowY }} role="img" aria-label={`지금 ${nowLabel}`} /> : null}
    </div>
  );
}
