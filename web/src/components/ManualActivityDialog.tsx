// 수동 실제 시간 기록 추가·수정·삭제 모달 (`source = 'manual'`).
import { useRef, useState } from "react";
import { SharedWriteNotice } from "./SharedWriteNotice";
import { CATEGORY_NAME, type Category } from "../lib/activity";
import { ApiError } from "../lib/api";
import { fmtHm, kstHours, kstIso } from "../lib/dates";
import { useFocusTrap } from "../lib/focusTrap";
import {
  useCreateActivity, useDeleteActivity, useOpenProjectTasks, useUpdateActivity,
  type AttributedActivity,
} from "../lib/q-time";
import { useProjects, useRoles } from "../lib/queries";
import { attributionBody } from "../lib/time";

interface Props {
  ws: string;
  date: string;
  activity: AttributedActivity | null;
  initialFrom?: string;
  initialTo?: string;
  onClose: () => void;
}

const kstDateOf = (iso: string, fallback: string) =>
  new Date(Date.parse(iso) + 9 * 3600_000).toISOString().slice(0, 10) || fallback;

export function ManualActivityDialog({ ws, date, activity, initialFrom = "09:00", initialTo = "10:00", onClose }: Props) {
  const box = useRef<HTMLFormElement>(null);
  useFocusTrap(box);
  const roles = useRoles(ws);
  const projects = useProjects(ws);
  const create = useCreateActivity(ws);
  const update = useUpdateActivity(ws);
  const del = useDeleteActivity(ws);

  const initialDate = activity ? kstDateOf(activity.startedAt, date) : date;
  const clampHm = (iso: string, d: string) => {
    const h = Math.max(0, Math.min(23 + 59 / 60, kstHours(iso, d)));
    return fmtHm(h);
  };

  const [day, setDay] = useState(initialDate);
  const [from, setFrom] = useState(activity ? clampHm(activity.startedAt, initialDate) : initialFrom);
  const [to, setTo] = useState(activity ? clampHm(activity.endedAt, initialDate) : initialTo);
  const [app, setApp] = useState(activity?.app ?? "");
  const [detail, setDetail] = useState(activity?.detail ?? "");
  const [category, setCategory] = useState<Category>(activity?.category ?? "focus");
  const [personal, setPersonal] = useState(activity?.attribution === "personal");
  const [roleId, setRoleId] = useState(activity?.roleId ?? "");
  const [projectId, setProjectId] = useState(activity?.projectId ?? "");
  const [taskId, setTaskId] = useState(activity?.taskId ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [overwrite, setOverwrite] = useState(false);

  const tasks = useOpenProjectTasks(ws, personal ? null : projectId || null);
  const busy = create.isPending || update.isPending || del.isPending;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!app.trim()) { setErr("한 일 이름을 써 주세요."); return; }
    if (to <= from) { setErr("끝 시각이 시작 시각보다 늦어야 해요."); return; }
    const startedAt = kstIso(day, from);
    const endedAt = kstIso(day, to);
    try {
      if (activity) {
        const attrPatch = personal
          ? { attribution: "personal" as const }
          : {
              ...attributionBody({ roleId: roleId || null, projectId: projectId || null, taskId: taskId || null }),
              attribution: (roleId || projectId || taskId ? "confirmed" : "none") as "confirmed" | "none",
            };
        await update.mutateAsync({
          id: activity.id,
          version: overwrite ? activity.version + 1 : activity.version,
          startedAt,
          endedAt,
          app: app.trim(),
          detail: detail.trim(),
          category,
          ...attrPatch,
        });
      } else {
        await create.mutateAsync({
          startedAt,
          endedAt,
          app: app.trim(),
          detail: detail.trim() || undefined,
          category,
          roleId: personal ? null : roleId || null,
          projectId: personal ? null : projectId || null,
          taskId: personal ? null : taskId || null,
          attribution: personal ? "personal" : roleId || projectId || taskId ? "confirmed" : undefined,
        });
      }
      onClose();
    } catch (ex) {
      if (ex instanceof ApiError && ex.status === 409) {
        setOverwrite(true);
        setErr("다른 곳에서 먼저 바뀌었어요. 저장을 한 번 더 누르거나 닫고 다시 열어 주세요.");
      } else {
        setErr(ex instanceof ApiError ? ex.message : "저장하지 못했어요.");
      }
    }
  };

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form ref={box} className="dialog" role="dialog" aria-modal="true" aria-label={activity ? "실제 기록 고치기" : "실제 기록 추가"} onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && onClose()}>
        <h2>{activity ? "실제 기록 고치기" : "실제 기록 추가"}</h2>
        <SharedWriteNotice ws={ws} content="실제 시간 기록을" />
        <input className="field" autoFocus required maxLength={120} placeholder="무엇을 했나요? (예: 스폰서 계약 검토, 코드 리뷰)" value={app} onChange={(e) => setApp(e.target.value)} aria-label="한 일" />
        <input className="field" maxLength={500} placeholder="메모 (선택)" value={detail} onChange={(e) => setDetail(e.target.value)} aria-label="메모" />
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <input className="field" type="date" value={day} onChange={(e) => setDay(e.target.value)} aria-label="날짜" />
          <input className="field" type="time" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="시작 시각" />
          <span className="hint">–</span>
          <input className="field" type="time" value={to} onChange={(e) => setTo(e.target.value)} aria-label="끝 시각" />
          <select className="field" value={category} onChange={(e) => setCategory(e.target.value as Category)} aria-label="분류">
            {(Object.keys(CATEGORY_NAME) as Category[]).map((c) => <option key={c} value={c}>{CATEGORY_NAME[c]}</option>)}
          </select>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "var(--fs-12)" }}>
          <input type="checkbox" checked={personal} onChange={(e) => setPersonal(e.target.checked)} />
          개인 시간 (시간 합계·프로젝트 합계에서 빼기)
        </label>
        {!personal ? (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <select className="field" style={{ flex: 1 }} value={roleId} onChange={(e) => setRoleId(e.target.value)} aria-label="역할">
              <option value="">{projectId || taskId ? "프로젝트·작업에서 채움" : "역할 없음"}</option>
              {(roles.data ?? []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            <select className="field" style={{ flex: 1 }} value={projectId} onChange={(e) => { setProjectId(e.target.value); setTaskId(""); }} aria-label="프로젝트">
              <option value="">프로젝트 없음</option>
              {(projects.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.key} {p.name}</option>)}
            </select>
            <select className="field" style={{ flex: 1 }} value={taskId} disabled={!projectId} onChange={(e) => setTaskId(e.target.value)} aria-label="작업">
              <option value="">{projectId ? "작업 없음" : "프로젝트 먼저 고르기"}</option>
              {(tasks.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          </div>
        ) : null}
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          {err ? <span className="error-text" role="alert">{err}</span> : null}
          {activity ? (
            <button type="button" className="btn btn-ghost btn-danger" disabled={busy} onClick={async () => {
              if (!window.confirm("이 실제 기록을 지울까요?")) return;
              try { await del.mutateAsync(activity.id); onClose(); } catch { setErr("지우지 못했어요."); }
            }}>삭제</button>
          ) : null}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn btn-ghost" onClick={onClose}>닫기</button>
          <button className="btn btn-primary" disabled={busy || !app.trim()}>저장</button>
        </div>
      </form>
    </div>
  );
}
