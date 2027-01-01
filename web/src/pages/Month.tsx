import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { RoleSelect } from "../components/RoleSelect";
import { SharedWriteNotice } from "../components/SharedWriteNotice";
import { addDays, fmtHm, kstHours, kstIso, monthGrid, todayKst } from "../lib/dates";
import { useFocusTrap } from "../lib/focusTrap";
import { HOLIDAYS } from "../lib/holidays";
import { lunarBadge } from "../lib/lunar";
import { useSettings } from "../lib/q-settings";
import { useCreateEvent, useCreateRecord, useCreateTask, useEventsRange, useRecordsRange, useRoles, useTasksRange } from "../lib/queries";
import { allDayOn, timedEvents } from "../lib/allday";
import type { LifeRole } from "../lib/types";
import { dayColor, mark, sortTasks } from "./Week";

const WD_SUN = ["일", "월", "화", "수", "목", "금", "토"];
const WD_MON = ["월", "화", "수", "목", "금", "토", "일"];
type Show = { tasks: boolean; events: boolean; records: boolean };

/** MONTH 장: 6주 달력. 칸마다 예정일정, 우선업무, 기록 + 음력(1일/15일) + 빠른 추가. */
export function MonthPage() {
  const { ws, date } = useParams({ from: "/w/$ws/month/$date" });
  const navigate = useNavigate();
  const settings = useSettings();
  const weekStartsOn = (settings.data?.weekStartsOn ?? 0) as 0 | 1;
  const WD = weekStartsOn === 1 ? WD_MON : WD_SUN;
  const { first, days, month } = monthGrid(date, weekStartsOn);
  const cells = Array.from({ length: days }, (_, i) => addDays(first, i));
  const last = cells[cells.length - 1]!;
  const today = todayKst();
  const from = new Date(`${first}T00:00:00+09:00`).toISOString();
  const to = new Date(`${addDays(last, 1)}T00:00:00+09:00`).toISOString();
  const tasks = useTasksRange(ws, first, last).data ?? [];
  const events = useEventsRange(ws, from, to).data ?? [];
  const records = useRecordsRange(ws, first, last).data ?? [];
  const rolesQ = useRoles(ws);
  const [quickDate, setQuickDate] = useState<string | null>(null);
  const [show, setShowState] = useState<Show>(() => {
    try { return { tasks: true, events: true, records: true, ...(JSON.parse(localStorage.getItem("accord.month.show") ?? "{}") as Partial<Show>) }; }
    catch { return { tasks: true, events: true, records: true }; }
  });
  const setShow = (s: Show) => { setShowState(s); localStorage.setItem("accord.month.show", JSON.stringify(s)); };
  const [y, m] = [Number(month.slice(0, 4)), Number(month.slice(5, 7))];
  const go = (d: string) => void navigate({ to: "/w/$ws/month/$date", params: { ws, date: d } });
  const thisMonth = today.slice(0, 7) === month;

  return (
    <>
      <header className="page-head">
        <h1 className="page-title" style={{ fontSize: "var(--fs-26, 24px)" }}>{`${y}년 ${m}월`}</h1>
        <span className="page-sub">{thisMonth ? "이번 달" : month < today.slice(0, 7) ? "지난 달" : "다가올 달"}</span>
        <div className="day-nav">
          <button className="nav-btn" aria-label="지난달" onClick={() => go(`${addDays(`${month}-01`, -1).slice(0, 7)}-01`)}>‹</button>
          <button className="nav-btn wide" onClick={() => go(today)} disabled={thisMonth}>이번 달</button>
          <button className="nav-btn" aria-label="다음 달" onClick={() => go(`${addDays(`${month}-01`, 32).slice(0, 7)}-01`)}>›</button>
        </div>
        <div className="head-right">
          <div style={{ display: "flex", gap: 4 }}>
            {([["tasks", "우선업무"], ["events", "일정"], ["records", "기록"]] as const).map(([k, l]) => (
              <button key={k} className="toggle-pill" aria-pressed={show[k]} onClick={() => setShow({ ...show, [k]: !show[k] })}>{l}</button>
            ))}
          </div>
        </div>
      </header>
      <section className="card month" aria-label={`${y}년 ${m}월`}>
        <div className="mo-wd">{WD.map((w) => <span key={w} style={{ color: w === "일" ? "var(--sunday)" : w === "토" ? "var(--saturday)" : undefined }}>{w}</span>)}</div>
        <div className="mo-grid">
          {cells.map((d) => {
            const inMonth = d.startsWith(month);
            const dt = tasks.filter((t) => t.plannedOn === d).sort(sortTasks);
            const de = timedEvents(events).filter((e) => kstDate(e.startsAt) === d).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
            const dad = allDayOn(events, d);
            const dr = records.filter((r) => r.recordedOn === d);
            const items = [
              ...(show.events ? dad.map((e) => ({ k: `${e.id}-${e.startsAt}-${d}`, el: <><span className="mono hint">종일</span><span>{e.title}</span></> })) : []),
              ...(show.events ? de.map((e) => ({ k: `${e.id}-${e.startsAt}`, el: <><span className="mono hint">{fmtHm(kstHours(e.startsAt, d))}</span><span>{e.title}</span></> })) : []),
              ...(show.tasks ? dt.map((t) => ({ k: t.id, el: <><span className="wk-mark">{mark(t)}</span><span className={t.status === "done" || t.status === "cancelled" ? "hint" : ""}>{t.title}</span></> })) : []),
              ...(show.records ? dr.map((r) => ({ k: r.id, el: <><span className="hint">✎</span><span className="hint">{r.title}</span></> })) : []),
            ];
            const hol = HOLIDAYS[d];
            const lunar = lunarBadge(d);
            return (
              <Link key={d} to="/w/$ws/day/$date" params={{ ws, date: d }} className={`mo-cell${inMonth ? "" : " out"}${d === today ? " today" : ""}`}>
                <div className="mo-cell-head">
                  <b className={d === today ? "mo-today" : ""} style={d === today ? undefined : { color: dayColor(d) }}>{d.endsWith("-01") ? `${Number(d.slice(5, 7))}.1` : Number(d.slice(8))}</b>
                  {lunar ? <span className="hint mo-lunar">{lunar}</span> : null}
                  {hol ? <span className="hint" style={{ color: hol.off ? "var(--sunday)" : undefined }}>{hol.name}</span> : null}
                  {dt.length ? <span className="mo-stat tnum">{dt.filter((t) => t.status === "done").length}/{dt.length}</span> : null}
                  <button
                    type="button"
                    className="mo-add-btn"
                    aria-label={`${d} 빠른 추가`}
                    title="이 날에 추가"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setQuickDate(d);
                    }}
                  >
                    +
                  </button>
                </div>
                <ul className="mo-items">
                  {items.slice(0, 4).map((x) => <li key={x.k}>{x.el}</li>)}
                  {items.length > 4 ? <li className="hint">{`+${items.length - 4}건 더`}</li> : null}
                </ul>
              </Link>
            );
          })}
        </div>
      </section>
      {quickDate ? (
        <MonthQuickAdd
          ws={ws}
          date={quickDate}
          roles={rolesQ.data}
          onClose={() => setQuickDate(null)}
        />
      ) : null}
    </>
  );
}

function MonthQuickAdd({ ws, date, roles, onClose }: { ws: string; date: string; roles?: LifeRole[]; onClose: () => void }) {
  const box = useRef<HTMLFormElement>(null);
  useFocusTrap(box);
  const createTask = useCreateTask(ws);
  const createEvent = useCreateEvent(ws);
  const createRecord = useCreateRecord(ws);
  const [kind, setKind] = useState<"task" | "event" | "record">("task");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [from, setFrom] = useState("09:00");
  const [to, setTo] = useState("10:00");
  const [roleId, setRoleId] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = title.trim();
    if (!v) return;
    setErr(null);
    try {
      if (kind === "task") {
        await createTask.mutateAsync({ title: v, plannedOn: date, priorityLetter: "A", priorityNumber: 1, roleId: roleId || null });
      } else if (kind === "event") {
        if (to <= from) { setErr("끝 시각이 시작 시각보다 늦어야 해요."); return; }
        await createEvent.mutateAsync({ title: v, startsAt: kstIso(date, from), endsAt: kstIso(date, to), roleId: roleId || null, kind: "block" });
      } else {
        await createRecord.mutateAsync({ title: v, body: body.trim(), recordedOn: date, groupId: null });
      }
      onClose();
    } catch {
      setErr("저장하지 못했어요.");
    }
  };

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form ref={box} className="dialog" role="dialog" aria-modal="true" aria-label={`${date} 추가`} onSubmit={(e) => void submit(e)} onKeyDown={(e) => e.key === "Escape" && onClose()}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <h2 style={{ marginRight: "auto" }}>{`${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일 추가`}</h2>
          <div className="seg">
            <button type="button" aria-pressed={kind === "task"} onClick={() => setKind("task")}>우선업무</button>
            <button type="button" aria-pressed={kind === "event"} onClick={() => setKind("event")}>예정일정</button>
            <button type="button" aria-pressed={kind === "record"} onClick={() => setKind("record")}>기록</button>
          </div>
        </div>
        <SharedWriteNotice ws={ws} content={kind === "task" ? "우선업무를" : kind === "event" ? "일정을" : "기록을"} />
        <input className="field" autoFocus required placeholder={kind === "task" ? "우선업무 내용" : kind === "event" ? "무엇을 할지" : "기록 제목"} value={title} onChange={(e) => setTitle(e.target.value)} aria-label="제목" />
        {kind === "record" ? (
          <textarea className="field" rows={3} placeholder="기록 내용 (선택)" value={body} onChange={(e) => setBody(e.target.value)} aria-label="내용" />
        ) : (
          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            {kind === "event" ? (
              <>
                <input className="field" type="time" step={300} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="시작" />
                <span className="hint">–</span>
                <input className="field" type="time" step={300} value={to} onChange={(e) => setTo(e.target.value)} aria-label="끝" />
              </>
            ) : null}
            <RoleSelect ws={ws} roles={roles} value={roleId} onChange={setRoleId} style={{ flex: 1 }} />
          </div>
        )}
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          {err ? <span className="error-text" role="alert">{err}</span> : null}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn btn-ghost" onClick={onClose}>닫기</button>
          <button className="btn btn-primary" disabled={!title.trim()}>추가</button>
        </div>
      </form>
    </div>
  );
}

function kstDate(iso: string) {
  return new Date(Date.parse(iso) + 9 * 3_600_000).toISOString().slice(0, 10);
}
