import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { addDays, kstDayRange, todayKst } from "./dates";
import type { AttributedActivity } from "./q-time";
import { createVersionQueue, stripUndefined } from "./task-queue";
import type { CalEvent, CompassReviewRow, CompassWeek, CoreValue, DirectionNote, Goal, InboxItem, LedgerRecord, LifeRole, Me, MissionVersion, Project, RecordGroup, RecordSummary, Task, Workspace } from "./types";

const json = (body: unknown) => ({ body: JSON.stringify(body) });

export const keys = {
  me: ["me"] as const,
  workspaces: ["workspaces"] as const,
  ws: (ws: string) => ["w", ws] as const,
};

export function useMe() {
  return useQuery({ queryKey: keys.me, queryFn: () => api<Me>("/me"), retry: false, staleTime: 60_000, refetchOnWindowFocus: "always" });
}
export function useWorkspaces() {
  return useQuery({ queryKey: keys.workspaces, queryFn: () => api<Workspace[]>("/workspaces"), staleTime: 60_000 });
}
export function useRoles(ws: string, all = false) {
  return useQuery({ queryKey: [...keys.ws(ws), "roles", all], queryFn: () => api<LifeRole[]>(`/w/${ws}/roles${all ? "?all=true" : ""}`), staleTime: 60_000 });
}
export function useProjects(ws: string) {
  return useQuery({ queryKey: [...keys.ws(ws), "projects"], queryFn: () => api<Project[]>(`/w/${ws}/projects`), staleTime: 60_000 });
}
export function useDayTasks(ws: string, date: string) {
  return useQuery({ queryKey: [...keys.ws(ws), "tasks", "day", date], queryFn: () => api<Task[]>(`/w/${ws}/tasks?plannedOn=${date}`) });
}
/** 그날로 가져올 「못 끝낸 일」은 이 날짜 전에 잡힌 열린 일. 앞날을 볼 때는 오늘까지 잡힌 것만 센다.
 * 밤에 내일을 짜며 오늘 못 끝낸 일을 옮길 수 있게 오늘은 넣고, 모레·글피에 잡아 둔 일은 아직 못 끝낸 게 아니라 뺀다. */
export function carryCutoff(date: string, today = todayKst()): string {
  const tomorrow = addDays(today, 1);
  return date < tomorrow ? date : tomorrow;
}
export function useCarryTasks(ws: string, date: string) {
  const before = carryCutoff(date);
  return useQuery({ queryKey: [...keys.ws(ws), "tasks", "carry", before], queryFn: () => api<Task[]>(`/w/${ws}/tasks?carryBefore=${before}`) });
}
export function useDayEvents(ws: string, date: string) {
  const { from, to } = kstDayRange(date);
  return useQuery({
    queryKey: [...keys.ws(ws), "events", date],
    queryFn: () => api<CalEvent[]>(`/w/${ws}/events?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
  });
}
export function useActivity(ws: string, from: string, to: string) {
  return useQuery({
    queryKey: [...keys.ws(ws), "activity", from, to],
    queryFn: () => api<AttributedActivity[]>(`/w/${ws}/activity?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
  });
}
export function useTasksRange(ws: string, from: string, to: string) {
  return useQuery({ queryKey: [...keys.ws(ws), "tasks", "range", from, to], queryFn: () => api<Task[]>(`/w/${ws}/tasks?from=${from}&to=${to}`) });
}
export function useEventsRange(ws: string, from: string, to: string) {
  return useQuery({
    queryKey: [...keys.ws(ws), "events", "range", from, to],
    queryFn: () => api<CalEvent[]>(`/w/${ws}/events?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
  });
}
export function useRecordsRange(ws: string, from: string, to: string) {
  return useQuery({ queryKey: [...keys.ws(ws), "records", "range", from, to], queryFn: () => api<LedgerRecord[]>(`/w/${ws}/records?from=${from}&to=${to}`) });
}
export function useRecordGroups(ws: string) {
  return useQuery({ queryKey: [...keys.ws(ws), "record-groups"], queryFn: () => api<RecordGroup[]>(`/w/${ws}/record-groups`) });
}
export function useRecords(ws: string, filter: { on?: string; groupId?: string; source?: string; open?: boolean; q?: string }, enabled = true) {
  const q = new URLSearchParams();
  if (filter.q) q.set("q", filter.q);
  if (filter.on) q.set("on", filter.on);
  if (filter.groupId) q.set("groupId", filter.groupId);
  if (filter.source) q.set("source", filter.source);
  if (filter.open) q.set("open", "true");
  return useQuery({ queryKey: [...keys.ws(ws), "records", filter], queryFn: () => api<LedgerRecord[]>(`/w/${ws}/records?${q}`), enabled });
}
export function useRecordSummary(ws: string) {
  return useQuery({ queryKey: [...keys.ws(ws), "records", "summary"], queryFn: () => api<RecordSummary>(`/w/${ws}/records/summary`) });
}
export function useInbox(ws: string) {
  return useQuery({ queryKey: [...keys.ws(ws), "inbox"], queryFn: () => api<InboxItem[]>(`/w/${ws}/inbox`) });
}

/** 워크스페이스 안의 모든 목록을 다시 읽게 한다. 변경이 여러 목록에 걸치기 때문이다. */
function useInvalidateWs(ws: string) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: keys.ws(ws) });
}

export function useCreateTask(ws: string) {
  const done = useInvalidateWs(ws);
  return useMutation({ mutationFn: (body: Partial<Task> & { title: string }) => api<Task>(`/w/${ws}/tasks`, { method: "POST", ...json(body) }), onSettled: done });
}
const taskQueue = createVersionQueue();

function patchTaskCaches(qc: QueryClient, taskQueriesKey: readonly unknown[], id: string, patch: Partial<Task>) {
  qc.setQueriesData({ queryKey: taskQueriesKey }, (old: unknown) => {
    if (!Array.isArray(old)) return old;
    let changed = false;
    const next = old.map((item: unknown) => {
      if (item && typeof item === "object" && (item as { id?: unknown }).id === id) {
        changed = true;
        return { ...(item as Task), ...patch };
      }
      return item;
    });
    return changed ? next : old;
  });
}

export function useUpdateTask(ws: string) {
  const qc = useQueryClient();
  const done = useInvalidateWs(ws);
  const taskQueriesKey = [...keys.ws(ws), "tasks"] as const;
  return useMutation({
    mutationFn: ({ id, version, ...body }: Partial<Task> & { id: string; version: number }) => {
      const cleanPatch = stripUndefined(body);
      void qc.cancelQueries({ queryKey: taskQueriesKey });
      patchTaskCaches(qc, taskQueriesKey, id, cleanPatch);
      return taskQueue.enqueue(
        `${ws}:${id}`,
        version,
        (effectiveVersion) =>
          api<Task>(`/w/${ws}/tasks/${id}`, { method: "PATCH", ...json({ ...cleanPatch, version: effectiveVersion }) }),
        {
          onSaved: (saved, remaining) => {
            if (remaining === 0) {
              patchTaskCaches(qc, taskQueriesKey, id, saved);
              void done();
            } else {
              patchTaskCaches(qc, taskQueriesKey, id, { version: saved.version });
            }
          },
          onFailed: () => {
            void done();
          },
        },
      );
    },
  });
}
export function useDeleteTask(ws: string) {
  const done = useInvalidateWs(ws);
  return useMutation({ mutationFn: (id: string) => api<void>(`/w/${ws}/tasks/${id}`, { method: "DELETE" }), onSettled: done });
}

export interface TaskActivityEntry {
  id: string;
  taskId: string;
  kind: "change" | "comment";
  actor: { kind: string; userId: string | null; name: string };
  body: string;
  change: { field: string; from: string | null; to: string | null } | null;
  createdAt: string;
}

export function useTaskActivity(ws: string, taskId: string | null) {
  return useQuery({
    queryKey: [...keys.ws(ws), "tasks", "activity", taskId ?? ""],
    queryFn: () => api<TaskActivityEntry[]>(`/w/${ws}/tasks/${taskId}/activity`),
    enabled: Boolean(taskId),
  });
}

export function useAddTaskComment(ws: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) =>
      api<TaskActivityEntry>(`/w/${ws}/tasks/${taskId}/comments`, { method: "POST", ...json({ body }) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...keys.ws(ws), "tasks", "activity", taskId] });
    },
  });
}
export function useCreateEvent(ws: string) {
  const done = useInvalidateWs(ws);
  return useMutation({
    mutationFn: (body: Pick<CalEvent, "title" | "startsAt" | "endsAt"> & Partial<CalEvent>) =>
      api<CalEvent>(`/w/${ws}/events`, { method: "POST", ...json(body) }),
    onSettled: done,
  });
}
export function useUpdateEvent(ws: string) {
  const done = useInvalidateWs(ws);
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<CalEvent> & { id: string; version: number }) =>
      api<CalEvent>(`/w/${ws}/events/${id}`, { method: "PATCH", ...json(body) }),
    onSettled: done,
  });
}
export function useDeleteEvent(ws: string) {
  const done = useInvalidateWs(ws);
  return useMutation({ mutationFn: (id: string) => api<void>(`/w/${ws}/events/${id}`, { method: "DELETE" }), onSettled: done });
}
export function useCreateRecord(ws: string) {
  const done = useInvalidateWs(ws);
  return useMutation({
    mutationFn: (body: Pick<LedgerRecord, "title" | "recordedOn"> & Partial<LedgerRecord>) =>
      api<LedgerRecord>(`/w/${ws}/records`, { method: "POST", ...json(body) }),
    onSettled: done,
  });
}
export function useUpdateRecord(ws: string) {
  const done = useInvalidateWs(ws);
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<Omit<LedgerRecord, "resolvedAt">> & { id: string; version: number; resolved?: boolean }) =>
      api<LedgerRecord>(`/w/${ws}/records/${id}`, { method: "PATCH", ...json(body) }),
    onSettled: done,
  });
}
export function useDeleteRecord(ws: string) {
  const done = useInvalidateWs(ws);
  return useMutation({ mutationFn: (id: string) => api<void>(`/w/${ws}/records/${id}`, { method: "DELETE" }), onSettled: done });
}
export function useCapture(ws: string) {
  const done = useInvalidateWs(ws);
  return useMutation({ mutationFn: (body: string) => api<InboxItem>(`/w/${ws}/inbox`, { method: "POST", ...json({ body }) }), onSettled: done });
}
export function useUpdateInbox(ws: string) {
  const done = useInvalidateWs(ws);
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; version: number; state?: InboxItem["state"]; nextCheckOn?: string | null; body?: string }) =>
      api<InboxItem>(`/w/${ws}/inbox/${id}`, { method: "PATCH", ...json(body) }),
    onSettled: done,
  });
}
export type ConvertTarget =
  | { to: "task"; title?: string; plannedOn?: string | null; major?: boolean; roleId?: string | null; projectId?: string | null; priorityLetter?: string; priorityNumber?: number }
  | { to: "event"; title?: string; startsAt: string; endsAt: string; roleId?: string | null }
  | { to: "record"; title?: string; recordedOn: string; groupId?: string | null }
  | { to: "goalStep"; title?: string; goalId: string; dueOn?: string | null };
export function useConvertInbox(ws: string) {
  const done = useInvalidateWs(ws);
  return useMutation({
    mutationFn: ({ id, version, target }: { id: string; version: number; target: ConvertTarget }) =>
      api<{ item: InboxItem; created: unknown }>(`/w/${ws}/inbox/${id}/convert`, { method: "POST", ...json({ ...target, version }) }),
    onSettled: done,
  });
}
export function useGroupMutations(ws: string) {
  const done = useInvalidateWs(ws);
  return {
    create: useMutation({ mutationFn: (name: string) => api<RecordGroup>(`/w/${ws}/record-groups`, { method: "POST", ...json({ name }) }), onSettled: done }),
    rename: useMutation({ mutationFn: ({ id, name }: { id: string; name: string }) => api<RecordGroup>(`/w/${ws}/record-groups/${id}`, { method: "PATCH", ...json({ name }) }), onSettled: done }),
    remove: useMutation({ mutationFn: (id: string) => api<void>(`/w/${ws}/record-groups/${id}`, { method: "DELETE" }), onSettled: done }),
  };
}

/* ---------- 플래너(원칙·목표·주요업무·주간 기준) ---------- */
export function useValues(ws: string) {
  return useQuery({ queryKey: [...keys.ws(ws), "values"], queryFn: () => api<CoreValue[]>(`/w/${ws}/values`) });
}
export function useMissions(ws: string, kind: string) {
  return useQuery({ queryKey: [...keys.ws(ws), "missions", kind], queryFn: () => api<MissionVersion[]>(`/w/${ws}/missions?kind=${kind}`) });
}
export function useDirectionNotes(ws: string) {
  return useQuery({ queryKey: [...keys.ws(ws), "direction-notes"], queryFn: () => api<DirectionNote[]>(`/w/${ws}/direction-notes`) });
}
export function useGoals(ws: string, status?: string) {
  return useQuery({ queryKey: [...keys.ws(ws), "goals", status ?? "all"], queryFn: () => api<Goal[]>(`/w/${ws}/goals${status ? `?status=${status}` : ""}`) });
}
export function useMajorTasks(ws: string, status: "open" | "closed") {
  return useQuery({ queryKey: [...keys.ws(ws), "tasks", "major", status], queryFn: () => api<Task[]>(`/w/${ws}/tasks?major=true&status=${status}`) });
}
export function useCompass(ws: string, weekStart: string) {
  return useQuery({ queryKey: [...keys.ws(ws), "compass", weekStart], queryFn: () => api<CompassWeek>(`/w/${ws}/compass/${weekStart}`) });
}
export function useCompassReview(ws: string, weekStart: string, enabled: boolean) {
  return useQuery({
    queryKey: [...keys.ws(ws), "compass", weekStart, "review"],
    queryFn: () => api<{ roles: CompassReviewRow[]; total?: Record<string, number> } | CompassReviewRow[]>(`/w/${ws}/compass/${weekStart}/review`),
    enabled,
  });
}
/** 간단한 호출용: 변경 후 워크스페이스 목록을 다시 읽는다. */
export function useWsCall(ws: string) {
  const done = useInvalidateWs(ws);
  return useMutation({
    mutationFn: ({ method, path, body }: { method: "POST" | "PATCH" | "PUT" | "DELETE"; path: string; body?: unknown }) =>
      api<unknown>(`/w/${ws}${path}`, body === undefined ? { method } : { method, ...json(body) }),
    onSettled: done,
  });
}
