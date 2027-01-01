// 업무 영역 공통 응답 모양. 기준: openspec/specs/shared-ledger/spec.md.
import type { Task } from "./types";

export type Actor = { kind: "user" | "system"; userId: string | null; name: string };
export type Assignee = { kind: "user"; userId: string; name: string };
export type AssigneeInput = { kind: "user"; userId: string };
export interface LabelRef { id: string; name: string; color: string }
export interface TaskRef { id: string; key: string | null; title: string; status: string }

export interface Stage {
  id: string; projectId: string; name: string; hint: string; color: string;
  wipLimit: number | null; countsAsDone: boolean; position: number; version: number; count: number;
}

export type WorkTask = Task & {
  key: string | null; stageId: string | null; urgency: 0 | 1 | 2 | 3 | null; startOn: string | null;
  estimateMinutes: number | null; isMilestone: boolean; parentId: string | null;
  originTaskId: string | null; createdBy: string | null; archivedAt: string | null;
};

export interface TaskCard {
  id: string; key: string | null; number: number | null; title: string; status: Task["status"]; stageId: string | null;
  projectId: string | null; parentId: string | null; position: number; version: number;
  roleId: string | null; roleColor: string | null; urgency: 0 | 1 | 2 | 3 | null; startOn: string | null; dueOn: string | null;
  isMilestone: boolean; estimateMinutes: number | null; labels: LabelRef[]; assignees: Assignee[];
  subtasks: { done: number; total: number }; commentCount: number; blockedBy: TaskRef[];
  completedAt?: string | null; archivedAt?: string | null;
}

export interface ProjectHeader {
  id: string; key: string; name: string; kind: "group" | "project"; status: "idea" | "todo" | "active" | "done";
  treeLevel?: "area" | "group" | "project" | "resource" | "archive" | null;
  wikiPage?: string | null;
  visibility?: "workspace" | "members"; summary: string;
  parentId: string | null; roleId: string | null; roleColor: string | null;
  goal: { id: string; title: string; progress: number | null } | null;
  startOn: string | null; dueOn: string | null; archivedAt: string | null; position: number; version: number;
  siblingCount: number;
}

export interface ActivityItem {
  id: string; taskId: string; kind: "comment" | "change"; actor: Actor; body: string;
  change: { field: string; from: string | null; to: string | null } | null;
  mentions: { userIds: string[] };
  createdAt: string; editedAt: string | null; version: number;
}

export interface Member { userId: string; displayName: string; email: string; role: "owner" | "member"; isMe: boolean }

export const URGENCY = ["낮음", "보통", "높음", "긴급"] as const;
