// 프로젝트·작업 화면의 순수 계산(트리 펼치기, 달력·간트 배치, 빠른 추가 해석, 멘션, 변경 문구).
import { addDays, weekStart } from "./dates";
import type { Assignee } from "./work";
import { josa } from "./josa";

/* ---------- 표기 ---------- */

/** "2026-12-08" → "12.8" */
export function dotDate(d: string): string {
  return `${Number(d.slice(5, 7))}.${Number(d.slice(8, 10))}`;
}

/** 분 → "2h 05m" (표·막대용). 0이면 "0h 00m". */
export function hm(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

/** 분 → "4시간 20분" (문장용). */
export function dur(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60), r = m % 60;
  if (h && r) return `${h}시간 ${r}분`;
  if (h) return `${h}시간`;
  return `${r}분`;
}

/** 마감 강조: 지남·이틀 안이면 강조. */
export function dueTone(dueOn: string | null, today: string, done = false): "over" | "soon" | "normal" | "none" {
  if (!dueOn) return "none";
  if (done) return "normal";
  if (dueOn < today) return "over";
  if (dueOn <= addDays(today, 2)) return "soon";
  return "normal";
}

/** 오늘부터 며칠 남았는지(음수 = 지남). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** 그 날이 든 주(일–토)가 몇 월 몇째 주인지. 토요일이 든 달로 센다. */
export function weekOfMonth(d: string): { month: number; week: number } {
  const sat = addDays(weekStart(d), 6);
  return { month: Number(sat.slice(5, 7)), week: Math.floor((Number(sat.slice(8, 10)) - 1) / 7) + 1 };
}

/** 백로그 기간 창 이름: "12월 1주–2주" 또는 "11월 4주–12월 1주". */
export function windowLabel(from: string, to: string): string {
  const a = weekOfMonth(from), b = weekOfMonth(to);
  if (a.month === b.month) return a.week === b.week ? `${a.month}월 ${a.week}주` : `${a.month}월 ${a.week}주–${b.week}주`;
  return `${a.month}월 ${a.week}주–${b.month}월 ${b.week}주`;
}

export const initials = (name: string) => (name.trim()[0] ?? "?").toUpperCase();

export function assigneeKey(a: Assignee): string {
  return `u:${a.userId}`;
}

/* ---------- 트리 ---------- */

export interface TreeNode {
  id: string; kind: "group" | "project"; key: string; name: string; summary: string;
  status: "idea" | "todo" | "active" | "done"; roleId: string | null; roleColor: string | null;
  goalId: string | null; dueOn: string | null; position: number;
  progress: number | null; openTasks: number; nextDueOn: string | null; children: TreeNode[];
}
export interface TreeWorkspace {
  id: string; slug: string; name: string; locked: boolean;
  roles: { id: string; name: string; color: string; position: number }[];
  nodes: TreeNode[];
}
export interface TreeRow {
  key: string; depth: number; kind: "role" | "group" | "project" | "locked" | "base";
  name: string; color: string | null; ws: TreeWorkspace; node: TreeNode | null;
  hasChildren: boolean; expanded: boolean;
}

const matches = (n: TreeNode, q: string) => n.name.toLowerCase().includes(q) || n.key.toLowerCase().includes(q);
function anyMatch(n: TreeNode, q: string): boolean {
  return matches(n, q) || n.children.some((c) => anyMatch(c, q));
}

/**
 * 트리를 화면 행으로 펼친다. 최상위 노드를 역할로 묶고(역할 › 묶음 › 프로젝트), 역할 없는 것은 맨 끝 `공용 부품`.
 * collapsed = 접은 행 key. q가 있으면 맞는 노드와 그 조상만 남기고 모두 펼친다.
 */
export function flattenTree(workspaces: TreeWorkspace[], collapsed: ReadonlySet<string>, q = ""): TreeRow[] {
  const query = q.trim().toLowerCase();
  const rows: TreeRow[] = [];
  const open = (key: string) => (query ? true : !collapsed.has(key));
  const pushNode = (n: TreeNode, depth: number, ws: TreeWorkspace, parentMatched: boolean) => {
    const selfMatch = !query || matches(n, query);
    if (query && !parentMatched && !anyMatch(n, query)) return;
    const kids = n.children;
    const key = `n:${n.id}`;
    const ex = open(key);
    rows.push({ key, depth, kind: n.kind, name: n.name, color: n.roleColor, ws, node: n, hasChildren: kids.length > 0, expanded: ex });
    if (ex) for (const c of [...kids].sort((a, b) => a.position - b.position)) pushNode(c, depth + 1, ws, parentMatched || (!!query && selfMatch));
  };
  const base: { n: TreeNode; ws: TreeWorkspace }[] = [];
  const locked: TreeWorkspace[] = [];
  // 역할은 워크스페이스를 넘나들어 한 줄로 세운다(위키 트리 순서 = 역할 자리 번호).
  for (const { ws, role: r } of orderedRoles(workspaces)) {
    const mine = [...ws.nodes].filter((n) => n.roleId === r.id).sort((a, b) => a.position - b.position);
    if (!mine.length) continue;
    const roleHit = !!query && r.name.toLowerCase().includes(query);
    if (query && !roleHit && !mine.some((n) => anyMatch(n, query))) continue;
    const key = `r:${ws.id}:${r.id}`;
    const ex = open(key);
    rows.push({ key, depth: 0, kind: "role", name: r.name, color: r.color, ws, node: null, hasChildren: true, expanded: ex });
    if (ex) for (const n of mine) pushNode(n, 1, ws, roleHit);
  }
  for (const ws of workspaces) {
    if (ws.locked) { locked.push(ws); continue; }
    const top = [...ws.nodes].sort((a, b) => a.position - b.position);
    for (const n of top) if (!n.roleId || !ws.roles.some((r) => r.id === n.roleId)) base.push({ n, ws });
  }
  for (const ws of locked) {
    if (query && !ws.name.toLowerCase().includes(query)) continue;
    rows.push({ key: `l:${ws.id}`, depth: 0, kind: "locked", name: ws.name, color: null, ws, node: null, hasChildren: false, expanded: false });
  }
  if (base.length && (!query || base.some(({ n }) => anyMatch(n, query)))) {
    const ex = open("base");
    rows.push({ key: "base", depth: 0, kind: "base", name: "일반", color: null, ws: base[0]!.ws, node: null, hasChildren: true, expanded: ex });
    if (ex) for (const { n, ws } of base) pushNode(n, 1, ws, false);
  }
  return rows;
}

/** 잠기지 않은 워크스페이스의 모든 역할을 자리 번호, 워크스페이스 순으로 한 줄에 세운다. */
export function orderedRoles(workspaces: TreeWorkspace[]): { ws: TreeWorkspace; role: TreeWorkspace["roles"][number] }[] {
  const out: { ws: TreeWorkspace; role: TreeWorkspace["roles"][number]; wi: number }[] = [];
  workspaces.forEach((ws, wi) => { if (!ws.locked) for (const role of ws.roles) out.push({ ws, role, wi }); });
  return out.sort((a, b) => a.role.position - b.role.position || a.wi - b.wi).map(({ ws, role }) => ({ ws, role }));
}

/** 끌어 놓기: from을 to 자리로 옮긴 새 순서. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  const out = [...list];
  const [x] = out.splice(from, 1);
  out.splice(to, 0, x as T);
  return out;
}

/** 노드의 형제(같은 부모, 최상위면 같은 역할)를 자리 순으로. */
export function siblingsOf(ws: TreeWorkspace, id: string): TreeNode[] | null {
  const walk = (list: TreeNode[]): TreeNode[] | null => {
    for (const n of list) {
      if (n.children.some((c) => c.id === id)) return [...n.children].sort((a, b) => a.position - b.position);
      const hit = walk(n.children);
      if (hit) return hit;
    }
    return null;
  };
  const top = ws.nodes.find((n) => n.id === id);
  if (top) return ws.nodes.filter((n) => n.roleId === top.roleId).sort((a, b) => a.position - b.position);
  return walk(ws.nodes);
}

/** 노드 수(잠기지 않은 워크스페이스, 하위 포함). */
export function countNodes(nodes: TreeNode[]): number {
  return nodes.reduce((s, n) => s + 1 + countNodes(n.children), 0);
}

/** id로 노드와 그 워크스페이스, 조상 경로를 찾는다. */
export function findNode(workspaces: TreeWorkspace[], id: string): { node: TreeNode; ws: TreeWorkspace; path: TreeNode[] } | null {
  for (const ws of workspaces) {
    const walk = (list: TreeNode[], path: TreeNode[]): { node: TreeNode; path: TreeNode[] } | null => {
      for (const n of list) {
        if (n.id === id) return { node: n, path };
        const hit = walk(n.children, [...path, n]);
        if (hit) return hit;
      }
      return null;
    };
    const hit = walk(ws.nodes, []);
    if (hit) return { ...hit, ws };
  }
  return null;
}

/** 묶음 고르기용: 워크스페이스의 group 노드를 들여쓰기와 함께. */
export function groupOptions(nodes: TreeNode[], depth = 0): { id: string; label: string }[] {
  return nodes.flatMap((n) => (n.kind === "group" ? [{ id: n.id, label: `${"  ".repeat(depth)}${n.name}` }, ...groupOptions(n.children, depth + 1)] : []));
}

/** 묶음 아래 모든 프로젝트(자손 포함)의 id 집합. */
export function collectDescendantProjectIds(nodes: TreeNode[], groupId: string): Set<string> {
  const out = new Set<string>();
  const collect = (list: TreeNode[]) => {
    for (const n of list) {
      if (n.kind === "project") out.add(n.id);
      collect(n.children);
    }
  };
  const find = (list: TreeNode[]): boolean => {
    for (const n of list) {
      if (n.id === groupId) {
        if (n.kind === "project") out.add(n.id);
        collect(n.children);
        return true;
      }
      if (find(n.children)) return true;
    }
    return false;
  };
  find(nodes);
  return out;
}

/** 진행 중 트리와 완료된 프로젝트/묶음 목록을 분리한다. 완료된 묶음 안에 진행 중 자손이 있으면 잃지 않게 남긴다. */
export function splitActiveAndDoneNodes(nodes: TreeNode[]): { active: TreeNode[]; done: TreeNode[] } {
  const done: TreeNode[] = [];
  const walk = (list: TreeNode[]): TreeNode[] => {
    const kept: TreeNode[] = [];
    for (const n of list) {
      const kids = walk(n.children);
      if (n.status === "done") {
        done.push({ ...n, children: [] });
        kept.push(...kids);
        continue;
      }
      kept.push({ ...n, children: kids });
    }
    return kept;
  };
  return { active: walk(nodes), done };
}

/** 워크스페이스에서 가장 먼저 열 활성 프로젝트 id. 없으면 첫 활성 묶음 id. */
export function firstActiveProjectId(ws: TreeWorkspace | undefined): string | null {
  if (!ws || ws.locked) return null;
  const pickProject = (list: TreeNode[]): string | null => {
    for (const n of [...list].sort((a, b) => a.position - b.position)) {
      if (n.status === "done") continue;
      if (n.kind === "project") return n.id;
      const hit = pickProject(n.children);
      if (hit) return hit;
    }
    return null;
  };
  return pickProject(ws.nodes) ?? ws.nodes.find((n) => n.status !== "done")?.id ?? null;
}

/** 완료된 작업은 최근 완료·마감·번호 순(최신이 위)으로 정렬한다. */
export function sortDoneTasks<T extends { completedAt?: string | null; dueOn: string | null; number: number | null; position: number }>(tasks: T[]): T[] {
  return [...tasks].sort((a, b) => {
    const ak = a.completedAt ?? a.dueOn ?? "";
    const bk = b.completedAt ?? b.dueOn ?? "";
    return bk.localeCompare(ak) || (b.number ?? 0) - (a.number ?? 0) || a.position - b.position;
  });
}

/* ---------- 달력 ---------- */

/** 그 달을 덮는 주의 일요일들(5 또는 6주). */
export function monthWeeks(date: string): string[] {
  const first = `${date.slice(0, 7)}-01`;
  const next = Number(date.slice(5, 7)) === 12 ? `${Number(date.slice(0, 4)) + 1}-01-01` : `${date.slice(0, 5)}${String(Number(date.slice(5, 7)) + 1).padStart(2, "0")}-01`;
  const last = addDays(next, -1);
  const weeks: string[] = [];
  for (let w = weekStart(first); w <= last; w = addDays(w, 7)) weeks.push(w);
  return weeks;
}

export interface CalBar { taskId: string; startOn: string | null; dueOn: string | null }
export interface PlacedBar<T> { bar: T; col: number; span: number; lane: number; from: string; to: string; clipLeft: boolean; clipRight: boolean }

/** 한 주(일요일 시작)에 걸친 막대를 칸과 줄로 놓는다. 긴 것·이른 것 먼저, 빈 줄 중 가장 위. */
export function layoutWeek<T extends CalBar>(bars: T[], week: string): PlacedBar<T>[] {
  const end = addDays(week, 6);
  const items = bars
    .map((bar) => {
      const s = bar.startOn ?? bar.dueOn, e = bar.dueOn ?? bar.startOn;
      if (!s || !e) return null;
      const a = s <= e ? s : e, b = s <= e ? e : s;
      if (b < week || a > end) return null;
      const from = a < week ? week : a, to = b > end ? end : b;
      return { bar, from, to, col: daysBetween(week, from), span: daysBetween(from, to) + 1, clipLeft: a < week, clipRight: b > end };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((x, y) => x.col - y.col || y.span - x.span);
  const lanes: number[] = []; // 줄마다 마지막으로 찬 칸
  return items.map((it) => {
    let lane = lanes.findIndex((lastCol) => lastCol < it.col);
    if (lane === -1) { lane = lanes.length; lanes.push(-1); }
    lanes[lane] = it.col + it.span - 1;
    return { ...it, lane };
  });
}

/* ---------- 간트 ---------- */

/** 기간 창(from부터 days일)에서 막대 위치. 창 밖이면 null. */
export function ganttBar(startOn: string | null, dueOn: string | null, from: string, days: number): { left: number; width: number; clipLeft: boolean; clipRight: boolean } | null {
  const s = startOn ?? dueOn, e = dueOn ?? startOn;
  if (!s || !e) return null;
  const a = daysBetween(from, s <= e ? s : e), b = daysBetween(from, s <= e ? e : s);
  if (b < 0 || a > days - 1) return null;
  const l = Math.max(0, a), r = Math.min(days - 1, b);
  return { left: l, width: r - l + 1, clipLeft: a < 0, clipRight: b > days - 1 };
}

/** 막대를 끌어 바꾼 날짜. edge=start면 시작만, due면 마감만, move면 둘 다. 시작이 마감을 넘지 않게 막는다. */
export function shiftDates(startOn: string | null, dueOn: string | null, edge: "start" | "due" | "move", delta: number): { startOn: string | null; dueOn: string | null } {
  if (!delta) return { startOn, dueOn };
  if (edge === "move") return { startOn: startOn && addDays(startOn, delta), dueOn: dueOn && addDays(dueOn, delta) };
  const s = startOn ?? dueOn, e = dueOn ?? startOn;
  if (!s || !e) return { startOn, dueOn };
  if (edge === "start") { const n = addDays(s, delta); return { startOn: n > e ? e : n, dueOn: e }; }
  const n = addDays(e, delta);
  return { startOn: s, dueOn: n < s ? s : n };
}

/* ---------- 보드 이동 ---------- */

/** 끌어 놓은 자리 → move의 afterTaskId. beforeId = 놓은 카드(그 앞에 넣음), null = 맨 뒤. */
export function afterIdFor(order: string[], dragged: string, beforeId: string | null): string | null {
  const rest = order.filter((id) => id !== dragged);
  if (beforeId === null) return rest.length ? rest[rest.length - 1]! : null;
  const i = rest.indexOf(beforeId);
  if (i <= 0) return null;
  return rest[i - 1]!;
}

/** 한 칸 위/아래로 옮길 때의 afterTaskId. 움직일 수 없으면 undefined. */
export function afterIdForStep(order: string[], id: string, dir: -1 | 1): string | null | undefined {
  const i = order.indexOf(id);
  if (i < 0) return undefined;
  const j = i + dir;
  if (j < 0 || j >= order.length) return undefined;
  const rest = order.filter((x) => x !== id);
  // 새 자리 j에 넣으려면 rest에서 j-1 뒤에 넣는다.
  return j === 0 ? null : rest[j - 1]!;
}

/** 배열에서 하나를 한 칸 옮긴 새 순서. */
export function moveInList<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const j = index + dir;
  if (j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[index], out[j]] = [out[j]!, out[index]!];
  return out;
}

/* ---------- 빠른 추가 ---------- */

export const URGENCY_WORDS: Record<string, 0 | 1 | 2 | 3> = { 낮음: 0, 보통: 1, 높음: 2, 긴급: 3 };

/** "제목 /우선 높음 /담당 나 /라벨 디자인" → 제목과 명령. 모르는 명령은 제목에 남긴다. */
export function parseQuickAdd(input: string): { title: string; urgency?: 0 | 1 | 2 | 3; assignee?: string; labels: string[] } {
  const out: { title: string; urgency?: 0 | 1 | 2 | 3; assignee?: string; labels: string[] } = { title: "", labels: [] };
  const parts = input.split(/\s+(?=\/)/);
  const title: string[] = [parts[0]!.startsWith("/") ? "" : parts.shift()!];
  for (const p of parts) {
    const m = /^\/(우선|담당|라벨)\s+(.+)$/.exec(p.trim());
    if (!m) { title.push(p); continue; }
    const v = m[2]!.trim();
    if (m[1] === "우선" && v in URGENCY_WORDS) out.urgency = URGENCY_WORDS[v];
    else if (m[1] === "담당") out.assignee = v;
    else if (m[1] === "라벨") out.labels.push(v);
    else title.push(p);
  }
  out.title = title.join(" ").trim();
  return out;
}

/* ---------- 멘션 ---------- */

/** 본문에 남아 있는 @이름으로 멘션 id를 모은다. 긴 이름부터 맞춘다. */
export function extractMentions(body: string, members: { userId: string; displayName: string }[]): { userIds: string[] } {
  const ids = members
    .filter((m) => m.displayName && new RegExp(`@${escapeRe(m.displayName)}(?![\\p{L}\\p{N}])`, "u").test(body))
    .map((m) => m.userId);
  return { userIds: [...new Set(ids)] };
}
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** 커서 앞의 "@글자" 조각. 없으면 null. */
export function mentionQuery(text: string, caret: number): { start: number; q: string } | null {
  const before = text.slice(0, caret);
  const m = /(^|\s)@([\p{L}\p{N}_]*)$/u.exec(before);
  if (!m) return null;
  return { start: caret - m[2]!.length - 1, q: m[2]! };
}

/* ---------- 변경 문구 ---------- */

const FIELD: Record<string, string> = {
  title: "제목을", project: "프로젝트를", status: "상태를", stage: "단계를", urgency: "우선순위를", startOn: "시작일을", dueOn: "마감일을",
  estimate: "예상 시간을", milestone: "마일스톤을", assignees: "담당을", labels: "라벨을", archived: "보관을",
};
const STATUS_WORD: Record<string, string> = { open: "할 일", in_progress: "진행", done: "완료", delegated: "위임", deferred: "연기", cancelled: "취소" };

/** 끝 글자 받침에 맞춰 "으로/로". 한글이 아니면 "(으)로". */
export function ro(word: string): string {
  const c = word.trim().slice(-1);
  const code = c.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return /[0-9]$/.test(c) ? ("013678".includes(c) ? "으로" : "로") : "(으)로";
  const jong = code % 28;
  return jong === 0 || jong === 8 ? "로" : "으로";
}

function showValue(field: string, v: string | null): string {
  if (v === null || v === "") return "없음";
  if (field === "status") return STATUS_WORD[v] ?? v;
  if (field === "estimate") return dur(Number(v));
  if (field === "milestone") return v === "true" ? "마일스톤" : "일반";
  if ((field === "startOn" || field === "dueOn") && /^\d{4}-\d{2}-\d{2}$/.test(v)) return `${Number(v.slice(5, 7))}월 ${Number(v.slice(8))}일`;
  return v;
}

/** change 행 → "상태를 검토 → 진행으로 바꿈". */
export function changeText(c: { field: string; from: string | null; to: string | null }): string {
  if (c.field === "archived") return c.to ? "보관함" : "보관을 풂";
  const name = FIELD[c.field] ?? `${c.field}${josa(c.field, "을")}`;
  const to = showValue(c.field, c.to);
  if (c.to === null || c.to === "") return `${name} 비움`;
  if (c.from === null || c.from === "") return `${name} ${to}${ro(to)} 정함`;
  return `${name} ${showValue(c.field, c.from)} → ${to}${ro(to)} 바꿈`;
}

/* ---------- 설명(간단한 마크다운) ---------- */

export type Block = { kind: "p"; text: string } | { kind: "ul" | "ol"; items: string[] } | { kind: "pre"; text: string } | { kind: "h"; text: string };

/** 문단·목록(-, 1.)·코드(```)·제목(#)만 푼다. */
export function mdBlocks(src: string): Block[] {
  const out: Block[] = [];
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  let i = 0;
  while (i < lines.length) {
    const l = lines[i]!;
    if (l.startsWith("```")) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i]!.startsWith("```")) buf.push(lines[i++]!);
      i++;
      out.push({ kind: "pre", text: buf.join("\n") });
    } else if (/^\s*[-*]\s+/.test(l)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i]!)) items.push(lines[i++]!.replace(/^\s*[-*]\s+/, ""));
      out.push({ kind: "ul", items });
    } else if (/^\s*\d+[.)]\s+/.test(l)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i]!)) items.push(lines[i++]!.replace(/^\s*\d+[.)]\s+/, ""));
      out.push({ kind: "ol", items });
    } else if (/^#{1,6}\s+/.test(l)) {
      out.push({ kind: "h", text: l.replace(/^#{1,6}\s+/, "") });
      i++;
    } else if (!l.trim()) {
      i++;
    } else {
      const buf: string[] = [];
      while (i < lines.length && lines[i]!.trim() && !/^(```|\s*[-*]\s+|\s*\d+[.)]\s+|#{1,6}\s+)/.test(lines[i]!)) buf.push(lines[i++]!);
      out.push({ kind: "p", text: buf.join("\n") });
    }
  }
  return out;
}

/** "**굵게**"와 "`코드`"를 조각으로. */
export function inlineParts(text: string): { kind: "t" | "b" | "code"; text: string }[] {
  const out: { kind: "t" | "b" | "code"; text: string }[] = [];
  const re = /\*\*([^*]+)\*\*|`([^`]+)`/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ kind: "t", text: text.slice(last, m.index) });
    out.push(m[1] !== undefined ? { kind: "b", text: m[1] } : { kind: "code", text: m[2]! });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ kind: "t", text: text.slice(last) });
  return out;
}

/* ---------- 내 작업 ---------- */

export const BUCKETS = ["overdue", "today", "week", "later", "done"] as const;
export type Bucket = (typeof BUCKETS)[number];

/** 묶음 key 순서를 지키며 묶는다. */
export function groupBy<T>(items: T[], key: (t: T) => string, order?: string[]): { key: string; items: T[] }[] {
  const m = new Map<string, T[]>();
  for (const k of order ?? []) m.set(k, []);
  for (const t of items) {
    const k = key(t);
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(t);
  }
  return [...m.entries()].map(([k, v]) => ({ key: k, items: v })).filter((g) => g.items.length > 0);
}

/** 프로젝트 key 규칙(서버와 같음). 이름에서 후보를 만든다. */
export const KEY_RE = /^[A-Z][A-Z0-9]{1,9}$/;
export function suggestKey(name: string, taken: ReadonlySet<string> = new Set()): string {
  const ascii = name.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const k = ascii.replace(/^[0-9]+/, "").slice(0, 4);
  if (k.length < 2) return "";
  // 같은 워크스페이스에 이미 있는 머리는 피한다(UX가 있으면 UX2).
  for (let i = 1; i < 100; i++) { const c = i === 1 ? k : `${k}${i}`; if (!taken.has(c)) return c; }
  return "";
}

/** 트리에 있는 번호 머리 전부. */
export function treeKeys(nodes: TreeNode[], out = new Set<string>()): Set<string> {
  for (const n of nodes) { if (n.key) out.add(n.key); treeKeys(n.children, out); }
  return out;
}

/* ---------- 요약 칸의 바깥 링크 ---------- */

export type SummaryLink = { kind: "GitHub" | "Drive" | "로컬" | "Wiki"; name: string; url: string };

const LINK_LINE = /^(GitHub|Drive|로컬|Wiki) (.*): ((?:https|vscode):\/\/\S+)$/;

/** 요약 칸에 적은 "GitHub 이름: URL" 줄을 링크로 분리한다. 나머지 줄은 글로 남긴다. */
export function summaryParts(summary: string): { text: string[]; links: SummaryLink[] } {
  const text: string[] = [];
  const links: SummaryLink[] = [];
  for (const line of summary.split("\n")) {
    const m = LINK_LINE.exec(line.trim());
    if (m) links.push({ kind: m[1] as SummaryLink["kind"], name: m[2] ?? "", url: m[3] ?? "" });
    else if (line.trim()) text.push(line.trim());
  }
  return { text, links };
}
