// 프로젝트·작업·내 작업 화면의 서버 호출. 기준: openspec/specs/shared-ledger/spec.md.
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { api, ApiError } from "./api";
import type { TreeWorkspace } from "./projects";
import type { LifeRole, Goal, Task } from "./types";
import type { ActivityItem, Assignee, LabelRef, Member, ProjectHeader, Stage, TaskCard, TaskRef, WorkTask } from "./work";

/* ---------- 응답 타입 (§3–§5) ---------- */

export interface TreeResponse { total: number; workspaces: TreeWorkspace[] }

export interface Overview {
  project: ProjectHeader;
  path: { id: string; name: string }[];
  memberCount: number;
  metrics: {
    openTasks: number; dueThisWeek: number; weekPlannedMinutes: number;
    blockedTasks: number; blockedSample: string | null;
    lastUpdate: { at: string; actorName: string; taskTitle: string } | null;
  };
  children: {
    id: string; kind: "group" | "project"; key: string; name: string; summary: string; status: ProjectHeader["status"];
    openTasks: number; nextTask: { id: string; key: string | null; title: string } | null; nextDueOn: string | null;
  }[];
}

export interface ProjectRow {
  id: string; parentId: string | null; key: string; name: string; roleId: string | null; position: number;
  kind: "group" | "project"; status: ProjectHeader["status"]; summary: string; goalId: string | null;
  startOn: string | null; dueOn: string | null; archivedAt: string | null; version: number;
}

export type BoardStage = Stage & { overLimit: boolean; tasks: TaskCard[] };
export interface Board { project: ProjectHeader; stages: BoardStage[] }

export interface Backlog {
  window: { from: string; to: string; count: number; estimateMinutes: number; availableMinutes: number; overMinutes: number };
  scheduled: TaskCard[];
  backlog: TaskCard[];
}

export interface CalendarBar {
  taskId: string; key: string | null; title: string; roleColor: string | null; startOn: string | null; endOn: string | null;
  dueOn: string | null; done: boolean; isMilestone: boolean;
}
export interface Gantt {
  rows: { taskId: string; key: string | null; title: string; roleColor: string | null; startOn: string | null; dueOn: string | null; progress: number; isMilestone: boolean; done: boolean; position: number }[];
  dependencies: { id: string; fromTaskId: string; toTaskId: string; kind: "blocks"; late: boolean }[];
  undatedCount: number;
}

export interface Label { id: string; projectId: string | null; name: string; color: string; position: number; version: number; taskCount: number }

export interface RelationItem { relationId: string; note: string; task: TaskRef }
export type TaskDetail = TaskCard & {
  description: string; priorityLetter: string | null; priorityNumber: number | null; plannedOn: string | null; major: boolean;
  goalId: string | null; originTaskId: string | null; createdAt: string; updatedAt: string; completedAt: string | null; archivedAt: string | null;
  createdBy: { userId: string; name: string } | null;
  project: { id: string; key: string; name: string } | null;
  path: { id: string; name: string }[];
  stage: { id: string; name: string; color: string; countsAsDone: boolean } | null;
  goal: { id: string; title: string; progress: number | null } | null;
  parent: TaskRef | null;
  subtasks: (TaskRef & { stageId: string | null; assignees: Assignee[]; position: number; version: number })[];
  relations: { blocking: RelationItem[]; blockedBy: RelationItem[] };
  onDay: { taskId: string; plannedOn: string } | null;
  activity: ActivityItem[];
  activityHasMore: boolean;
};

export type MyTask = TaskCard & {
  bucket: "overdue" | "today" | "week" | "later" | "done";
  workspace: { id: string; slug: string; name: string };
  project: { id: string; key: string; name: string; roleColor: string | null } | null;
  isAssignee: boolean; isCreator: boolean;
  onDay: { taskId: string; plannedOn: string } | null;
};
export interface MyTasksResponse {
  today: string;
  tasks: MyTask[];
  weekByRole: { workspaceSlug: string; roleId: string | null; name: string; color: string | null; count: number; estimateMinutes: number }[];
  weekEstimateMinutes: number;
  weekFreeMinutes: number;
}

/* ---------- 읽기 ---------- */

const w = (ws: string) => ["w", ws] as const;

export function useProjectTree() {
  return useQuery({ queryKey: ["x", "project-tree"], queryFn: () => api<TreeResponse>("/project-tree") });
}
export function useOverview(ws: string | undefined, id: string | undefined) {
  return useQuery({
    queryKey: [...w(ws ?? ""), "project", id, "overview"],
    queryFn: () => api<Overview>(`/w/${ws}/projects/${id}/overview`),
    enabled: !!ws && !!id,
  });
}
export function useProjectHeader(ws: string, id: string) {
  return useQuery({ queryKey: [...w(ws), "project", id], queryFn: () => api<ProjectHeader>(`/w/${ws}/projects/${id}`) });
}
export function useProjectList(ws: string, all = false) {
  return useQuery({ queryKey: [...w(ws), "projects", "full", all], queryFn: () => api<ProjectRow[]>(`/w/${ws}/projects${all ? "?all=true" : ""}`), staleTime: 30_000 });
}
export type BoardFilter = { assignee?: string; labelId?: string; includeCancelled?: boolean; includeArchived?: boolean };
export function useBoard(ws: string, id: string, f: BoardFilter = {}) {
  const q = new URLSearchParams();
  if (f.assignee) q.set("assignee", f.assignee);
  if (f.labelId) q.set("labelId", f.labelId);
  if (f.includeCancelled) q.set("includeCancelled", "true");
  if (f.includeArchived) q.set("includeArchived", "true");
  return useQuery({ queryKey: [...w(ws), "project", id, "board", f], queryFn: () => api<Board>(`/w/${ws}/projects/${id}/board${q.size ? `?${q}` : ""}`) });
}
export function useBacklog(ws: string, id: string, from: string | undefined, days = 14) {
  const q = new URLSearchParams({ days: String(days) });
  if (from) q.set("from", from);
  return useQuery({ queryKey: [...w(ws), "project", id, "backlog", from ?? "", days], queryFn: () => api<Backlog>(`/w/${ws}/projects/${id}/backlog?${q}`) });
}
export function useCalendar(ws: string, id: string, from: string, to: string) {
  return useQuery({ queryKey: [...w(ws), "project", id, "calendar", from, to], queryFn: () => api<{ bars: CalendarBar[] }>(`/w/${ws}/projects/${id}/calendar?from=${from}&to=${to}`) });
}
export function useGantt(ws: string, id: string, from: string, to: string) {
  return useQuery({ queryKey: [...w(ws), "project", id, "gantt", from, to], queryFn: () => api<Gantt>(`/w/${ws}/projects/${id}/gantt?from=${from}&to=${to}`) });
}
export function useStages(ws: string, id: string) {
  return useQuery({ queryKey: [...w(ws), "project", id, "stages"], queryFn: () => api<Stage[]>(`/w/${ws}/projects/${id}/stages`), enabled: !!id });
}
export function useLabels(ws: string, projectId: string | null | undefined) {
  return useQuery({
    queryKey: [...w(ws), "labels", projectId ?? ""],
    queryFn: () => api<Label[]>(`/w/${ws}/labels${projectId ? `?projectId=${projectId}` : ""}`),
    staleTime: 30_000,
  });
}
export function useMembers(ws: string) {
  return useQuery({ queryKey: [...w(ws), "members"], queryFn: () => api<Member[]>(`/w/${ws}/members`), staleTime: 60_000 });
}
export function useTaskDetail(ws: string, id: string) {
  return useQuery({ queryKey: [...w(ws), "task", id], queryFn: () => api<TaskDetail>(`/w/${ws}/tasks/${id}`), retry: (n, e) => !(e instanceof ApiError && e.status >= 400 && e.status < 500) && n < 2 });
}
export function useOpenTasks(ws: string, enabled: boolean) {
  return useQuery({ queryKey: [...w(ws), "tasks", "open-all"], queryFn: () => api<WorkTask[]>(`/w/${ws}/tasks?status=open`), enabled, staleTime: 30_000 });
}
export function useActivityPage(ws: string, id: string, before: string | null) {
  return useQuery({
    queryKey: [...w(ws), "task", id, "activity", before],
    queryFn: () => api<ActivityItem[]>(`/w/${ws}/tasks/${id}/activity?before=${encodeURIComponent(before!)}&limit=100`),
    enabled: !!before,
  });
}
export function useGoalsLite(ws: string) {
  return useQuery({ queryKey: [...w(ws), "goals", "all"], queryFn: () => api<Goal[]>(`/w/${ws}/goals`), staleTime: 60_000 });
}
export function useMyTasks(scope: string | undefined, includeDone: boolean) {
  const q = new URLSearchParams();
  if (scope) q.set("ws", scope);
  if (includeDone) q.set("includeDone", "true");
  return useQuery({ queryKey: ["x", "my-tasks", scope ?? "", includeDone], queryFn: () => api<MyTasksResponse>(`/my-tasks${q.size ? `?${q}` : ""}`) });
}
/** 여러 워크스페이스의 역할(내 작업 역할별 묶기). */
export function useRolesMany(slugs: string[]) {
  return useQueries({
    queries: slugs.map((s) => ({ queryKey: [...w(s), "roles", true], queryFn: () => api<LifeRole[]>(`/w/${s}/roles?all=true`), staleTime: 60_000 })),
  });
}

/* ---------- 쓰기 ---------- */

/** 오류를 화면 문구로. 409 버전 충돌은 다시 읽었다고 알린다. */
export function errText(e: unknown, what = "저장하지"): string {
  if (e instanceof ApiError) {
    if (e.status === 409 && /version/i.test(e.message)) return "다른 곳에서 먼저 바뀌어서 새로 불러왔어요.";
    if (e.status === 409) return `${what} 못했어요. ${conflictText(e.message)}`;
    if (e.status === 422) return `${what} 못했어요. ${/[가-힣]/.test(e.message) ? e.message : "넣은 값을 다시 확인해 주세요."}`;
    // 주소의 번호가 형식부터 틀리면 서버가 400(code http)을 준다. 불러오기에서는 없는 항목과 같다.
    if (e.status === 404 || (e.status === 400 && e.code === "http" && what.endsWith("불러오지"))) return "찾을 수 없어요. 지워졌거나 열 수 없는 항목이에요.";
    if (e.status === 403) return "잠긴 워크스페이스라 열 수 없어요.";
  }
  return `${what} 못했어요.`;
}
function conflictText(m: string): string {
  if (/already on day/.test(m)) return "이미 그날 우선업무에 있어요.";
  if (/stage has (\d+)/.test(m)) return `이 단계에 작업 ${/stage has (\d+)/.exec(m)![1]}건이 있어요. 옮길 단계를 골라 주세요.`;
  if (/project has tasks/.test(m)) return "작업이 있어서 묶음으로 바꿀 수 없어요.";
  if (/group has children/.test(m)) return "하위 항목이 있어서 프로젝트로 바꿀 수 없어요.";
  if (/duplicate|exists|unique/i.test(m)) return "같은 이름이나 번호가 이미 있어요.";
  return m;
}

/* 알림 한 줄(화면 아래). 페이지마다 <Notice/>로 보여 준다. */
export interface NoticeAction { label: string; run: () => void }
let notice: { text: string; id: number; action?: NoticeAction } | null = null;
const subs = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
/** 단추가 붙으면 누를 틈을 두게 12초, 아니면 5초 보인다. */
export function say(text: string, action?: NoticeAction) {
  notice = { text, id: Date.now(), action };
  subs.forEach((f) => f());
  clearTimeout(timer);
  timer = setTimeout(() => { notice = null; subs.forEach((f) => f()); }, action ? 12000 : 5000);
}
export function clearNotice() {
  clearTimeout(timer);
  notice = null;
  subs.forEach((f) => f());
}

type CallVars = { method: string; path: string; body?: unknown };
/** 작업 하나를 고치다 다른 곳에서 먼저 바뀌어 409(version)가 났는지. 그럴 때만 「내 값으로 다시 저장」을 준다. */
export function keepMineTarget(e: unknown, v: CallVars): string | null {
  if (!(e instanceof ApiError) || e.status !== 409 || !/version/i.test(e.message)) return null;
  // 같은 경로로 지금 버전을 읽을 수 있는 것만: 작업·프로젝트(단계·라벨은 따로 읽는 길이 없다).
  if (v.method !== "PATCH" || !/^\/(tasks|projects)\/[^/?]+$/.test(v.path)) return null;
  const b = v.body as Record<string, unknown> | undefined;
  return b && typeof b.version === "number" ? v.path : null;
}
/** 지금 버전을 다시 읽어 내 값을 그 위에 다시 보낸다. 다른 곳에서 바꾼 다른 칸은 건드리지 않는다(보낸 칸만 덮는다). */
function keepMine(ws: string, v: CallVars, send: (v: CallVars) => void): NoticeAction {
  return {
    label: "내 값으로 다시 저장",
    run: () => {
      clearNotice();
      api<{ version: number }>(`/w/${ws}${v.path}`)
        .then((cur) => send({ ...v, body: { ...(v.body as object), version: cur.version } }))
        .catch((e) => say(errText(e)));
    },
  };
}
export function useNotice() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => notice);
}

/** 워크스페이스 경로 호출. 끝나면 그 워크스페이스와 여러 워크스페이스 목록(["x"])을 다시 읽는다. 실패는 알림으로. */
export function useCall(ws: string, opts: { quiet?: boolean } = {}) {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: ({ method, path, body }: { method: "POST" | "PATCH" | "PUT" | "DELETE"; path: string; body?: unknown }) =>
      api<unknown>(`/w/${ws}${path}`, body === undefined ? { method } : { method, body: JSON.stringify(body) }),
    onError: (e, v) => {
      if (opts.quiet) return;
      say(errText(e), keepMineTarget(e, v) ? keepMine(ws, v, (nv) => m.mutate(nv as typeof v)) : undefined);
    },
    onSettled: (_d, e, v) => {
      // 지운 작업의 상세·활동은 다시 읽지 않는다(서랍이 닫히기 전에 다시 읽어 404가 두 번 나던 것).
      const gone = !e && v.method === "DELETE" ? /^\/tasks\/([^/]+)$/.exec(v.path)?.[1] : undefined;
      if (gone) qc.removeQueries({ queryKey: [...w(ws), "task", gone] });
      return Promise.all([qc.invalidateQueries({ queryKey: ["w", ws] }), qc.invalidateQueries({ queryKey: ["x"] })]);
    },
  });
  return m;
}
/** 아무 워크스페이스나(내 작업처럼 행마다 다를 때). */
export function useAnyCall() {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: ({ ws, method, path, body }: { ws: string; method: "POST" | "PATCH" | "DELETE"; path: string; body?: unknown }) =>
      api<unknown>(`/w/${ws}${path}`, body === undefined ? { method } : { method, body: JSON.stringify(body) }),
    onError: (e, v) => say(errText(e), keepMineTarget(e, v) ? keepMine(v.ws, v, (nv) => m.mutate(nv as typeof v)) : undefined),
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: ["w"] }), qc.invalidateQueries({ queryKey: ["x"] })]),
  });
  return m;
}

export type { Task, LabelRef };
