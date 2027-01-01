import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { addDays, fmtDuration, md, todayKst, weekNumber, weekStart } from "../lib/dates";
import { useCompass, useCompassReview, useCreateTask, useGoals, useProjects, useRoles, useWsCall } from "../lib/queries";
import { roleColor, ROLE_TONES } from "../lib/roles";
import type { CompassGoal, CompassReviewRow, CompassWeek, LifeRole, Project } from "../lib/types";
import { ColorPick } from "./Mission";
import { DRAG_COMPASS_MIME, WeekBoard, useCompassPins } from "./Week";

const WD = ["일", "월", "화", "수", "목", "금", "토"];

/** WEEKLY FOCUS: 역할마다 이번 주 가장 중요한 일. */
export function CompassPage() {
  const { ws, date } = useParams({ from: "/w/$ws/compass/$date" });
  const { mode = "plan" } = useSearch({ from: "/w/$ws/compass/$date" });
  const navigate = useNavigate();
  const createTask = useCreateTask(ws);
  const call = useWsCall(ws);
  const start = weekStart(date, 0);
  const today = todayKst();
  const thisWeek = weekStart(today, 0);
  const go = (d: string, m = mode) => void navigate({ to: "/w/$ws/compass/$date", params: { ws, date: d }, search: { mode: m } });
  const rel = start === thisWeek ? "이번 주" : start === addDays(thisWeek, -7) ? "지난주" : start === addDays(thisWeek, 7) ? "다음 주" : "";
  const pinned = useCompassPins(ws, start);

  const handleDropCompass = (day: string, g: { id: string; title: string; roleId: string | null; version: number }) => {
    const dow = new Date(`${day}T00:00:00Z`).getUTCDay();
    createTask.mutate({ title: g.title, plannedOn: day, roleId: g.roleId, priorityLetter: "A", priorityNumber: 1 });
    call.mutate({ method: "PATCH", path: `/compass-goals/${g.id}`, body: { version: g.version, day: dow } });
  };

  return (
    <>
      <header className="page-head">
        <h1 className="page-title" style={{ fontSize: "var(--fs-34)" }}>주간 계획</h1>
        <span className="page-sub">역할마다 이번 주에 해야 할 가장 중요한 일은 무엇인가요?</span>
        <div className="head-right">
          <div className="seg">
            <button aria-pressed={mode === "plan"} onClick={() => go(date, "plan")}>계획</button>
            <button aria-pressed={mode === "review"} onClick={() => go(date, "review")}>돌아보기</button>
          </div>
          <span>{mode === "plan" ? "목표를 오른쪽 주간 판에 끌어 놓거나 요일을 고르면 DAY와 연동돼요" : "점수 없이 사실만 모았어요 · 다음 주로 이어 갈 것은 직접 골라요"}</span>
        </div>
      </header>
      <div className="cp-grid">
        <CompassSide ws={ws} start={start} rel={rel} mode={mode} onWeek={(d) => go(d)} />
        {mode === "plan" ? <WeekBoard ws={ws} start={start} compact pinned={pinned} onDropCompassGoal={handleDropCompass} /> : <Review ws={ws} start={start} />}
      </div>
    </>
  );
}

export function CompassSide({ ws, start, rel, mode: _mode = "plan", onWeek, embedded = false, onClose }: { ws: string; start: string; rel: string; mode?: string; onWeek: (d: string) => void; embedded?: boolean; onClose?: () => void }) {
  const q = useCompass(ws, start);
  const c = q.data;
  const roles = useRoles(ws).data ?? [];
  const goals = useGoals(ws, "active").data ?? [];
  const projects = useProjects(ws).data ?? [];
  const call = useWsCall(ws);
  const [open, setOpen] = useState(false);
  const [addingRole, setAddingRole] = useState<string | null>(null);
  const [creatingRole, setCreatingRole] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleColor, setNewRoleColor] = useState(ROLE_TONES[0]!.id);
  const firstRoleRef = useRef<HTMLDivElement>(null);
  const wn = weekNumber(start);
  const put = (body: Partial<CompassWeek>) => c && call.mutate({ method: "PUT", path: `/compass/${start}`, body: { version: c.version, ...body } });

  const createRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = newRoleName.trim();
    if (!v) return;
    await call.mutateAsync({ method: "POST", path: "/roles", body: { name: v, color: newRoleColor } });
    setNewRoleName("");
    setCreatingRole(false);
  };

  return (
    <section className={`${embedded ? "cp-bookmark" : "card cp-side"}`} aria-label="주간 기준">
      {embedded && onClose ? (
        <div className="cp-bookmark-head">
          <b>주간 기준</b>
          <button type="button" className="btn-link" onClick={onClose} aria-label="주간 기준 접기">접기</button>
        </div>
      ) : null}
      <div className="cp-week">
        <button className="nav-btn" aria-label="지난주" onClick={() => onWeek(addDays(start, -7))}>‹</button>
        <div><b>{`${md(start)} – ${Number(addDays(start, 6).slice(8))}일`}</b><span className="hint">{`${rel ? `${rel} · ` : ""}${wn.week}주`}</span></div>
        <button className="nav-btn" aria-label="다음 주" onClick={() => onWeek(addDays(start, 7))}>›</button>
      </div>
      <div className="cp-body">
      {c && !embedded ? (
        <div className="cp-last">
          <div style={{ display: "flex", justifyContent: "space-between" }}><b>지난주 사실</b><button className="btn-link" onClick={() => setOpen(!open)}>{open ? "접기 ›" : "펼치기 ›"}</button></div>
          <span className="hint">{`계획 ${fmtDuration(c.lastWeek.plannedHours)} · 완료 ${c.lastWeek.doneTasks}/${c.lastWeek.totalTasks}`}</span>
          {open ? (
            <div className="cp-last-detail">
              <span className="hint">넘어온 목표 {c.lastWeek.carried}개{c.lastWeek.activeProjectCount != null ? ` · 진행 중 프로젝트 ${c.lastWeek.activeProjectCount}개` : ""}</span>
              {c.lastWeek.unfinishedTitles?.length ? (
                <ul className="cp-last-list">
                  {c.lastWeek.unfinishedTitles.map((t, idx) => <li key={`${t}-${idx}`} className="hint">• {t}</li>)}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
      <h3 className="cp-h">이번 주 한 줄</h3>
      {c ? (
        <div className="cp-focus-line">
          <SaveInput value={c.sawMental} onSave={(v) => put({ sawMental: v })} placeholder="이번 주 가장 중요한 한 가지" label="이번 주 한 줄" />
        </div>
      ) : null}
      <h3 className="cp-h">역할과 목표</h3>
      {roles.length === 0 ? (
        <div className="cp-empty-roles">
          <p className="hint" style={{ margin: 0 }}>아직 등록된 역할이 없어요. 역할(예: 개발자, 건강관리자)을 만들면 이번 주 핵심 목표를 정리할 수 있어요.</p>
          {creatingRole ? (
            <form className="cp-new-role" onSubmit={(e) => void createRole(e)} onKeyDown={(e) => e.key === "Escape" && setCreatingRole(false)}>
              <input className="field" autoFocus required placeholder="역할 이름 (예: 창업가)" aria-label="새 역할 이름" value={newRoleName} onChange={(e) => setNewRoleName(e.target.value)} />
              <ColorPick value={newRoleColor} onChange={setNewRoleColor} />
              <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-ghost" onClick={() => setCreatingRole(false)}>취소</button>
                <button className="btn btn-primary" disabled={!newRoleName.trim() || call.isPending}>만들기</button>
              </div>
            </form>
          ) : (
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button type="button" className="btn btn-primary" onClick={() => setCreatingRole(true)}>+ 첫 역할 만들기</button>
              <Link className="btn-link" to="/w/$ws/mission" params={{ ws }} search={{ tab: "roles" }}>원칙 · 역할 ›</Link>
            </div>
          )}
        </div>
      ) : (
        roles.map((r, i) => (
          <div key={r.id} ref={i === 0 ? firstRoleRef : undefined}>
            <RoleGoals ws={ws} start={start} role={r} items={(c?.goals ?? []).filter((g) => g.roleId === r.id)} goals={goals} projects={projects} adding={addingRole === r.id} setAdding={(b) => setAddingRole(b ? r.id : null)} />
          </div>
        ))
      )}
      </div>
      <div className="cp-foot">
        <Link className="btn btn-square" to="/w/$ws/mission" params={{ ws }} search={{ tab: "roles" }} aria-label="역할 설정" title="역할 설정">
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" /></svg>
        </Link>
        <button className="btn" onClick={() => call.mutate({ method: "POST", path: `/compass/${start}/copy-last` })}>지난주 복사</button>
        <button
          className="btn btn-square"
          style={{ marginLeft: "auto" }}
          aria-label={roles.length ? "목표 추가" : "첫 역할 만들기"}
          title={roles.length ? "목표 추가" : "첫 역할 만들기"}
          onClick={() => {
            if (!roles.length) {
              setCreatingRole(true);
            } else {
              setAddingRole(roles[0]!.id);
              firstRoleRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
            }
          }}
        >
          +
        </button>
        {call.isError ? <span className="error-text">저장하지 못했어요</span> : null}
      </div>
    </section>
  );
}

function SaveInput({ value, onSave, placeholder, label }: { value: string; onSave: (v: string) => void; placeholder?: string; label?: string }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return <input className="field cp-input" value={v} placeholder={placeholder} aria-label={label ?? placeholder} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onSave(v)} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />;
}

function RoleGoals({ ws, start, role, items, goals, projects, adding, setAdding }: {
  ws: string;
  start: string;
  role: LifeRole;
  items: CompassGoal[];
  goals: { id: string; title: string; roleIds: string[] }[];
  projects: Project[];
  adding: boolean;
  setAdding: (b: boolean) => void;
}) {
  const call = useWsCall(ws);
  const createTask = useCreateTask(ws);
  const [title, setTitle] = useState("");
  const [sentIds, setSentIds] = useState<Set<string>>(() => new Set());
  const mine = goals.filter((g) => g.roleIds.includes(role.id));
  const today = todayKst();

  const sendToday = async (g: CompassGoal) => {
    await createTask.mutateAsync({ title: g.title, plannedOn: today, roleId: g.roleId, priorityLetter: "A", priorityNumber: 1 });
    setSentIds((prev) => new Set(prev).add(g.id));
  };

  return (
    <div className="cp-role">
      <div className="cp-role-name">{role.name}
        <button className="btn-link cp-role-add" style={{ marginLeft: "auto" }} aria-label={`${role.name} 목표 추가`} onClick={() => setAdding(true)}>+</button>
      </div>
      {items.map((g) => {
        const sent = sentIds.has(g.id);
        return (
          <div
            key={g.id}
            className={`cp-goal${g.done ? " closed" : ""}`}
            draggable={!g.done}
            onDragStart={(e) => {
              e.dataTransfer.setData(DRAG_COMPASS_MIME, JSON.stringify({ id: g.id, title: g.title, roleId: g.roleId, version: g.version }));
              e.dataTransfer.effectAllowed = "copy";
            }}
            title="오른쪽 주간 판 날짜·시간으로 끌어 배치하세요"
          >
            <input type="checkbox" checked={g.done} aria-label="끝냄" onChange={(e) => call.mutate({ method: "PATCH", path: `/compass-goals/${g.id}`, body: { version: g.version, done: e.target.checked } })} />
            <div className="cp-goal-text">
              <span>{g.title}</span>
              <div className="cp-goal-links">
                {!mine.length && !g.goalId ? (
                  <Link className="cp-link" to="/w/$ws/goals" params={{ ws }} title={`목표설정에서 목표에 「${role.name}」 역할을 붙이면 여기서 연결할 수 있어요.`}>목표 없음</Link>
                ) : <select className="cp-link" value={g.goalId ?? ""} aria-label="연결 목표" onChange={(e) => call.mutate({ method: "PATCH", path: `/compass-goals/${g.id}`, body: { version: g.version, goalId: e.target.value || null } })}>
                  <option value="">{mine.length ? "목표 ▾" : "목표 없음"}</option>
                  {mine.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
                </select>}
                {projects.length ? (
                  <select className="cp-link" value={g.projectId ?? ""} aria-label="연결 프로젝트" onChange={(e) => call.mutate({ method: "PATCH", path: `/compass-goals/${g.id}`, body: { version: g.version, projectId: e.target.value || null } })}>
                    <option value="">프로젝트 ▾</option>
                    {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                ) : null}
                {!g.done ? (
                  <button type="button" className="btn-link cp-to-today" disabled={sent} onClick={() => void sendToday(g)}>
                    {sent ? "담김" : "→ 오늘"}
                  </button>
                ) : null}
              </div>
            </div>
            <select className="cp-day" value={g.day ?? ""} aria-label="요일" onChange={(e) => call.mutate({ method: "PATCH", path: `/compass-goals/${g.id}`, body: { version: g.version, day: e.target.value === "" ? null : Number(e.target.value) } })}>
              <option value="">요일 ▾</option>
              {WD.map((w, i) => <option key={w} value={i}>{w}</option>)}
            </select>
            <button className="btn-link danger cp-del" aria-label="지우기" onClick={() => call.mutate({ method: "DELETE", path: `/compass-goals/${g.id}` })}>✕</button>
          </div>
        );
      })}
      {adding ? (
        <form onSubmit={(e) => { e.preventDefault(); if (title.trim()) call.mutate({ method: "POST", path: `/compass/${start}/goals`, body: { title: title.trim(), roleId: role.id } }, { onSuccess: () => { setTitle(""); setAdding(false); } }); }}>
          <input className="field cp-input" autoFocus value={title} aria-label={`${role.name} 이번 주 목표`} placeholder="이번 주 이 역할의 가장 중요한 일" onChange={(e) => setTitle(e.target.value)} onBlur={() => !title && setAdding(false)} onKeyDown={(e) => e.key === "Escape" && setAdding(false)} />
        </form>
      ) : items.length === 0 ? <span className="hint" style={{ paddingLeft: 14 }}>아직 없음</span> : null}
    </div>
  );
}

function Review({ ws, start }: { ws: string; start: string }) {
  const c = useCompass(ws, start).data;
  const raw = useCompassReview(ws, start, true).data;
  const rows: CompassReviewRow[] = Array.isArray(raw) ? raw : raw?.roles ?? [];
  const roles = useRoles(ws, true).data ?? [];
  const call = useWsCall(ws);
  const [pick, setPick] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState("");
  const longGoals = useGoals(ws, "active").data ?? [];
  const ended = addDays(start, 7) <= todayKst();
  const open = (c?.goals ?? []).filter((g) => !g.done);
  const next = useCompass(ws, addDays(start, 7)).data;
  const carried = new Set((next?.goals ?? []).map((g) => `${g.roleId ?? ""}|${g.title}`));
  const isCarried = (g: { roleId?: string | null; title: string }) => carried.has(`${g.roleId ?? ""}|${g.title}`);
  const sum = rows.reduce((a, r) => ({ p: a.p + r.plannedHours, f: a.f + (r.focusMinutes ?? 0), d: a.d + r.doneTasks, t: a.t + r.totalTasks }), { p: 0, f: 0, d: 0, t: 0 });
  const maxActual = Math.max(1, ...rows.map((r) => r.focusMinutes ?? 0));
  return (
    <div className="rec-right">
      <section className="card">
        <div className="cp-table cp-thead hint"><span>역할</span><span>이번 주 목표</span><span>계획</span><span>실제</span><span>끝낸 일</span></div>
        {rows.map((r) => {
          const role = roles.find((x) => x.id === r.roleId);
          const color = roleColor(role);
          const f = r.focusMinutes ?? 0;
          return (
            <div key={r.roleId} className="cp-table">
              <span><span className="role-dot" style={{ background: color }} /> <b>{role?.name}</b></span>
              <span className="cp-goals">
                {r.goals.length ? <>
                  <span className="cp-goal-head">{longGoals.find((x) => r.goals.some((g) => g.goalId === x.id))?.title ?? r.goals[0]?.title}</span>
                  <span className="cp-goal-steps">{r.goals.map((g) => <span key={g.id}><b className={!g.done && ended ? "danger" : undefined}>{g.done ? "✓" : ended ? "✕" : "•"}</b> {g.title}</span>)}</span>
                </> : <span className="hint">목표 없음</span>}
              </span>
              <span className="tnum hint">{fmtH(r.plannedHours)}</span>
              <span className="cp-actual tnum"><span className="cp-track"><i style={{ width: `${Math.round((f / maxActual) * 100)}%`, background: color }} /></span>{fmtH(f / 60)}</span>
              <span className="tnum">{r.doneTasks}/{r.totalTasks}</span>
            </div>
          );
        })}
        <div className="cp-table cp-sum"><b>합계</b><span className="hint">{`${rows.length}개 역할`}</span><b className="tnum">{fmtH(sum.p)}</b><b className="tnum">{fmtH(sum.f / 60)}</b><b className="tnum">{`${sum.d}/${sum.t}`}</b></div>
      </section>
      <div className="ms-two">
        <section className="card">
          <div className="card-head"><span>다음 주로 이어 갈 목표</span><span className="hint" style={{ whiteSpace: "nowrap" }}>{`${pick.size}개 고름`}</span></div>
          {open.map((g) => (
            <label key={g.id} className="carry-item" style={{ padding: "7px 12px" }}>
              <input type="checkbox" checked={pick.has(g.id) || isCarried(g)} disabled={isCarried(g)} onChange={(e) => { const n = new Set(pick); if (e.target.checked) n.add(g.id); else n.delete(g.id); setPick(n); }} />
              <span className="role-dot" style={{ background: roleColor(roles.find((r) => r.id === g.roleId)) }} />{g.title}
              {isCarried(g) ? <span className="hint" style={{ marginLeft: "auto", whiteSpace: "nowrap" }}>다음 주에 있음</span> : null}
            </label>
          ))}
          {open.length === 0 ? <div className="empty">이번 주 목표를 모두 끝냈어요.</div> : null}
          <div style={{ padding: 12, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <button className="btn btn-primary" style={{ whiteSpace: "nowrap" }} disabled={!pick.size} onClick={() => { const n = pick.size; call.mutate({ method: "POST", path: `/compass/${start}/carry`, body: { ids: [...pick] } }, { onSuccess: () => { setPick(new Set()); setMsg(`${n}개를 다음 주 목표에 넣었어요.`); } }); }}>고른 것을 다음 주 목표로</button>
            <span className="hint" role="status">{msg}</span>
          </div>
        </section>
        <section className="card">
          <div className="card-head">이번 주 한 줄</div>
          {c ? <ReflectBox value={c.reflection} onSave={(v) => call.mutate({ method: "PUT", path: `/compass/${start}`, body: { version: c.version, reflection: v } })} /> : null}
          <div className="hint" style={{ padding: "0 12px 12px" }}>이 주 주간 기준과 기록 · 주간 돌아보기에 남겨요</div>
        </section>
      </div>
    </div>
  );
}

function ReflectBox({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return <textarea className="cp-lined" value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onSave(v)} placeholder="이번 주에 알게 된 것 한 줄" aria-label="이번 주 한 줄" />;
}

/** 돌아보기 표의 짧은 시간 표기(시안: 8h, 6h 10m). */
function fmtH(h: number): string {
  const m = Math.round(h * 60);
  return m % 60 ? fmtHM(h) : `${m / 60}h`;
}
function fmtHM(h: number): string {
  const m = Math.round(h * 60);
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}
