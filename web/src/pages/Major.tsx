import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { addDays, md, todayKst, weekStart } from "../lib/dates";
import { RoleSelect } from "../components/RoleSelect";
import { useCreateTask, useDeleteTask, useGoals, useMajorTasks, useProjects, useRoles, useUpdateTask } from "../lib/queries";
import type { Task } from "../lib/types";
import { WeekBoard } from "./Week";
import { josa } from "../lib/josa";
import { useFlipMenu } from "../lib/useFlip";

const WD = ["일", "월", "화", "수", "목", "금", "토"];

/** 주요업무 장: 날짜 없는 하고 싶은 일 목록. 순서 변경, 프로젝트 연결 전환, 주간 판 드래그 배치 지원. */
export function MajorPage() {
  const { ws } = useParams({ from: "/w/$ws/major" });
  const search = useSearch({ from: "/w/$ws/major" });
  const navigate = useNavigate();
  const today = todayKst();
  const start = weekStart(search.week ?? today, 0);
  const thisWeek = weekStart(today, 0);
  const tab = search.tab === "closed" ? "closed" : "open";
  const open = useMajorTasks(ws, "open");
  const closed = useMajorTasks(ws, "closed");
  const roles = useRoles(ws).data ?? [];
  const goals = useGoals(ws, "active").data ?? [];
  const list = [...((tab === "open" ? open.data : closed.data) ?? [])].sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt));
  const update = useUpdateTask(ws);
  const create = useCreateTask(ws);
  const [title, setTitle] = useState("");
  const [roleId, setRoleId] = useState("");
  const [goalId, setGoalId] = useState("");
  const all = [...(open.data ?? []), ...(closed.data ?? [])];
  const set = (s: { tab?: string; week?: string }) => void navigate({ to: "/w/$ws/major", params: { ws }, search: { ...search, ...s } });
  const drop = (day: string, id: string) => {
    const t = all.find((x) => x.id === id);
    if (t) update.mutate({ id, version: t.version, plannedOn: day });
  };

  const move = (idx: number, dir: -1 | 1) => {
    const a = list[idx];
    const b = list[idx + dir];
    if (!a || !b) return;
    const posA = a.position === b.position ? idx : a.position;
    const posB = a.position === b.position ? idx + dir : b.position;
    update.mutate({ id: a.id, version: a.version, position: posB });
    update.mutate({ id: b.id, version: b.version, position: posA });
  };

  return (
    <>
      <header className="page-head">
        <h1 className="page-title">주요업무</h1>
        <span className="page-sub">아직 날짜를 안 정한 중요한 일</span>
        <div className="head-right">
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button className="nav-btn" aria-label="지난주" onClick={() => set({ week: addDays(start, -7) })}>‹</button>
            <b style={{ color: "var(--text-primary)" }}>{`${md(start)} – ${Number(addDays(start, 6).slice(8))}일`}</b>{start === thisWeek ? " · 이번 주" : ""}
            <button className="nav-btn" aria-label="다음 주" onClick={() => set({ week: addDays(start, 7) })}>›</button>
          </div>
          <span>목록에서 끌어 날짜·시간에 놓거나 ⋯ › 날짜 정하기로 그날 우선업무·일정이 돼요</span>
        </div>
      </header>
      <div className="cp-grid">
        <section className="card" aria-label="주요업무 리스트">
          <div className="card-head">
            <span>주요업무 리스트</span>
            <div className="seg">
              <button aria-pressed={tab === "open"} onClick={() => set({ tab: "open" })}>{`진행 ${open.data?.length ?? 0}`}</button>
              <button aria-pressed={tab === "closed"} onClick={() => set({ tab: "closed" })}>{`끝냄 ${closed.data?.length ?? 0}`}</button>
            </div>
          </div>
          <ol className="mj-list">
            {list.map((t, i) => (
              <MajorRow
                key={t.id}
                ws={ws}
                t={t}
                n={i + 1}
                start={start}
                canUp={i > 0}
                canDown={i < list.length - 1}
                onMove={(dir) => move(i, dir)}
              />
            ))}
          </ol>
          {list.length === 0 ? <div className="empty">{tab === "open" ? "아직 주요업무가 없어요. 날짜 없이 하고 싶은 일을 여기에 모아 보세요." : "아직 끝낸 주요업무가 없어요."}</div> : null}
          {tab === "open" ? (
            <form
              className="mj-add-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (!title.trim()) return;
                create.mutate(
                  { title: title.trim(), major: true, plannedOn: null, position: list.length, roleId: roleId || null, ...(goalId ? { goalId } : {}) },
                  { onSuccess: () => setTitle("") },
                );
              }}
            >
              <div style={{ display: "flex", gap: 6 }}>
                <input className="field" style={{ flex: 1 }} placeholder="하고 싶은 일" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="새 주요업무" />
                <button className="btn btn-square" aria-label="주요업무 추가" disabled={!title.trim()}>+</button>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <RoleSelect ws={ws} roles={roles} value={roleId} onChange={setRoleId} style={{ flex: 1 }} />
                {goals.length ? (
                  <select className="field" style={{ flex: 1 }} value={goalId} onChange={(e) => setGoalId(e.target.value)} aria-label="연결 목표">
                    <option value="">목표 없음</option>
                    {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
                  </select>
                ) : null}
              </div>
            </form>
          ) : null}
          {update.isError ? <div className="error-text" style={{ padding: "0 12px 10px" }}>옮기지 못했어요. 다시 해 주세요.</div> : null}
        </section>
        <WeekBoard ws={ws} start={start} compact onDropTask={drop} />
      </div>
    </>
  );
}

function MajorRow({ ws, t, n, start, canUp, canDown, onMove }: {
  ws: string;
  t: Task;
  n: number;
  start: string;
  canUp: boolean;
  canDown: boolean;
  onMove: (dir: -1 | 1) => void;
}) {
  const projects = useProjects(ws).data ?? [];
  const goals = useGoals(ws, "active").data ?? [];
  const update = useUpdateTask(ws);
  const del = useDeleteTask(ws);
  const create = useCreateTask(ws);
  const [menu, setMenu] = useState<null | "menu" | "edit" | "project" | "goal" | "date">(null);
  const menuRef = useFlipMenu<HTMLDivElement>(menu !== "edit" && menu);
  const [title, setTitle] = useState(t.title);
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (!menu || menu === "edit") return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setMenu(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(null); };
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", esc); };
  }, [menu]);
  const project = projects.find((p) => p.id === t.projectId);
  const goal = goals.find((g) => g.id === t.goalId);
  const linkedNote = t.description?.startsWith("[프로젝트 연결:") ? t.description.split("\n")[0] : null;
  const link = project ? `프로젝트 · ${project.name}` : linkedNote ? linkedNote.slice(1, -1) : goal ? `목표 · ${goal.title}` : "연결 없음";
  const inWeek = t.plannedOn && t.plannedOn >= start && t.plannedOn <= addDays(start, 6);
  const patch = (body: Partial<Task>) => { setMenu(null); update.mutate({ id: t.id, version: t.version, ...body }); };
  const done = t.status === "done" || t.status === "cancelled";

  // 프로젝트에 새 작업을 만들고, 원래 주요업무는 보관해 숨기지 않고 연결 메모로 남긴다.
  const toProject = async (projectId: string) => {
    const p = projects.find((x) => x.id === projectId);
    await create.mutateAsync({
      title: t.title,
      description: t.description,
      projectId,
      major: true,
      plannedOn: t.plannedOn,
      roleId: t.roleId,
      ...(t.goalId ? { goalId: t.goalId } : {}),
    });
    const note = p ? `[프로젝트 연결: ${p.name}]` : "[프로젝트 연결됨]";
    const nextDesc = t.description ? `${note}\n${t.description}` : note;
    update.mutate({ id: t.id, version: t.version, description: nextDesc });
  };

  return (
    <li
      ref={ref}
      className={`mj-row${done ? " closed" : ""}`}
      draggable={!done}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/task-id", t.id);
        e.dataTransfer.setData("application/x-accord-task-meta", JSON.stringify({ id: t.id, title: t.title, roleId: t.roleId ?? "" }));
        e.dataTransfer.effectAllowed = "move";
      }}
    >
      <button
        type="button"
        className="mj-check status-btn"
        aria-label={done ? `${t.title} 다시 진행` : `${t.title} 끝냄`}
        title={done ? "다시 진행" : "끝냄"}
        onClick={() => update.mutate({ id: t.id, version: t.version, status: done ? "open" : "done" })}
      >
        {done ? "✓" : ""}
      </button>
      <span className="hint tnum">{n}</span>
      {menu === "edit" ? (
        <form style={{ flex: 1 }} onSubmit={(e) => { e.preventDefault(); if (title.trim()) patch({ title: title.trim() }); }}>
          <input className="field" style={{ width: "100%" }} autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => setMenu(null)} onKeyDown={(e) => { if (e.key === "Escape") { setTitle(t.title); setMenu(null); } }} />
        </form>
      ) : (
        <span className="rec-row-text" style={{ flex: 1 }}><b>{t.title}</b><span className="hint">{link}</span></span>
      )}
      {t.plannedOn ? <span className="pill">{inWeek ? `${WD[new Date(`${t.plannedOn}T00:00:00Z`).getUTCDay()]} 우선업무` : md(t.plannedOn)}</span> : null}
      <span className="mj-reorder">
        <button type="button" className="icon-btn" aria-label="위로" disabled={!canUp} onClick={() => onMove(-1)}>↑</button>
        <button type="button" className="icon-btn" aria-label="아래로" disabled={!canDown} onClick={() => onMove(1)}>↓</button>
      </span>
      <span style={{ position: "relative" }}>
        <button className="icon-btn" aria-label={`${t.title} 메뉴`} onClick={() => setMenu(menu ? null : "menu")}>⋯</button>
        {menu && menu !== "edit" && (
          <div ref={menuRef} className="menu" role="menu" style={{ right: 0, top: 28, width: 200 }}>
            {menu === "menu" ? (
              <>
                <button role="menuitem" onClick={() => { setTitle(t.title); setMenu("edit"); }}>수정</button>
                {!done ? <button role="menuitem" onClick={() => patch({ status: "done" })}>✓ 끝냄</button> : <button role="menuitem" onClick={() => patch({ status: "open" })}>다시 진행</button>}
                {!done ? <button role="menuitem" onClick={() => setMenu("date")}>날짜 정하기</button> : null}
                {t.plannedOn ? <button role="menuitem" onClick={() => patch({ plannedOn: null })}>날짜 빼기</button> : null}
                <button role="menuitem" onClick={() => setMenu("project")}>프로젝트로 바꾸기</button>
                <button role="menuitem" onClick={() => setMenu("goal")}>목표와 연결</button>
                <hr />
                <button role="menuitem" className="btn-danger" onClick={() => { setMenu(null); if (confirm(`"${t.title}"${josa(t.title, "을")} 지울까요?`)) del.mutate(t.id); }}>삭제</button>
              </>
            ) : menu === "date" ? (
              <form style={{ padding: 6, display: "flex", gap: 6 }} onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget).get("d"); if (v) patch({ plannedOn: String(v) }); }}>
                <input className="field" name="d" type="date" required defaultValue={t.plannedOn ?? ""} aria-label="우선업무로 넣을 날짜" autoFocus />
                <button className="btn btn-primary">넣기</button>
              </form>
            ) : menu === "project" ? (
              projects.map((p) => <button key={p.id} role="menuitem" onClick={() => { setMenu(null); void toProject(p.id); }}>{p.key} · {p.name}</button>)
            ) : (
              <>
                {goals.map((g) => <button key={g.id} role="menuitem" onClick={() => patch({ goalId: g.id })}>{g.title}</button>)}
                {t.goalId ? <button role="menuitem" onClick={() => patch({ goalId: null })}>연결 풀기</button> : null}
              </>
            )}
          </div>
        )}
      </span>
    </li>
  );
}
