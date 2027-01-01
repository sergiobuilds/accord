// 팀 LLM 위키 · CLI 활동 API 훅 및 경량 마크다운 파서.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { getLang, type Lang } from "./i18n";

export type ParaLevel = "inbox" | "project" | "area" | "resource" | "archive";
export type WikiLayer = "l1" | "l2" | "l3";

export const LAYER_LABEL: Record<WikiLayer, string> = {
  l1: "L1 브리핑",
  l2: "L2 지식",
  l3: "L3 원본",
};

export const PARA_LABEL: Record<ParaLevel, string> = {
  inbox: "Inbox",
  project: "Projects",
  area: "Areas",
  resource: "Resources",
  archive: "Archives",
};

export interface WikiNoteSummary {
  id: string;
  workspaceId: string;
  projectId: string | null;
  paraLevel: ParaLevel;
  layer: WikiLayer;
  entityKind: string;
  immutable: boolean;
  chars?: number;
  path: string;
  title: string;
  tags: string[];
  links: string[];
  editedByKind: "human" | "agent";
  editedByName: string;
  version: number;
  updatedAt: string;
}

export interface WikiRevision {
  id: string;
  version: number;
  title: string;
  content: string;
  editedByKind: "human" | "agent";
  editedByName: string;
  summary: string;
  createdAt: string;
}

export interface WikiNoteDetail extends WikiNoteSummary {
  content: string;
  frontmatter: Record<string, unknown>;
  backlinks: { id: string; title: string; path: string; paraLevel: ParaLevel }[];
  connectedTasks: { id: string; title: string; status: string; dueOn: string | null }[];
  revisions: WikiRevision[];
}

export interface WikiGraphNode {
  id: string;
  title: string;
  path: string;
  paraLevel: ParaLevel;
  editedByKind: "human" | "agent";
}

export interface WikiGraphEdge {
  source: string;
  target: string;
}

export interface WikiLintReport {
  brokenLinks: { noteId: string; noteTitle: string; target: string }[];
  orphans: { id: string; title: string; path: string }[];
}

export interface WikiGraphResponse {
  nodes: WikiGraphNode[];
  edges: WikiGraphEdge[];
  health: WikiLintReport;
}

export interface CliActivityItem {
  id: string;
  provider: string;
  sessionKey: string;
  folder: string;
  projectId: string | null;
  branch: string | null;
  model: string | null;
  turns: number;
  activeSeconds: number;
  files: string[];
  commits: string[];
  prompts: string[];
  outcome: string | null;
  startedAt: string;
  endedAt: string;
}

export function useWikiNotes(ws: string, projectId?: string) {
  const qs = projectId ? `?projectId=${encodeURIComponent(projectId)}` : "";
  return useQuery({
    queryKey: ["w", ws, "wiki", "notes", projectId ?? ""],
    queryFn: () => api<WikiNoteSummary[]>(`/w/${ws}/wiki/notes${qs}`),
  });
}

export function useWikiNote(ws: string, id: string | null) {
  return useQuery({
    queryKey: ["w", ws, "wiki", "note", id],
    queryFn: () => api<WikiNoteDetail>(`/w/${ws}/wiki/notes/${id}`),
    enabled: Boolean(id),
  });
}

export function useWikiGraph(ws: string) {
  return useQuery({
    queryKey: ["w", ws, "wiki", "graph"],
    queryFn: () => api<WikiGraphResponse>(`/w/${ws}/wiki/graph`),
  });
}

export interface BriefingNoteRef {
  id: string;
  path: string;
  title: string;
  content: string;
  chars: number;
  updatedAt: string;
}

export interface BriefingResponse {
  budgetChars: number;
  pendingProposals: number;
  coreContext: BriefingNoteRef | null;
  memoryBriefing: BriefingNoteRef | null;
  schema: BriefingNoteRef | null;
  ledger: {
    roles: { id: string; name: string; statement: string }[];
    goals: { id: string; title: string; status: string; dueOn: string | null }[];
    projects: { id: string; key: string; name: string; treeLevel: string | null; status: string; parentId: string | null }[];
    openTasks: { id: string; title: string; status: string; dueOn: string | null; plannedOn: string | null }[];
  };
  promptText: string;
}

export interface DreamOp {
  id: string;
  kind: "create_role" | "create_goal" | "create_project" | "create_task" | "upsert_wiki";
  label: string;
  summary: string;
  before: string;
  after: string;
  payload: Record<string, unknown>;
}

export interface DreamProposal {
  id: string;
  workspaceId: string;
  sourceNoteId: string | null;
  sourceKind: string;
  title: string;
  summary: string;
  status: "pending" | "applied" | "rejected" | "reverted";
  ops: DreamOp[];
  snapshot: Record<string, unknown>;
  createdByName: string;
  createdAt: string;
  appliedAt: string | null;
  revertedAt: string | null;
}

export const MASTER_BOOTSTRAP_PROMPT_KO = `지금까지 나와 나눈 모든 대화를 바탕으로, 내가 새해(2027) 프로젝트 ledger와 개인 AI 브리핑(Accord)을 1분 만에 세팅할 수 있도록 아래 형식 그대로 정리해 줘. 추측은 빼고 실제 대화에서 확인된 사실만 써 줘.

## 정체성
- (내가 어떤 사람이고 무엇을 만드는지 1~2문장)

## 역할
- (삶과 일의 핵심 역할 3~5개, 예: 창업가, 개발자, 건강관리자)

## 신년 목표
- (2027년에 꼭 달성할 구체적 목표 3~5개)

## 프로젝트
- (현재 진행 중이거나 올해 추진할 프로젝트 이름 3~6개)

## 사람
- (함께 일하거나 중요한 협업 파트너·인물 이름 2~5명)

## 이번 주 할 일
- (당장 이번 주에 착수할 구체적 실행 항목 3~5개)

## 작업 원칙
- (내가 AI에게 자주 교정했던 선호·기준·반복 실수 방지 규칙 3~5개)`;

export const MASTER_BOOTSTRAP_PROMPT_EN = `Based on our past conversations, summarize my context in the exact Markdown format below so I can bootstrap my Accord planner ledger and AI briefing in one minute. Omit speculation and include only verified facts from our chats.

## Identity
- (1–2 sentences describing who I am and what I build)

## Roles
- (3–5 core life and work roles, e.g., Founder, Developer, Health)

## Goals
- (3–5 concrete goals to achieve in 2027)

## Projects
- (3–6 active or upcoming project names for this year)

## People
- (2–5 key collaborators or contacts)

## Tasks This Week
- (3–5 concrete action items to start this week)

## Working Principles
- (3–5 preferences, standards, or recurring rules I often remind AI to follow)`;

export const SAMPLE_BOOTSTRAP_ANSWER_KO = `## 정체성
사람과 AI 에이전트가 같은 ledger 위에서 협업하는 경량 오픈소스 도구를 만드는 제품 빌더.

## 역할
- 제품 빌더
- 개발자
- 건강관리자

## 신년 목표
- Accord 오픈소스 공개 및 첫 500 스타 달성
- 주 4회 근력·유산소 운동 루틴 40주 이상 유지

## 프로젝트
- Accord 오픈소스 런칭
- AI 워크플로우 실전 가이드

## 사람
- 민수
- 서연

## 이번 주 할 일
- Accord README와 1분 온보딩 데모 영상 녹화
- Claude Code용 accord-hook.sh 연동 테스트

## 작업 원칙
- 결론과 실행 결과를 먼저 제시하고 세부 근거는 뒤에 둔다
- AI 변경 제안은 반드시 항목별 체크 승인 후 반영하고 되돌릴 수 있게 둔다
- 완료 보고 전 실제 테스트와 화면을 직접 확인한다`;

export const SAMPLE_BOOTSTRAP_ANSWER_EN = `## Identity
Product builder creating a lightweight open-source workspace where humans and AI agents collaborate on a shared ledger.

## Roles
- Product Builder
- Developer
- Health

## Goals
- Ship Accord open-source release and reach 500 stars
- Maintain a 4x/week strength and cardio routine for 40+ weeks

## Projects
- Accord Open-Source Launch
- Agentic Workflow Field Guide

## People
- Alex
- Mina

## Tasks This Week
- Record 1-minute onboarding walkthrough and polish README
- Verify accord-hook.sh integration with Claude Code and Codex

## Working Principles
- Lead with conclusions and verified results before supporting details
- Stage all agent edits through the Approval Queue with one-click revert
- Run checks and verify rendered output before reporting completion`;

export const MASTER_BOOTSTRAP_PROMPT = MASTER_BOOTSTRAP_PROMPT_KO;
export const SAMPLE_BOOTSTRAP_ANSWER = SAMPLE_BOOTSTRAP_ANSWER_KO;

export function getMasterBootstrapPrompt(lang: Lang = getLang()): string {
  return lang === "en" ? MASTER_BOOTSTRAP_PROMPT_EN : MASTER_BOOTSTRAP_PROMPT_KO;
}

export function getSampleBootstrapAnswer(lang: Lang = getLang()): string {
  return lang === "en" ? SAMPLE_BOOTSTRAP_ANSWER_EN : SAMPLE_BOOTSTRAP_ANSWER_KO;
}

export function useBriefing(ws: string) {
  return useQuery({
    queryKey: ["w", ws, "briefing"],
    queryFn: () => api<BriefingResponse>(`/w/${ws}/briefing`),
  });
}

export function useDreamProposals(ws: string) {
  return useQuery({
    queryKey: ["w", ws, "dream-proposals"],
    queryFn: () => api<DreamProposal[]>(`/w/${ws}/dream-proposals`),
  });
}

export function useCliActivity(ws: string, projectId?: string) {
  const qs = projectId ? `?projectId=${encodeURIComponent(projectId)}` : "";
  return useQuery({
    queryKey: ["w", ws, "cli-activity", projectId ?? ""],
    queryFn: () => api<CliActivityItem[]>(`/w/${ws}/cli-activity${qs}`),
  });
}

export function useWikiMutations(ws: string) {
  const qc = useQueryClient();
  const inv = () => Promise.all([
    qc.invalidateQueries({ queryKey: ["w", ws, "wiki"] }),
    qc.invalidateQueries({ queryKey: ["w", ws, "briefing"] }),
    qc.invalidateQueries({ queryKey: ["w", ws, "search"] }),
  ]);

  const invAll = () => Promise.all([
    inv(),
    qc.invalidateQueries({ queryKey: ["w", ws, "dream-proposals"] }),
    qc.invalidateQueries({ queryKey: ["w", ws, "projects"] }),
    qc.invalidateQueries({ queryKey: ["w", ws, "goals"] }),
    qc.invalidateQueries({ queryKey: ["w", ws, "roles"] }),
    qc.invalidateQueries({ queryKey: ["w", ws, "tasks"] }),
    qc.invalidateQueries({ queryKey: ["w", ws, "cli-activity"] }),
    qc.invalidateQueries({ queryKey: ["project-tree"] }),
  ]);

  const createNote = useMutation({
    mutationFn: (body: {
      title: string;
      path?: string;
      paraLevel?: ParaLevel;
      layer?: WikiLayer;
      entityKind?: string;
      projectId?: string | null;
      content?: string;
    }) => api<WikiNoteDetail>(`/w/${ws}/wiki/notes`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: inv,
  });

  const updateNote = useMutation({
    mutationFn: ({ id, ...body }: {
      id: string;
      title?: string;
      path?: string;
      paraLevel?: ParaLevel;
      projectId?: string | null;
      content?: string;
      summary?: string;
    }) => api<WikiNoteDetail>(`/w/${ws}/wiki/notes/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: inv,
  });

  const deleteNote = useMutation({
    mutationFn: (id: string) => api<void>(`/w/${ws}/wiki/notes/${id}`, { method: "DELETE" }),
    onSuccess: inv,
  });

  const restoreRevision = useMutation({
    mutationFn: ({ noteId, revId }: { noteId: string; revId: string }) =>
      api<WikiNoteDetail>(`/w/${ws}/wiki/notes/${noteId}/revisions/${revId}/restore`, { method: "POST" }),
    onSuccess: inv,
  });

  const appendEpisode = useMutation({
    mutationFn: (body: {
      kind: string;
      title: string;
      content: string;
      projectId?: string | null;
      projectName?: string;
      provider?: string;
    }) => api<{ noteId: string; path: string; day: string }>(`/w/${ws}/episodes`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: invAll,
  });

  const parseBootstrap = useMutation({
    mutationFn: (body: { rawText: string; sourcePlatform: string; year?: string }) =>
      api<DreamProposal>(`/w/${ws}/bootstrap/parse`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: invAll,
  });

  const applyProposal = useMutation({
    mutationFn: ({ id, selectedOpIds }: { id: string; selectedOpIds?: string[] }) =>
      api<DreamProposal>(`/w/${ws}/dream-proposals/${id}/apply`, {
        method: "POST",
        body: JSON.stringify(selectedOpIds ? { selectedOpIds } : {}),
      }),
    onSuccess: invAll,
  });

  const revertProposal = useMutation({
    mutationFn: (id: string) =>
      api<DreamProposal>(`/w/${ws}/dream-proposals/${id}/revert`, { method: "POST" }),
    onSuccess: invAll,
  });

  const rejectProposal = useMutation({
    mutationFn: (id: string) =>
      api<DreamProposal>(`/w/${ws}/dream-proposals/${id}/reject`, { method: "POST" }),
    onSuccess: invAll,
  });

  const importNotes = useMutation({
    mutationFn: (files: { path: string; content: string }[]) =>
      api<{ imported: number }>(`/w/${ws}/wiki/import`, { method: "POST", body: JSON.stringify({ files }) }),
    onSuccess: inv,
  });

  const syncVault = useMutation({
    mutationFn: () => api<{ synced: number }>(`/w/${ws}/wiki/sync`, { method: "POST" }),
    onSuccess: inv,
  });

  return {
    createNote,
    updateNote,
    deleteNote,
    restoreRevision,
    appendEpisode,
    parseBootstrap,
    applyProposal,
    revertProposal,
    rejectProposal,
    importNotes,
    syncVault,
  };
}

/* ---------- 마크다운 블록 파싱 (Frontmatter · Callouts · GFM Table · Task List · Wikilinks · #tags) ---------- */

export type MdBlock =
  | { kind: "heading"; level: 1 | 2 | 3; id: string; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "code"; lang: string; code: string }
  | { kind: "callout"; calloutKind: "tip" | "note" | "warning" | "important"; title: string; lines: string[] }
  | { kind: "quote"; lines: string[] }
  | { kind: "table"; headers: string[]; rows: string[][] }
  | { kind: "ul"; items: { text: string; checked: boolean | null; cbIndex: number | null }[] }
  | { kind: "ol"; items: string[] }
  | { kind: "hr" };

export interface ParsedMarkdown {
  frontmatter: Record<string, string>;
  blocks: MdBlock[];
  outline: { id: string; level: 1 | 2 | 3; text: string }[];
}

export function stripFrontmatter(raw: string): { fm: Record<string, string>; body: string } {
  const norm = raw.replace(/\r\n/g, "\n");
  if (!norm.startsWith("---\n")) return { fm: {}, body: norm };
  const end = norm.indexOf("\n---\n", 4);
  if (end < 0) return { fm: {}, body: norm };
  const fmLines = norm.slice(4, end).split("\n");
  const fm: Record<string, string> = {};
  for (const line of fmLines) {
    const idx = line.indexOf(":");
    if (idx <= 0) continue;
    const k = line.slice(0, idx).trim();
    const v = line.slice(idx + 1).trim();
    if (k && v) fm[k] = v;
  }
  return { fm, body: norm.slice(end + 5) };
}

export function parseWikiMarkdown(raw: string): ParsedMarkdown {
  const { fm, body } = stripFrontmatter(raw);
  const lines = body.split("\n");
  const blocks: MdBlock[] = [];
  const outline: { id: string; level: 1 | 2 | 3; text: string }[] = [];
  let i = 0;
  let headingIdx = 0;
  let cbIdx = 0;

  while (i < lines.length) {
    const line = lines[i]!;
    const trimmed = line.trim();
    if (!trimmed) { i++; continue; }

    // Code block
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i]!.trim().startsWith("```")) {
        buf.push(lines[i]!);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ kind: "code", lang, code: buf.join("\n") });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ kind: "hr" });
      i++;
      continue;
    }

    // Headings
    const hm = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (hm) {
      const level = hm[1]!.length as 1 | 2 | 3;
      const text = hm[2]!.trim();
      const id = `wk-h-${headingIdx++}`;
      blocks.push({ kind: "heading", level, id, text });
      outline.push({ id, level, text });
      i++;
      continue;
    }

    // Blockquote / Callout
    if (trimmed.startsWith(">")) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i]!.trim().startsWith(">")) {
        qLines.push(lines[i]!.trim().replace(/^>\s?/, ""));
        i++;
      }
      const first = qLines[0] ?? "";
      const cm = /^\[!(tip|note|warning|important|info|question)\]\s*(.*)$/i.exec(first);
      if (cm) {
        const rawKind = cm[1]!.toLowerCase();
        const calloutKind = rawKind === "tip" ? "tip" : rawKind === "warning" ? "warning" : rawKind === "important" ? "important" : "note";
        const title = cm[2]!.trim() || rawKind.toUpperCase();
        blocks.push({ kind: "callout", calloutKind, title, lines: qLines.slice(1) });
      } else {
        blocks.push({ kind: "quote", lines: qLines });
      }
      continue;
    }

    // GFM Table
    if (trimmed.includes("|") && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1]!)) {
      const splitRow = (r: string) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const headers = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.trim().includes("|")) {
        rows.push(splitRow(lines[i]!));
        i++;
      }
      blocks.push({ kind: "table", headers, rows });
      continue;
    }

    // Unordered / task list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: { text: string; checked: boolean | null; cbIndex: number | null }[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i]!)) {
        const content = lines[i]!.replace(/^\s*[-*+]\s+/, "");
        const tm = /^\[([ xX])\]\s*(.*)$/.exec(content);
        if (tm) {
          items.push({ text: tm[2]!, checked: tm[1]!.toLowerCase() === "x", cbIndex: cbIdx++ });
        } else {
          items.push({ text: content, checked: null, cbIndex: null });
        }
        i++;
      }
      blocks.push({ kind: "ul", items });
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i]!)) {
        items.push(lines[i]!.replace(/^\s*\d+[.)]\s+/, ""));
        i++;
      }
      blocks.push({ kind: "ol", items });
      continue;
    }

    // Paragraph
    const pLines: string[] = [];
    while (
      i < lines.length
      && lines[i]!.trim()
      && !/^(#{1,3}\s+|```|>|\s*[-*+]\s+|\s*\d+[.)]\s+|(-{3,}|\*{3,})$)/.test(lines[i]!.trim())
    ) {
      pLines.push(lines[i]!);
      i++;
    }
    blocks.push({ kind: "paragraph", text: pLines.join("\n") });
  }

  return { frontmatter: fm, blocks, outline };
}

/** 체크박스 targetIndex 번째 항목을 마크다운 원문에서 토글한다. */
export function toggleMarkdownCheckbox(raw: string, targetIndex: number): string {
  let seen = 0;
  return raw.replace(/^(\s*[-*+]\s+\[)([ xX])(\])/gm, (full, pre: string, state: string, post: string) => {
    const cur = seen++;
    if (cur !== targetIndex) return full;
    return `${pre}${state.toLowerCase() === "x" ? " " : "x"}${post}`;
  });
}
