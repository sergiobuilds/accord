// 예정일정·계획 블록 추가·수정·삭제 모달 (DAY·WEEK·MONTH 공용).
// 종일·반복·알림·장소·메모 및 "우선업무로 만들기" 전환을 지원한다.
import { useRef, useState } from "react";
import { ApiError } from "../lib/api";
import { fmtHm, kstHours, kstIso } from "../lib/dates";
import { useFocusTrap } from "../lib/focusTrap";
import { useCreateEvent, useCreateTask, useDeleteEvent, useUpdateEvent } from "../lib/queries";
import { RECURRENCE_LABEL, type CalEvent, type LifeRole, type Recurrence } from "../lib/types";
import { RoleSelect } from "./RoleSelect";
import { SharedWriteNotice } from "./SharedWriteNotice";

interface Props {
  ws: string;
  date: string;
  roles?: LifeRole[];
  event: CalEvent | null;
  latest?: CalEvent;
  initialFrom?: string;
  initialTo?: string;
  initialTitle?: string;
  initialRoleId?: string;
  initialTaskId?: string | null;
  onClose: () => void;
}

const ALARM_OPTS: [string, string][] = [
  ["", "알림 없음"],
  ["0", "정시"],
  ["5", "5분 전"],
  ["10", "10분 전"],
  ["15", "15분 전"],
  ["30", "30분 전"],
  ["60", "1시간 전"],
];

export function EventDialog({
  ws,
  date,
  roles,
  event,
  latest,
  initialFrom = "09:00",
  initialTo = "10:00",
  initialTitle = "",
  initialRoleId = "",
  initialTaskId = null,
  onClose,
}: Props) {
  const [overwrite, setOverwrite] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  useFocusTrap(box);
  const create = useCreateEvent(ws);
  const update = useUpdateEvent(ws);
  const del = useDeleteEvent(ws);
  const createTask = useCreateTask(ws);
  const [title, setTitle] = useState(event?.title ?? initialTitle);
  const [allDay, setAllDay] = useState(event?.allDay ?? false);
  const [from, setFrom] = useState(event ? fmtHm(Math.max(0, Math.min(23.75, kstHours(event.startsAt, date)))) : initialFrom);
  const [to, setTo] = useState(event ? fmtHm(Math.max(0.25, Math.min(24, kstHours(event.endsAt, date)))) : initialTo);
  const [roleId, setRoleId] = useState(event?.roleId ?? initialRoleId);
  const [location, setLocation] = useState(event?.location ?? "");
  const [note, setNote] = useState(event?.note ?? "");
  const [recurrence, setRecurrence] = useState<string>(event?.recurrence ?? "");
  const [recurrenceUntil, setRecurrenceUntil] = useState<string>(event?.recurrenceUntil ?? "");
  const [alarm, setAlarm] = useState<string>(event?.alarmMinutes != null ? String(event.alarmMinutes) : "");
  const [err, setErr] = useState<string | null>(null);
  const [converted, setConverted] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { setErr("무엇을 할지 적어 주세요."); return; }
    if (!allDay && to <= from) { setErr("끝 시각이 시작 시각보다 늦어야 해요."); return; }
    const startsAt = allDay ? kstIso(date, "00:00") : kstIso(date, from);
    const endsAt = allDay ? new Date(Date.parse(kstIso(date, "00:00")) + 86_400_000).toISOString() : kstIso(date, to);
    const rec = (recurrence || null) as Recurrence | null;
    const alarmMinutes = alarm === "" ? null : Number(alarm);
    const body = {
      title: title.trim(),
      startsAt,
      endsAt,
      roleId: roleId || null,
      location: location.trim(),
      note: note.trim(),
      allDay,
      recurrence: rec,
      recurrenceUntil: rec ? (recurrenceUntil || null) : null,
      alarmMinutes,
    };
    try {
      if (event) {
        await update.mutateAsync({ id: event.id, version: overwrite && latest ? latest.version : event.version, ...body });
      } else {
        await create.mutateAsync({
          ...body,
          kind: "block",
          ...(initialTaskId ? { taskId: initialTaskId } : {}),
        });
      }
      onClose();
    } catch (x) {
      const conflict = x instanceof ApiError && x.status === 409;
      if (conflict) setOverwrite(true);
      setErr(conflict ? "다른 곳에서 이 일정을 먼저 고쳤어요. 저장을 한 번 더 누르면 내 값으로 덮어써요." : "저장하지 못했어요.");
    }
  };

  const toTask = async () => {
    if (!title.trim()) return;
    try {
      await createTask.mutateAsync({
        title: title.trim(),
        plannedOn: date,
        priorityLetter: "A",
        priorityNumber: 1,
        roleId: roleId || null,
        description: note.trim(),
      });
      setConverted(true);
    } catch {
      setErr("우선업무로 만들지 못했어요.");
    }
  };

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form ref={box} className="dialog" role="dialog" aria-modal="true" aria-label={event ? "일정 고치기" : "일정 추가"} onSubmit={(e) => void save(e)} onKeyDown={(e) => e.key === "Escape" && onClose()}>
        <h2>{event ? "일정 고치기" : "일정 추가"}</h2>
        <SharedWriteNotice ws={ws} content="일정을" />
        <input className="field" autoFocus required placeholder="무엇을 할지" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="제목" />
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <label className="hint" style={{ display: "inline-flex", alignItems: "center", gap: 4, whiteSpace: "nowrap" }}>
            <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
            종일
          </label>
          {!allDay ? (
            <>
              <input className="field" type="time" step={300} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="시작" />
              <span className="hint">–</span>
              <input className="field" type="time" step={300} value={to} onChange={(e) => setTo(e.target.value)} aria-label="끝" />
            </>
          ) : null}
          <RoleSelect ws={ws} roles={roles} value={roleId} onChange={setRoleId} style={{ flex: 1 }} />
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <select className="field" style={{ flex: 1 }} value={recurrence} onChange={(e) => { setRecurrence(e.target.value); if (!e.target.value) setRecurrenceUntil(""); }} aria-label="반복">
            <option value="">반복 없음</option>
            {(Object.keys(RECURRENCE_LABEL) as Recurrence[]).map((k) => <option key={k} value={k}>{RECURRENCE_LABEL[k]}</option>)}
          </select>
          <select className="field" style={{ flex: 1 }} value={alarm} onChange={(e) => setAlarm(e.target.value)} aria-label="알림">
            {ALARM_OPTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        {recurrence ? (
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <span className="hint" style={{ whiteSpace: "nowrap" }}>반복 종료일</span>
            <input className="field" type="date" style={{ flex: 1 }} value={recurrenceUntil} onChange={(e) => setRecurrenceUntil(e.target.value)} aria-label="반복 종료일" />
            {recurrenceUntil ? <button type="button" className="btn btn-ghost" onClick={() => setRecurrenceUntil("")}>지우기</button> : null}
          </div>
        ) : null}
        <input className="field" placeholder="장소 (선택)" value={location} maxLength={200} onChange={(e) => setLocation(e.target.value)} aria-label="장소" />
        <textarea className="field" rows={2} placeholder="메모 (선택)" value={note} onChange={(e) => setNote(e.target.value)} aria-label="메모" />
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          {err ? <span className="error-text" role="alert" style={{ flexBasis: "100%" }}>{err}</span> : null}
          {event ? (
            <>
              <button type="button" className="btn btn-ghost btn-danger" onClick={async () => {
                if (confirm("이 일정을 지울까요?")) {
                  try {
                    await del.mutateAsync(event.id);
                    onClose();
                  } catch {
                    setErr("삭제하지 못했어요.");
                  }
                }
              }}>삭제</button>
              <button type="button" className="btn" disabled={converted || createTask.isPending} onClick={() => void toTask()}>
                {converted ? "우선업무에 추가됨" : "우선업무로 만들기"}
              </button>
            </>
          ) : null}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn btn-ghost" onClick={onClose}>닫기</button>
          <button className="btn btn-primary" disabled={!title.trim()}>저장</button>
        </div>
      </form>
    </div>
  );
}
