// 수동 실제 시간 기록 추가·수정·삭제 훅.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type { Activity, Category } from "./activity";
import type { Task } from "./types";

export type Attribution = "none" | "proposed" | "confirmed" | "personal";
export type AttributedActivity = Activity & {
  roleId: string | null; projectId: string | null; taskId: string | null;
  attribution: Attribution; source: "recorder" | "timer" | "manual"; version: number;
  categoryRule?: boolean;
  projectBy?: "rule" | "folder" | "label" | "name" | null;
};

export function useOpenProjectTasks(ws: string, projectId: string | null) {
  return useQuery({
    queryKey: ["w", ws, "tasks", "project-open", projectId],
    queryFn: () => api<Task[]>(`/w/${ws}/tasks?projectId=${projectId}&status=open`),
    enabled: !!projectId,
  });
}

function useDone(ws: string) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["w", ws] });
}

export interface NewManualActivity {
  startedAt: string;
  endedAt: string;
  app: string;
  detail?: string;
  category?: Category;
  roleId?: string | null;
  projectId?: string | null;
  taskId?: string | null;
  attribution?: "personal" | "confirmed";
}

export type UpdateActivityBody = {
  id: string;
  version: number;
  startedAt?: string;
  endedAt?: string;
  app?: string;
  detail?: string;
  category?: Category;
  roleId?: string | null;
  projectId?: string | null;
  taskId?: string | null;
  attribution?: "personal" | "confirmed" | "none";
};

export function useCreateActivity(ws: string) {
  const done = useDone(ws);
  return useMutation({
    mutationFn: (body: NewManualActivity) => api<AttributedActivity>(`/w/${ws}/activity`, { method: "POST", body: JSON.stringify(body) }),
    onSettled: done,
  });
}

export function useUpdateActivity(ws: string) {
  const done = useDone(ws);
  return useMutation({
    mutationFn: ({ id, ...body }: UpdateActivityBody) => api<AttributedActivity>(`/w/${ws}/activity/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSettled: done,
  });
}

export function useDeleteActivity(ws: string) {
  const done = useDone(ws);
  return useMutation({
    mutationFn: (id: string) => api(`/w/${ws}/activity/${id}`, { method: "DELETE" }),
    onSettled: done,
  });
}
