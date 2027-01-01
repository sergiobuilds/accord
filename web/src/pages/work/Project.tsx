import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { todayKst } from "../../lib/dates";
import { collectDescendantProjectIds, dotDate, summaryParts } from "../../lib/projects";
import { errText, say, useBoard, useCall, useLabels, useMembers, useOpenTasks, useOverview, useProjectHeader, useProjectList, useProjectTree, type BoardFilter } from "../../lib/q-projects";
import type { ProjectView } from "../../router";
import { Icon } from "../../components/Icon";
import { BacklogView } from "./project/Backlog";
import { BoardView } from "./project/Board";
import { CalendarView } from "./project/CalendarView";
import { NewTaskDialog } from "./project/common";
import { GanttView } from "./project/GanttView";
import { useToggleDoneWithUndo } from "./project/inline";
import { GROUP_LABEL, ListHead, ListView, TaskRow, type ListGroup } from "./project/ListView";
import { CreateDialog, ProjectRail, readRailOpen, writeLastProject, writeProjectView, writeRailOpen } from "./project/ProjectRail";
import { ProjectSettings } from "./project/Settings";
import { TaskDetail } from "./project/TaskDetail";
import { Notice, Pop, STATUS_PILL } from "./project/ui";
import { PARA_LABEL, useCliActivity, useWikiMutations, useWikiNotes, type ParaLevel } from "../../lib/q-wiki";
import "../../styles/projects.css";
import "../../styles/wiki.css";

const VIEWS: [ProjectView, string][] = [
  ["board", "보드"],
  ["list", "목록"],
  ["wiki", "위키"],
  ["activity", "CLI 활동"],
];

const PARA_CHOICE: [string, string][] = [
  ["project", "Projects"],
  ["area", "Areas"],
  ["resource", "Resources"],
  ["archive", "Archives"],
];

/** 프로젝트 2단 통합 작업대: 왼쪽 접이식 트리 + 오른쪽 슬림 2줄 헤더 및 보기. */
export function ProjectPage() {
  const { ws, id } = useParams({ from: "/w/$ws/projects/$id" });
  const search = useSearch({ from: "/w/$ws/projects/$id" });
  const navigate = useNavigate();
  const view: ProjectView = search.view ?? "board";
  const head = useProjectHeader(ws, id);
  const call = useCall(ws);
  const [creating, setCreating] = useState(false);
  const [railOpen, setRailOpen] = useState(readRailOpen);
  const toggleRail = () => setRailOpen((v) => { const n = !v; writeRailOpen(n); return n; });
  const set = (s: Partial<typeof search>) => void navigate({ to: "/w/$ws/projects/$id", params: { ws, id }, search: { ...search, ...s } });
  const open = (taskId: string) => set({ task: taskId });

  useEffect(() => { writeLastProject(ws, id); }, [ws, id]);
  useEffect(() => {
    if (view !== "settings") writeProjectView(id, view);
  }, [id, view]);

  // 단축키 C: 입력 칸/모달 밖에서 + 새 작업 열기.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "c" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      if (head.data?.kind !== "project") return;
      e.preventDefault();
      setCreating(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [head.data?.kind]);

  if (head.isPending) {
    return (
      <div className="pj-shell">
        <ProjectRail ws={ws} selectedId={id} open={railOpen} onToggle={toggleRail} />
        <div className="pj-pane"><div className="pj-loading">불러오는 중…</div></div>
      </div>
    );
  }
  if (head.isError || !head.data) {
    return (
      <div className="pj-shell">
        <ProjectRail ws={ws} selectedId={id} open={railOpen} onToggle={toggleRail} />
        <div className="pj-pane">
          <div className="empty" role="alert" style={{ margin: "auto" }}>
            <h1 className="sr-only">프로젝트</h1>
            <p>{errText(head.error, "프로젝트를 불러오지")}</p>
            <Link to="/w/$ws/projects" params={{ ws }} search={{}}>프로젝트 처음으로</Link>
          </div>
        </div>
      </div>
    );
  }
  const p = head.data;
  if (view === "settings") {
    return (
      <div className="pj-shell">
        <ProjectRail ws={ws} selectedId={id} open={railOpen} onToggle={toggleRail} />
        <div className="pj-pane">
          <ProjectSettings ws={ws} project={p} railOpen={railOpen} onToggleRail={toggleRail} />
        </div>
        <Notice />
      </div>
    );
  }

  const toggleProjectDone = () => {
    const nextStatus = p.status === "done" ? "active" : "done";
    call.mutate(
      { method: "PATCH", path: `/projects/${p.id}`, body: { version: p.version, status: nextStatus } },
      { onSuccess: () => say(nextStatus === "done" ? `"${p.name}" 프로젝트를 완료로 표시했어요.` : `"${p.name}" 프로젝트를 다시 진행으로 돌렸어요.`) },
    );
  };

  return (
    <div className="pj-shell">
      <ProjectRail ws={ws} selectedId={id} open={railOpen} onToggle={toggleRail} />
      <div className="pj-pane">
        <div className="pj-head">
          <div className="pj-name">
            {!railOpen ? (
              <button type="button" className="icon-btn" title="프로젝트 트리 펼치기" aria-label="프로젝트 트리 펼치기" onClick={toggleRail}>
                <Icon name="collapse" size={14} />
              </button>
            ) : null}
            <h1 className="sr-only">{p.name}</h1>
            <Switcher ws={ws} current={p.id} name={p.name} />
            <span className="pj-meta-inline">
              {p.kind === "group" ? <span>묶음 ·</span> : null}
              <Pop
                ariaLabel="PARA 계층 변경"
                className="pj-meta-btn"
                label={`${PARA_CHOICE.find(([k]) => k === (p.treeLevel ?? "project"))?.[1] ?? "Projects"} ▾`}
              >
                {(close) => PARA_CHOICE.map(([lv, lbl]) => (
                  <button
                    key={lv}
                    role="menuitemradio"
                    aria-checked={(p.treeLevel ?? "project") === lv}
                    onClick={() => {
                      close();
                      call.mutate(
                        { method: "PATCH", path: `/projects/${p.id}`, body: { version: p.version, treeLevel: lv } },
                        { onSuccess: () => say(`PARA 계층을 ${lbl}(으)로 바꿨어요.`) },
                      );
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </Pop>
              {p.status === "done" ? <span>· 완료</span> : null}
              {p.goal ? <span>· {p.goal.title}{p.goal.progress !== null ? ` ${Math.round(p.goal.progress * 100)}%` : ""}</span> : null}
              {p.dueOn ? <span>· {dotDate(p.dueOn)}</span> : null}
              {p.archivedAt ? <span>· 보관됨</span> : null}
            </span>
            <span className="pj-head-right">
              <MoreMenu
                size="sm"
                variant="ghost"
                label="프로젝트 메뉴"
                placement="below"
                alignment="end"
                presentation="adaptive"
                items={[
                  {
                    label: p.status === "done" ? "진행으로 되돌리기" : "프로젝트 완료 처리",
                    onClick: toggleProjectDone,
                  },
                  {
                    label: "프로젝트 설정",
                    onClick: () => set({ view: "settings" }),
                  },
                ]}
              />
              {p.kind === "project" ? (
                <Button type="button" variant="primary" size="sm" label="+ 새 작업" onClick={() => setCreating(true)} />
              ) : null}
            </span>
          </div>
          {p.kind === "project" ? (
            <Toolbar ws={ws} projectId={id} view={view} onView={(v) => set({ view: v === "board" ? undefined : v, from: undefined })} />
          ) : null}
        </div>

        <div className="pj-body">
          {p.kind === "group" ? (
            <GroupDashboard ws={ws} id={id} onOpen={open} />
          ) : view === "backlog" ? <BacklogView ws={ws} projectId={id} from={search.from} onOpen={open} />
            : view === "calendar" ? <CalendarView ws={ws} projectId={id} from={search.from} onOpen={open} />
              : view === "gantt" ? <GanttView ws={ws} projectId={id} from={search.from} onOpen={open} />
                : view === "wiki" ? <ProjectWikiView ws={ws} projectId={id} projectName={p.name} paraLevel={(p.treeLevel as ParaLevel | null) ?? "project"} />
                  : view === "activity" ? <ProjectCliActivityView ws={ws} projectId={id} />
                    : <BoardOrList ws={ws} projectId={id} view={view} selected={search.task} onOpen={open} />}
        </div>
      </div>
      {search.task ? <TaskDrawer ws={ws} id={search.task} onClose={() => set({ task: undefined })} /> : null}
      {creating ? <NewTaskDialog ws={ws} projectId={id} onClose={() => setCreating(false)} onCreated={open} /> : null}
      <Notice />
    </div>
  );
}

/* 보기 줄의 필터·묶기·완료 숨기기 상태는 보드와 목록이 함께 쓴다. */
let filterState: BoardFilter = {};
let groupState: ListGroup = "stage";
let hideDoneState = false;
const listeners = new Set<() => void>();
function useShared() {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); listeners.add(f); return () => void listeners.delete(f); }, []);
  return {
    filter: filterState, group: groupState, hideDone: hideDoneState,
    setFilter: (f: BoardFilter) => { filterState = f; listeners.forEach((x) => x()); },
    setGroup: (g: ListGroup) => { groupState = g; listeners.forEach((x) => x()); },
    setHideDone: (v: boolean) => { hideDoneState = v; listeners.forEach((x) => x()); },
  };
}

function Toolbar({ ws, projectId, view, onView }: { ws: string; projectId: string; view: ProjectView; onView: (v: ProjectView) => void }) {
  const { filter, setFilter, group, setGroup, hideDone, setHideDone } = useShared();
  const members = useMembers(ws).data ?? [];
  const labels = useLabels(ws, projectId).data ?? [];
  const who = filter.assignee === "me" ? "나" : filter.assignee ? members.find((m) => m.userId === filter.assignee)?.displayName ?? "구성원" : null;
  const lab = filter.labelId ? labels.find((l) => l.id === filter.labelId)?.name : null;
  const label = [who && `담당 ${who}`, lab && `라벨 ${lab}`, hideDone && "완료 숨김", filter.includeCancelled && "취소 포함", filter.includeArchived && "보관 포함"].filter(Boolean).join(" · ");
  const boardish = view === "board" || view === "list";
  return (
    <div className="pj-toolbar">
      <TabList
        size="sm"
        overflow="auto"
        value={VIEWS.some(([v]) => v === view) ? view : "board"}
        onChange={(v) => onView(v as ProjectView)}
      >
        {VIEWS.map(([v, l]) => <Tab key={v} value={v} label={l} />)}
      </TabList>
      {boardish ? (
        <span className="right">
          <Pop label={label ? `필터 · ${label}` : "필터"} className="btn btn-sm" right>
            {(close) => (
              <>
                <div className="menu-label">담당</div>
                {([[undefined, "전체"], ["me", "나"]] as const).map(([v, l]) => (
                  <button key={l} role="menuitemradio" aria-checked={filter.assignee === v} onClick={() => { close(); setFilter({ ...filter, assignee: v }); }}>{l}</button>
                ))}
                {members.filter((m) => !m.isMe).map((m) => <button key={m.userId} role="menuitemradio" aria-checked={filter.assignee === m.userId} onClick={() => { close(); setFilter({ ...filter, assignee: m.userId }); }}>{m.displayName}</button>)}
                <hr />
                <div className="menu-label">라벨</div>
                <button role="menuitemradio" aria-checked={!filter.labelId} onClick={() => { close(); setFilter({ ...filter, labelId: undefined }); }}>전체</button>
                {labels.map((l) => <button key={l.id} role="menuitemradio" aria-checked={filter.labelId === l.id} onClick={() => { close(); setFilter({ ...filter, labelId: l.id }); }}><span className="pj-dot" style={{ background: "var(--text-muted)" }} />{l.name}</button>)}
                <hr />
                <button role="menuitemcheckbox" aria-checked={hideDone} onClick={() => { close(); setHideDone(!hideDone); }}>{hideDone ? "✓ " : ""}완료한 작업 숨기기</button>
                <button role="menuitemcheckbox" aria-checked={!!filter.includeCancelled} onClick={() => { close(); setFilter({ ...filter, includeCancelled: !filter.includeCancelled }); }}>{filter.includeCancelled ? "✓ " : ""}취소한 작업도 보기</button>
                <button role="menuitemcheckbox" aria-checked={!!filter.includeArchived} onClick={() => { close(); setFilter({ ...filter, includeArchived: !filter.includeArchived }); }}>{filter.includeArchived ? "✓ " : ""}보관한 작업도 보기</button>
                {label ? <><hr /><button role="menuitem" onClick={() => { close(); setFilter({}); setHideDone(false); }}>필터 지우기</button></> : null}
              </>
            )}
          </Pop>
          {view === "list" ? (
            <Pop label={`묶기 · ${GROUP_LABEL[group]}`} className="btn btn-sm" right>
              {(close) => (Object.keys(GROUP_LABEL) as ListGroup[]).map((g) => <button key={g} role="menuitemradio" aria-checked={group === g} onClick={() => { close(); setGroup(g); }}>{GROUP_LABEL[g]}</button>)}
            </Pop>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}

function BoardOrList({ ws, projectId, view, selected, onOpen }: { ws: string; projectId: string; view: ProjectView; selected?: string; onOpen: (id: string) => void }) {
  const { filter, group, hideDone } = useShared();
  const board = useBoard(ws, projectId, filter);
  if (board.isPending) return <div className="pj-loading">불러오는 중…</div>;
  if (board.isError || !board.data) return <div className="empty error-text" role="alert">{errText(board.error, "보드를 불러오지")}</div>;
  return view === "list"
    ? <ListView ws={ws} board={board.data} group={group} hideDone={hideDone} onOpen={onOpen} />
    : <BoardView ws={ws} board={board.data} hideDone={hideDone} selectedId={selected} onOpen={onOpen} />;
}

/** 묶음 대시보드: 지표 4개 + 클릭하면 바로 열리는 하위 프로젝트 + 묶음 안 열린 작업 모아보기. */
function GroupDashboard({ ws, id, onOpen }: { ws: string; id: string; onOpen: (taskId: string) => void }) {
  const ov = useOverview(ws, id);
  const tree = useProjectTree();
  const openTasksQ = useOpenTasks(ws, true);
  const toggle = useToggleDoneWithUndo(ws);
  const navigate = useNavigate();
  const [creatingChild, setCreatingChild] = useState(false);
  const today = todayKst();

  const wss = useMemo(() => tree.data?.workspaces ?? [], [tree.data]);
  const childIds = useMemo(() => {
    const cur = wss.find((w) => w.slug === ws);
    return cur ? collectDescendantProjectIds(cur.nodes, id) : new Set<string>();
  }, [wss, ws, id]);
  const groupTasks = useMemo(
    () => (openTasksQ.data ?? []).filter((t) => t.projectId && childIds.has(t.projectId) && t.status !== "done" && t.status !== "cancelled"),
    [openTasksQ.data, childIds],
  );

  if (ov.isPending) return <div className="pj-loading">묶음 현황을 불러오는 중…</div>;
  if (ov.isError || !ov.data) return <div className="empty error-text" role="alert">{errText(ov.error, "불러오지")}</div>;
  const o = ov.data;

  return (
    <div className="pj-grp-wrap">
      {o.project.summary ? <p className="hint" style={{ margin: 0, fontSize: "var(--fs-12)" }}>{summaryParts(o.project.summary).text.join(" · ")}</p> : null}

      <div className="pj-grp-head">
        <h3>{`하위 항목 (${o.children.length})`}</h3>
        <button type="button" className="btn btn-sm" onClick={() => setCreatingChild(true)}>+ 하위 항목 추가</button>
      </div>
      <div className="pt-kids" role="table" aria-label="바로 아래">
        <div className="pt-kr head" role="row"><span>이름</span><span>열림</span><span>다음 할 일</span><span>마감</span><span>상태</span></div>
        {o.children.map((c) => (
          <div key={c.id} className="pt-kr" role="row" tabIndex={0}
            onClick={() => void navigate({ to: "/w/$ws/projects/$id", params: { ws, id: c.id }, search: {} })}
            onKeyDown={(e) => e.key === "Enter" && void navigate({ to: "/w/$ws/projects/$id", params: { ws, id: c.id }, search: {} })}>
            <span className="nm"><b>{c.name}</b><span>{summaryParts(c.summary ?? "").text[0] || "—"}</span></span>
            <span className="tnum">{c.openTasks}</span>
            <span className="ell">{c.nextTask ? c.nextTask.title : "—"}</span>
            <span className="pj-muted tnum">{c.nextDueOn ? dotDate(c.nextDueOn) : "—"}</span>
            <span><span className="pj-pill">{STATUS_PILL[c.status]}</span></span>
          </div>
        ))}
        {!o.children.length ? <div className="empty">아직 하위 항목이 없어요. 위 단추로 하위 묶음이나 프로젝트를 추가해 보세요.</div> : null}
      </div>

      <div className="pj-grp-head">
        <h3>{`묶음 안 열린 작업 모아보기 (${groupTasks.length})`}</h3>
      </div>
      <div className="pj-table" role="table" aria-label="묶음 안 열린 작업">
        <ListHead />
        {groupTasks.map((t) => (
          <TaskRow
            key={t.id}
            ws={ws}
            t={{
              id: t.id, key: t.key, number: null, title: t.title, status: t.status, stageId: t.stageId,
              projectId: t.projectId, parentId: t.parentId, position: 0, version: t.version,
              roleId: t.roleId, roleColor: null, urgency: t.urgency, startOn: t.startOn, dueOn: t.dueOn,
              isMilestone: t.isMilestone, estimateMinutes: t.estimateMinutes, labels: [], assignees: [],
              subtasks: { done: 0, total: 0 }, commentCount: 0, blockedBy: [],
            }}
            today={today}
            onOpen={onOpen}
            onToggle={toggle}
          />
        ))}
        {!groupTasks.length ? <div className="empty">이 묶음 아래 열린 작업이 없어요.</div> : null}
      </div>

      {creatingChild ? (
        <CreateDialog
          wss={wss}
          defaults={{ parentId: id, ws }}
          routeWs={ws}
          onClose={() => setCreatingChild(false)}
          onCreated={(np) => { setCreatingChild(false); void navigate({ to: "/w/$ws/projects/$id", params: { ws, id: np.id }, search: {} }); }}
        />
      ) : null}
    </div>
  );
}

function Switcher({ ws, current, name }: { ws: string; current: string; name: string }) {
  const navigate = useNavigate();
  const list = (useProjectList(ws).data ?? []).filter((p) => p.kind === "project");
  const [q, setQ] = useState("");
  const filtered = q.trim() ? list.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()) || p.key.toLowerCase().includes(q.toLowerCase())) : list;
  return (
    <Pop className="pj-title-btn" ariaLabel="프로젝트 바꾸기" label={<><span>{name}</span><span className="pj-title-chev">⌄</span></>}>
      {(close) => (
        <>
          <div style={{ padding: "2px 4px 6px" }}>
            <input className="pt-search" style={{ width: "100%" }} type="search" placeholder="프로젝트 빠르게 찾기" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          </div>
          {filtered.map((p) => (
            <button key={p.id} role="menuitemradio" aria-checked={p.id === current} onClick={() => { close(); setQ(""); void navigate({ to: "/w/$ws/projects/$id", params: { ws, id: p.id }, search: {} }); }}>
              <span className="hint mono">{p.key}</span><span className="nm" title={p.name}>{p.name}</span>
            </button>
          ))}
          {!filtered.length ? <div className="menu-label">맞는 프로젝트가 없어요.</div> : null}
        </>
      )}
    </Pop>
  );
}

/** 오른쪽 작업 상세 칸. Esc로 닫는다. */
function TaskDrawer({ ws, id, onClose }: { ws: string; id: string; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector(".menu, .dialog")) return;
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      onClose();
    };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [onClose]);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    if (!box.current?.contains(document.activeElement)) box.current?.focus({ preventScroll: true });
    return () => {
      setTimeout(() => {
        const now = document.activeElement;
        if ((!now || now === document.body) && before && document.contains(before)) before.focus({ preventScroll: true });
      }, 0);
    };
  }, [id]);
  return (
    <div ref={box} tabIndex={-1} className="td-drawer" role="dialog" aria-label="작업 상세">
      <TaskDetail key={id} ws={ws} id={id} onClose={onClose} />
    </div>
  );
}

function ProjectWikiView({ ws, projectId, projectName, paraLevel }: { ws: string; projectId: string; projectName: string; paraLevel: ParaLevel }) {
  const notesQ = useWikiNotes(ws, projectId);
  const { createNote } = useWikiMutations(ws);
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const notes = notesQ.data ?? [];

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    const slug = t.replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, "-");
    const folder = paraLevel === "area" ? "20-Areas" : paraLevel === "resource" ? "30-Resources" : paraLevel === "archive" ? "40-Archives" : "10-Projects";
    const created = await createNote.mutateAsync({
      title: t,
      path: `${folder}/${projectName.replace(/\s+/g, "-")}/${slug}.md`,
      paraLevel,
      projectId,
      content: `---\npara: ${paraLevel}\nproject: ${projectName}\n---\n\n# ${t}\n\n`,
    });
    setTitle("");
    void navigate({ to: "/w/$ws/wiki", params: { ws }, search: { note: created.id } });
  };

  return (
    <div className="pj-sub-wrap">
      <div className="pj-sub-head">
        <h3>{`프로젝트 위키 (${notes.length})`}</h3>
        <form style={{ display: "flex", gap: 6, flexWrap: "wrap" }} onSubmit={(e) => void add(e)}>
          <input className="field" placeholder="새 문서 제목" value={title} onChange={(e) => setTitle(e.target.value)} />
          <button type="submit" className="btn btn-primary btn-sm" disabled={createNote.isPending || !title.trim()}>+ 문서 만들기</button>
          <Link className="btn btn-sm" style={{ textDecoration: "none" }} to="/w/$ws/wiki" params={{ ws }} search={{}}>전체 위키 열기 ↗</Link>
        </form>
      </div>
      {notesQ.isPending ? <div className="pj-loading">위키를 불러오는 중…</div> : null}
      {!notesQ.isPending && notes.length === 0 ? (
        <div className="empty">이 프로젝트에 연결된 마크다운 문서가 아직 없어요.</div>
      ) : (
        <div className="pj-wiki-cards">
          {notes.map((n) => (
            <Link key={n.id} className="pj-wiki-card" to="/w/$ws/wiki" params={{ ws }} search={{ note: n.id }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                <b>{n.title}</b>
                <span className="pj-pill">{PARA_LABEL[n.paraLevel]}</span>
              </div>
              <span className="hint mono" style={{ fontSize: "var(--fs-11)" }}>{n.path}</span>
              <span className="hint" style={{ fontSize: "var(--fs-11)" }}>
                {n.editedByKind === "agent" ? `✦ AI · ${n.editedByName}` : `사람 · ${n.editedByName || "팀원"}`} · v{n.version}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function ProjectCliActivityView({ ws, projectId }: { ws: string; projectId: string }) {
  const q = useCliActivity(ws, projectId);
  const items = q.data ?? [];
  return (
    <div className="pj-sub-wrap">
      <div className="pj-sub-head">
        <h3>{`CLI · 에이전트 활동 (${items.length})`}</h3>
        <Link className="btn btn-sm" style={{ textDecoration: "none" }} to="/w/$ws/settings" params={{ ws }} search={{ section: "sync" }}>CLI 연동 토큰 설정</Link>
      </div>
      {q.isPending ? <div className="pj-loading">활동 기록을 불러오는 중…</div> : null}
      {!q.isPending && items.length === 0 ? (
        <div className="empty">아직 수집된 Claude Code · Codex · Git 활동이 없어요. 설정에서 CLI 토큰을 발급해 연결해 보세요.</div>
      ) : (
        <div className="pj-cli-list">
          {items.map((it) => (
            <div key={it.id} className="pj-cli-card">
              <div className="pj-cli-top">
                <span className="pj-cli-provider">{it.provider}</span>
                {it.branch ? <span className="pj-cli-chip">{it.branch}</span> : null}
                {it.model ? <span className="hint mono" style={{ fontSize: "var(--fs-11)" }}>{it.model}</span> : null}
                <span className="hint tnum" style={{ marginLeft: "auto", fontSize: "var(--fs-11)" }}>
                  {it.startedAt.slice(0, 16).replace("T", " ")} · {Math.max(1, Math.round(it.activeSeconds / 60))}분 · {it.turns}턴
                </span>
              </div>
              {it.outcome ? <p className="pj-cli-outcome">{it.outcome}</p> : null}
              {it.commits.length ? (
                <div className="pj-cli-chips">
                  {it.commits.map((c, idx) => <span key={idx} className="pj-cli-chip">{c}</span>)}
                </div>
              ) : null}
              {it.files.length ? (
                <div className="pj-cli-chips">
                  {it.files.map((f, idx) => <span key={idx} className="pj-cli-chip">{f}</span>)}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
