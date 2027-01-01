// 서버 응답 타입. server/*.blood 응답 계약과 맞춘다.

export type TaskStatus = "open" | "in_progress" | "blocked" | "done" | "delegated" | "deferred" | "cancelled";

export interface Me { id: string; email: string; displayName: string; hasPassword?: boolean; hasGoogle?: boolean }
export type WorkspaceKind = "personal" | "team";
export interface Workspace { id: string; slug: string; name: string; locked: boolean; role: string; kind: WorkspaceKind; unread?: number }

/** 마지막으로 연 워크스페이스 주소(slug). 첫 화면이 이곳을 먼저 연다. */
export const lastWorkspaceKey = (userId: string) => "accord.lastWs." + userId;

/** 첫 화면에 열 워크스페이스: 마지막으로 연 곳 → 잠기지 않은 개인 → 잠기지 않은 첫 곳 → 첫 곳. */
export function pickHomeWorkspace(list: Workspace[], last: string | null): Workspace | undefined {
  const open = list.filter((w) => !w.locked);
  return open.find((w) => w.slug === last) ?? open.find((w) => w.kind === "personal") ?? open[0] ?? list[0];
}
export interface LifeRole { id: string; name: string; color: string; position: number; statement?: string; archived?: boolean; version?: number; valueIds?: string[]; goalCount?: number }
export interface Project { id: string; parentId: string | null; key: string; name: string; roleId: string | null; position: number }
export interface RecordGroup { id: string; name: string; position: number; count: number }

export type Recurrence = "daily" | "weekdays" | "weekly" | "monthly" | "yearly";
export const RECURRENCE_LABEL: Record<Recurrence, string> = {
  daily: "매일",
  weekdays: "평일(월–금)",
  weekly: "매주",
  monthly: "매월",
  yearly: "매년",
};

export interface Task {
  id: string;
  projectId: string | null;
  number: number | null;
  title: string;
  description: string;
  status: TaskStatus;
  priorityLetter: "A" | "B" | "C" | null;
  priorityNumber: number | null;
  plannedOn: string | null;
  dueOn: string | null;
  roleId: string | null;
  position: number;
  completedAt: string | null;
  major?: boolean;
  goalId?: string | null;
  carryCount?: number;
  delegatedTo?: string;
  statusReason?: string;
  followUpOn?: string | null;
  recurrence?: Recurrence | null;
  recurrenceUntil?: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface CalEvent {
  id: string;
  kind: "appointment" | "block";
  title: string;
  startsAt: string;
  endsAt: string;
  roleId: string | null;
  taskId: string | null;
  location: string;
  note: string;
  version: number;
  /** 하루 종일 일정. 시간축이 아니라 맨 위 「종일」 칸에 둔다. */
  allDay?: boolean;
  recurrence?: Recurrence | null;
  recurrenceUntil?: string | null;
  alarmMinutes?: number | null;
}

export interface RecordAttachment {
  name: string;
  mime: string;
  size: number;
  dataUrl: string;
}

export interface LedgerRecord {
  id: string;
  groupId: string | null;
  recordedOn: string;
  title: string;
  body: string;
  source: "manual" | "inbox" | "voice" | "mail";
  createdAt: string;
  nextCheckOn: string | null;
  resolvedAt: string | null;
  version: number;
  location?: string;
  attachments?: RecordAttachment[];
}

export type InboxState = "untriaged" | "waiting" | "later" | "resolved" | "discarded";
export interface InboxItem {
  id: string;
  body: string;
  state: InboxState;
  nextCheckOn: string | null;
  resolvedKind: "task" | "event" | "record" | "goal_step" | null;
  resolvedId: string | null;
  createdAt: string;
  version: number;
}

export const STATUS_MARK: Record<TaskStatus, string> = {
  open: "",
  in_progress: "•",
  blocked: "‖",
  done: "✓",
  delegated: "◎",
  deferred: "→",
  cancelled: "✕",
};

export const STATUS_LABEL: Record<TaskStatus, string> = {
  open: "할 일",
  in_progress: "진행",
  blocked: "멈춤",
  done: "완료",
  delegated: "위임",
  deferred: "연기",
  cancelled: "취소",
};

export interface RecordSummary { total: number; voice: number; open: number }

export interface CoreValue { id: string; name: string; description: string; position: number; version: number; goalCount: number; roleCount: number }
export interface MissionVersion { id: string; kind: "personal" | "family" | "company"; body: string; createdAt: string }
export type DirectionStatus = "exploring" | "confirmed" | "hold";
export interface DirectionNote { id: string; writtenOn: string; title?: string; body: string; status?: DirectionStatus; createdAt: string; version: number }
export type GoalStatus = "active" | "achieved" | "hold" | "dropped";
export interface GoalStep {
  id: string; title: string; dueOn: string | null; taskId: string | null; projectId: string | null; eventId?: string | null; doneAt: string | null; position: number; version: number;
  link: { kind: "task" | "project" | null; label: string; done: boolean } | null;
}
export interface Goal {
  id: string; title: string; statement: string; status: GoalStatus; dueOn: string | null; measure: string; unit: string;
  targetValue: number | null; currentValue: number | null; position: number; version: number; roleIds: string[]; valueIds: string[];
  steps: GoalStep[]; progress: number | null;
  evidence?: { doneTasks: number; projectDone?: number; projectTotal?: number; focusMinutes?: number; doneTaskTitles?: string[] };
  createdAt?: string; updatedAt?: string;
}
export interface CompassGoal { id: string; roleId: string | null; goalId: string | null; projectId?: string | null; title: string; day: number | null; done: boolean; position: number; version: number }
export interface CompassWeek {
  weekStart: string; sawPhysical: string; sawSocial: string; sawMental: string; sawSpiritual: string; sawDone: boolean[]; reflection: string; version: number;
  goals: CompassGoal[];
  lastWeek: { plannedHours: number; focusMinutes: number; doneTasks: number; totalTasks: number; carried: number; unfinishedTitles?: string[]; activeProjectCount?: number };
}
export interface CompassReviewRow { roleId: string; goals: CompassGoal[]; plannedHours: number; focusMinutes: number; doneTasks: number; totalTasks: number }
