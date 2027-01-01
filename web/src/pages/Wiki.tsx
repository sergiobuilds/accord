// 팀 LLM 위키 3단 작업대 — Meta Astryx (@astryxdesign/core) 기반.
// 왼쪽 PARA 폴더 트리 · 가운데 읽기/분할/편집 캔버스 · 오른쪽 지식 그래프/백링크/목차/Lint/개정 이력.
import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Blockquote } from "@astryxdesign/core/Blockquote";
import { Breadcrumbs, BreadcrumbItem } from "@astryxdesign/core/Breadcrumbs";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Divider } from "@astryxdesign/core/Divider";
import { Drawer } from "@astryxdesign/core/Drawer";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutPanel } from "@astryxdesign/core/Layout";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { Outline } from "@astryxdesign/core/Outline";
import { ResizeHandle, useResizable } from "@astryxdesign/core/Resizable";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { HStack, VStack } from "@astryxdesign/core/Stack";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Heading, Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Toolbar } from "@astryxdesign/core/Toolbar";
import { TreeList, type TreeListItemData } from "@astryxdesign/core/TreeList";
import { useFeatures } from "../lib/q-settings";
import { useNarrow } from "../lib/useNarrow";
import {
  LAYER_LABEL,
  PARA_LABEL,
  parseWikiMarkdown,
  toggleMarkdownCheckbox,
  useBriefing,
  useDreamProposals,
  useWikiGraph,
  useWikiMutations,
  useWikiNote,
  useWikiNotes,
  type MdBlock,
  type ParaLevel,
  type WikiGraphResponse,
  type WikiLayer,
  type WikiNoteSummary,
} from "../lib/q-wiki";
import { BootstrapModal, DreamApprovalModal, QuickEpisodeModal } from "../components/ChronicleModals";
import { useProjectList } from "../lib/q-projects";
import "../styles/wiki.css";

type EditorMode = "read" | "split" | "edit";
type InspectorTab = "graph" | "links" | "outline" | "lint" | "history";

interface FolderNode {
  name: string;
  full: string;
  dirs: Map<string, FolderNode>;
  notes: WikiNoteSummary[];
}

function buildFolderTree(notes: WikiNoteSummary[]): FolderNode {
  const root: FolderNode = { name: "", full: "", dirs: new Map(), notes: [] };
  for (const n of notes) {
    const segs = n.path.split("/").filter(Boolean);
    let cur = root;
    for (let i = 0; i < segs.length - 1; i++) {
      const seg = segs[i]!;
      const full = segs.slice(0, i + 1).join("/");
      if (!cur.dirs.has(seg)) cur.dirs.set(seg, { name: seg, full, dirs: new Map(), notes: [] });
      cur = cur.dirs.get(seg)!;
    }
    cur.notes.push(n);
  }
  return root;
}

function countDeep(node: FolderNode): number {
  let c = node.notes.length;
  for (const d of node.dirs.values()) c += countDeep(d);
  return c;
}

function paraPrefix(para: ParaLevel): string {
  if (para === "project") return "10-Projects/";
  if (para === "area") return "20-Areas/";
  if (para === "resource") return "30-Resources/";
  if (para === "archive") return "40-Archives/";
  return "00-Inbox/";
}

export function WikiPage() {
  const { ws } = useParams({ from: "/w/$ws/wiki" });
  const search = useSearch({ from: "/w/$ws/wiki" });
  const navigate = useNavigate();
  const features = useFeatures().data;
  const notesQ = useWikiNotes(ws);
  const graphQ = useWikiGraph(ws);
  const briefingQ = useBriefing(ws);
  const proposalsQ = useDreamProposals(ws);
  const projectsQ = useProjectList(ws);
  const {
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
  } = useWikiMutations(ws);

  const [filterText, setFilterText] = useState("");
  const [editorMode, setEditorMode] = useState<EditorMode>("read");
  const [insTab, setInsTab] = useState<InspectorTab>("graph");
  const [graphMode, setGraphMode] = useState<"global" | "local">("global");
  const [explorerOpen, setExplorerOpen] = useState(() => (typeof window !== "undefined" ? window.innerWidth > 900 : true));
  // 우측 그래프·인스펙터는 기본 숨김: 4단 과밀을 없애고 넓은 2단(문서 트리 + 순백 본문)에 집중한다.
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [propsOpen, setPropsOpen] = useState(false);
  const narrow = useNarrow("(max-width: 900px)");
  const inspectorDrawerMode = useNarrow("(max-width: 1180px)");
  const explorerResize = useResizable({ defaultSize: 244, minSize: 204, maxSize: 360, autoSaveId: "accord.wiki.explorer" });
  const inspectorResize = useResizable({ defaultSize: 296, minSize: 240, maxSize: 420, autoSaveId: "accord.wiki.inspector" });
  const readerScrollRef = useRef<HTMLDivElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [bootstrapOpen, setBootstrapOpen] = useState(false);
  const [dreamOpen, setDreamOpen] = useState(false);
  const [episodeOpen, setEpisodeOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newPara, setNewPara] = useState<ParaLevel>("project");
  const [newLayer, setNewLayer] = useState<WikiLayer>("l2");
  const [newProjectId, setNewProjectId] = useState("");

  // 편집 버퍼
  const [draftContent, setDraftContent] = useState("");
  const [draftTitle, setDraftTitle] = useState("");
  const [draftPath, setDraftPath] = useState("");
  const [draftPara, setDraftPara] = useState<ParaLevel>("inbox");
  const [draftProjectId, setDraftProjectId] = useState<string>("");
  const [dirty, setDirty] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2600);
  };

  const notes = useMemo(() => notesQ.data ?? [], [notesQ.data]);

  // URL의 ?find=... 또는 ?note=...를 반영해 활성 문서를 고른다.
  const selectedId = useMemo(() => {
    if (search.note && notes.some((n) => n.id === search.note)) return search.note;
    if (search.find) {
      const q = search.find.trim().toLowerCase();
      const hit = notes.find((n) => n.title.toLowerCase() === q || n.path.toLowerCase().includes(q));
      if (hit) return hit.id;
    }
    const preferred = notes.find((n) => n.path.toLowerCase().includes("overview.md"))
      ?? notes.find((n) => n.paraLevel === "project");
    return preferred?.id ?? notes[0]?.id ?? null;
  }, [notes, search.note, search.find]);

  const detailQ = useWikiNote(ws, selectedId);
  const detail = detailQ.data ?? null;

  useEffect(() => {
    if (!detail) return;
    setDraftContent(detail.content);
    setDraftTitle(detail.title);
    setDraftPath(detail.path);
    setDraftPara(detail.paraLevel);
    setDraftProjectId(detail.projectId ?? "");
    setDirty(false);
    setPropsOpen(false);
  }, [detail?.id, detail?.version]);

  useEffect(() => {
    if (narrow && editorMode === "split") setEditorMode("read");
  }, [narrow, editorMode]);

  const selectNote = (id: string) => {
    void navigate({ to: "/w/$ws/wiki", params: { ws }, search: { note: id } });
    if (typeof window !== "undefined" && window.innerWidth <= 900) setExplorerOpen(false);
  };

  const jumpToWikiLink = async (target: string) => {
    const q = target.trim().toLowerCase();
    const hit = notes.find(
      (n) => n.title.toLowerCase() === q
        || n.path.toLowerCase().endsWith(`/${q}.md`)
        || n.path.toLowerCase() === `${q}.md`,
    );
    if (hit) {
      selectNote(hit.id);
      return;
    }
    try {
      const created = await createNote.mutateAsync({
        title: target.trim(),
        paraLevel: "inbox",
        content: `---\npara: inbox\n---\n\n# ${target.trim()}\n\n`,
      });
      showToast(`「${target.trim()}」 새 노트를 만들었어요.`);
      selectNote(created.id);
    } catch {
      showToast("노트를 만들지 못했어요.");
    }
  };

  const saveDraft = async (summary = "편집 저장") => {
    if (!detail) return;
    try {
      await updateNote.mutateAsync({
        id: detail.id,
        title: draftTitle.trim() || detail.title,
        path: draftPath.trim() || detail.path,
        paraLevel: draftPara,
        projectId: draftProjectId || null,
        content: draftContent,
        summary,
      });
      setDirty(false);
      showToast("저장했어요.");
    } catch {
      showToast("저장하지 못했어요.");
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s" && dirty && detail) {
        e.preventDefault();
        void saveDraft();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dirty, detail, draftContent, draftTitle, draftPath, draftPara, draftProjectId]);

  const filteredNotes = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return notes.filter((n) => {
      if (!q) return true;
      return n.title.toLowerCase().includes(q)
        || n.path.toLowerCase().includes(q)
        || n.tags.some((t) => t.toLowerCase().includes(q));
    });
  }, [notes, filterText]);

  const pendingProposals = useMemo(
    () => (proposalsQ.data ?? []).filter((p) => p.status === "pending").length,
    [proposalsQ.data],
  );

  const copyBriefingPrompt = async () => {
    const text = briefingQ.data?.promptText;
    if (!text) { showToast("L1 브리핑을 아직 불러오지 못했어요."); return; }
    try {
      await navigator.clipboard.writeText(text);
      showToast("L1 브리핑 + ledger 프롬프트를 복사했어요.");
    } catch {
      showToast("복사에 실패했어요.");
    }
  };

  const tree = useMemo(() => buildFolderTree(filteredNotes), [filteredNotes]);
  const parsed = useMemo(() => parseWikiMarkdown(editorMode === "read" ? (detail?.content ?? "") : draftContent), [editorMode, detail?.content, draftContent]);

  const handleToggleCheckbox = async (cbIndex: number) => {
    if (!detail) return;
    const next = toggleMarkdownCheckbox(detail.content, cbIndex);
    setDraftContent(next);
    try {
      await updateNote.mutateAsync({ id: detail.id, content: next, summary: "체크리스트 변경" });
    } catch {
      showToast("체크박스를 저장하지 못했어요.");
    }
  };

  const handleImportFiles = async (fileList: FileList | File[]) => {
    const files: { path: string; content: string }[] = [];
    for (const f of Array.from(fileList)) {
      if (!f.name.toLowerCase().endsWith(".md")) continue;
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      const content = await f.text();
      files.push({ path: rel, content });
    }
    if (!files.length) { showToast(".md 파일을 선택해 주세요."); return; }
    try {
      const r = await importNotes.mutateAsync(files);
      showToast(`마크다운 ${r.imported}건을 가져왔어요.`);
    } catch {
      showToast("가져오기에 실패했어요.");
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const slug = title.replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, "-");
    const path = `${paraPrefix(newPara)}${slug}.md`;
    try {
      const created = await createNote.mutateAsync({
        title,
        path,
        paraLevel: newPara,
        layer: newLayer,
        projectId: newProjectId || null,
        content: newLayer === "l2"
          ? `---\nlayer: l2\npara: ${newPara}\n---\n\n# ${title}\n\n## Current\n\n- \n\n## History\n\n- \n\n## Open Questions\n\n- \n`
          : `---\nlayer: ${newLayer}\npara: ${newPara}\n---\n\n# ${title}\n\n`,
      });
      setCreating(false);
      setNewTitle("");
      setEditorMode("split");
      selectNote(created.id);
      showToast(`「${title}」 문서를 만들었어요.`);
    } catch {
      showToast("문서를 만들지 못했어요.");
    }
  };

  const treeItems = useMemo<TreeListItemData[]>(() => {
    const toItems = (node: FolderNode): TreeListItemData[] => {
      const dirs = [...node.dirs.values()].sort((a, b) => a.name.localeCompare(b.name));
      const list = [...node.notes].sort((a, b) => a.title.localeCompare(b.title));
      return [
        ...dirs.map<TreeListItemData>((d) => ({
          id: `dir:${d.full}`,
          label: d.name,
          isExpanded: true,
          endContent: <span className="wk-folder-cnt tnum">{countDeep(d)}</span>,
          children: toItems(d),
        })),
        ...list.map<TreeListItemData>((n) => ({
          id: n.id,
          label: n.title,
          isSelected: n.id === selectedId,
          onClick: () => selectNote(n.id),
        })),
      ];
    };
    return toItems(tree);
  }, [tree, selectedId]);

  const outlineItems = useMemo(
    () => parsed.outline.map((h) => ({ id: h.id, label: h.text, level: Math.min(3, Math.max(1, h.level)) as 1 | 2 | 3 })),
    [parsed.outline],
  );

  const projects = (projectsQ.data ?? []).filter((p) => p.kind === "project");

  const explorerBody = (
    <div className="wk-exp-inner">
      <input
        ref={fileInputRef}
        type="file"
        accept=".md,text/markdown"
        multiple
        hidden
        onChange={(e) => { if (e.target.files) void handleImportFiles(e.target.files); e.target.value = ""; }}
      />
      <div className="wk-exp-head">
        <div className="wk-exp-top">
          <Heading level={5}>문서함</Heading>
          <span className="wk-exp-actions">
            <Button type="button" variant="primary" size="sm" label="+ 새 문서" onClick={() => setCreating(true)} />
            <MoreMenu
              size="sm"
              variant="ghost"
              label="위키 도구"
              placement="below"
              alignment="end"
              presentation="adaptive"
              items={[
                { label: "AI 대화 1분 신년계획", onClick: () => setBootstrapOpen(true) },
                { label: pendingProposals > 0 ? `승인함 (${pendingProposals})` : "승인함", onClick: () => setDreamOpen(true) },
                { type: "divider" },
                { label: "AI 브리핑 프롬프트 복사", onClick: () => void copyBriefingPrompt() },
                { label: "+ L3 원본 기록 덧붙이기", onClick: () => setEpisodeOpen(true) },
                { type: "divider" },
                { label: ".md 파일 가져오기", onClick: () => fileInputRef.current?.click() },
                { label: "전체 위키 .zip 내려받기", onClick: () => { window.location.assign(`/api/w/${ws}/wiki/export.zip`); } },
                ...(features?.vaultConfigured ? [{
                  label: "로컬 볼트 동기화",
                  onClick: () => { void syncVault.mutateAsync().then((r) => showToast(`로컬 볼트 ${r.synced}건 동기화했어요.`)); },
                }] : []),
              ]}
            />
          </span>
        </div>
        <TextInput
          size="sm"
          type="search"
          label="위키 문서 찾기"
          isLabelHidden
          startIcon="search"
          hasClear
          width="100%"
          placeholder="문서 · #태그 찾기"
          value={filterText}
          onChange={setFilterText}
        />
      </div>

      <div
        className={`wk-tree${dragOver ? " drag-over" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files?.length) void handleImportFiles(e.dataTransfer.files);
        }}
      >
        {notesQ.isPending ? <div className="empty">불러오는 중…</div> : null}
        {!notesQ.isPending && filteredNotes.length === 0 ? (
          <EmptyState
            isCompact
            title={filterText ? "맞는 문서가 없어요" : "아직 문서가 없어요"}
            description={filterText ? undefined : ".md 파일을 끌어다 놓거나 ⋯ 메뉴에서 AI 신년계획을 시작해 보세요."}
          />
        ) : (
          <TreeList
            aria-label="위키 폴더 트리"
            density="compact"
            variant="lineGuides"
            items={treeItems}
          />
        )}
      </div>
    </div>
  );

  const inspectorBody = (
    <div className="wk-ins-inner">
      <div className="wk-ins-tablist">
        <TabList
          size="sm"
          layout="fill"
          hasDivider
          value={insTab}
          onChange={(v) => setInsTab(v as InspectorTab)}
        >
          <Tab value="graph" label="그래프" />
          <Tab value="links" label="연결" />
          <Tab value="outline" label="목차" />
          <Tab value="lint" label="Lint" />
          <Tab value="history" label="이력" />
        </TabList>
      </div>

      <div className="wk-ins-body">
        {insTab === "graph" ? (
          <div className="wk-ins-sec">
            <h4>
              <span>{`지식 그래프 (${graphQ.data?.nodes.length ?? 0})`}</span>
              <SegmentedControl
                size="sm"
                label="그래프 범위"
                value={graphMode}
                onChange={(v) => setGraphMode(v === "local" ? "local" : "global")}
              >
                <SegmentedControlItem value="global" label="전체" />
                <SegmentedControlItem value="local" label="로컬" />
              </SegmentedControl>
            </h4>
            <WikiForceGraph
              graph={graphQ.data ?? null}
              selectedId={selectedId}
              mode={graphMode}
              onSelect={selectNote}
            />
            <Text type="supporting" color="secondary">
              노드를 눌러 이동하거나 끌어 배치할 수 있어요.
            </Text>
          </div>
        ) : null}

        {insTab === "links" ? (
          <>
            <div className="wk-ins-sec">
              <h4>{`백링크 (${detail?.backlinks.length ?? 0})`}</h4>
              <div className="wk-ins-list">
                {(detail?.backlinks ?? []).map((b) => (
                  <button key={b.id} type="button" className="wk-ins-item" onClick={() => selectNote(b.id)}>
                    <b>{b.title}</b>
                    <small>{b.path}</small>
                  </button>
                ))}
                {!detail?.backlinks.length ? <div className="hint">이 문서를 가리키는 노트가 아직 없어요.</div> : null}
              </div>
            </div>
            <div className="wk-ins-sec">
              <h4>{`연결된 작업 (${detail?.connectedTasks.length ?? 0})`}</h4>
              <div className="wk-ins-list">
                {(detail?.connectedTasks ?? []).map((t) => (
                  <Link key={t.id} className="wk-ins-item" style={{ textDecoration: "none" }} to="/w/$ws/tasks/$id" params={{ ws, id: t.id }}>
                    <b>{t.title}</b>
                    <small>{t.status}{t.dueOn ? ` · 마감 ${t.dueOn}` : ""}</small>
                  </Link>
                ))}
                {!detail?.connectedTasks.length ? <div className="hint">연결된 프로젝트 작업이 없어요.</div> : null}
              </div>
            </div>
          </>
        ) : null}

        {insTab === "outline" ? (
          <div className="wk-ins-sec">
            {outlineItems.length ? (
              <Outline
                label="문서 목차"
                density="compact"
                items={outlineItems}
                scrollContainerRef={readerScrollRef}
              />
            ) : (
              <EmptyState isCompact title="목차가 없어요" description="문서에 제목(#)을 넣으면 자동으로 잡힙니다." />
            )}
          </div>
        ) : null}

        {insTab === "lint" ? (
          <>
            <div className="wk-ins-sec">
              <h4>{`깨진 위키링크 (${graphQ.data?.health.brokenLinks.length ?? 0})`}</h4>
              <div className="wk-ins-list">
                {(graphQ.data?.health.brokenLinks ?? []).map((bl, i) => (
                  <button key={`${bl.noteId}-${bl.target}-${i}`} type="button" className="wk-ins-item" onClick={() => void jumpToWikiLink(bl.target)}>
                    <b>{`[[${bl.target}]]`}</b>
                    <small>{`${bl.noteTitle}에서 참조 · 눌러서 생성`}</small>
                  </button>
                ))}
                {!graphQ.data?.health.brokenLinks.length ? <div className="hint">깨진 링크가 없어요.</div> : null}
              </div>
            </div>
            <div className="wk-ins-sec">
              <h4>{`고립된 문서 (${graphQ.data?.health.orphans.length ?? 0})`}</h4>
              <div className="wk-ins-list">
                {(graphQ.data?.health.orphans ?? []).map((o) => (
                  <button key={o.id} type="button" className="wk-ins-item" onClick={() => selectNote(o.id)}>
                    <b>{o.title}</b>
                    <small>{o.path}</small>
                  </button>
                ))}
                {!graphQ.data?.health.orphans.length ? <div className="hint">모든 문서가 연결되어 있어요.</div> : null}
              </div>
            </div>
          </>
        ) : null}

        {insTab === "history" ? (
          <div className="wk-ins-sec">
            <h4>개정 이력 (사람 vs AI)</h4>
            <div className="wk-ins-list">
              {(detail?.revisions ?? []).map((rev) => (
                <div key={rev.id} className="wk-ins-item">
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                    <b>v{rev.version} · {rev.editedByKind === "agent" ? `✦ ${rev.editedByName}` : rev.editedByName || "사람"}</b>
                    {!detail?.immutable ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        isDisabled={restoreRevision.isPending}
                        label="복원"
                        onClick={() => {
                          if (!detail) return;
                          void restoreRevision.mutateAsync({ noteId: detail.id, revId: rev.id }).then(() => {
                            showToast(`v${rev.version} 버전으로 복원했어요.`);
                          }).catch(() => showToast("버전을 복원하지 못했어요."));
                        }}
                      />
                    ) : null}
                  </div>
                  <small>{rev.summary || "수정"} · {rev.createdAt.slice(0, 16).replace("T", " ")}</small>
                </div>
              ))}
              {!detail?.revisions.length ? <div className="hint">이력이 없어요.</div> : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );

  const mainHeader = (
    <Toolbar
      label="문서 도구 모음"
      size="sm"
      gap={2}
      startContent={
        <HStack gap={1.5} vAlign="center" style={{ minWidth: 0 }}>
          {!explorerOpen || narrow ? (
            <Button type="button" variant="ghost" size="sm" label="문서함" onClick={() => setExplorerOpen(true)} />
          ) : null}
          <div className="wk-crumbs">
            {detail ? (() => {
              const segs = detail.path.split("/").filter(Boolean);
              const visibleSegs = narrow ? segs.slice(-1) : segs;
              return (
                <Breadcrumbs variant="supporting" label="문서 경로">
                  {visibleSegs.map((seg, i) => (
                    <BreadcrumbItem key={`${seg}-${i}`} isCurrent={i === visibleSegs.length - 1}>
                      {seg}
                    </BreadcrumbItem>
                  ))}
                </Breadcrumbs>
              );
            })() : <Text type="supporting" color="secondary">문서를 선택해 주세요</Text>}
          </div>
        </HStack>
      }
      endContent={
        <HStack gap={1.5} vAlign="center">
          {dirty && !detail?.immutable ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={updateNote.isPending}
              label={updateNote.isPending ? "저장 중…" : "저장"}
              onClick={() => void saveDraft()}
            />
          ) : null}
          {narrow ? (
            <>
              {detail?.immutable ? (
                <Button type="button" variant="primary" size="sm" label="+ 기록" onClick={() => setEpisodeOpen(true)} />
              ) : detail ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  label={editorMode === "edit" ? "읽기" : "편집"}
                  onClick={() => setEditorMode(editorMode === "edit" ? "read" : "edit")}
                />
              ) : null}
              <MoreMenu
                size="sm"
                variant="ghost"
                label="문서 작업"
                placement="below"
                alignment="end"
                presentation="adaptive"
                items={[
                  {
                    label: pendingProposals > 0 ? `승인함 (${pendingProposals})` : "승인함",
                    onClick: () => setDreamOpen(true),
                  },
                  {
                    label: inspectorOpen ? "지식 그래프 · 정보 닫기" : "지식 그래프 · 정보",
                    onClick: () => setInspectorOpen((v) => !v),
                  },
                  { type: "divider" },
                  {
                    label: "AI 브리핑 프롬프트 복사",
                    onClick: () => void copyBriefingPrompt(),
                  },
                  {
                    label: "AI 대화 1분 신년계획",
                    onClick: () => setBootstrapOpen(true),
                  },
                  {
                    label: "+ L3 원본 기록 덧붙이기",
                    onClick: () => setEpisodeOpen(true),
                  },
                ]}
              />
            </>
          ) : (
            <>
              {detail?.layer === "l1" ? (
                <Button type="button" variant="secondary" size="sm" label="AI 프롬프트 복사" onClick={() => void copyBriefingPrompt()} />
              ) : null}
              {detail?.immutable ? (
                <Button type="button" variant="primary" size="sm" label="+ 원본 기록" onClick={() => setEpisodeOpen(true)} />
              ) : detail ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  label={editorMode === "edit" ? "읽기" : "편집"}
                  onClick={() => setEditorMode(editorMode === "edit" ? "read" : "edit")}
                />
              ) : null}
              <Button
                type="button"
                variant={pendingProposals > 0 ? "primary" : "ghost"}
                size="sm"
                label={pendingProposals > 0 ? `승인함 (${pendingProposals})` : "승인함"}
                onClick={() => setDreamOpen(true)}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                label={inspectorOpen ? "정보 닫기" : "그래프·정보"}
                onClick={() => setInspectorOpen((v) => !v)}
              />
            </>
          )}
        </HStack>
      }
    />
  );

  return (
    <div className="wk-shell">
      <Layout
        height="fill"
        padding={0}
        start={explorerOpen && !narrow ? (
          <>
            <LayoutPanel resizable={explorerResize} hasDivider={false} padding={0} isScrollable={false} label="위키 문서함">
              {explorerBody}
            </LayoutPanel>
            <ResizeHandle resizable={explorerResize} direction="horizontal" hasDivider isAlwaysVisible={false} label="위키 문서함 너비 조절" />
          </>
        ) : undefined}
        end={inspectorOpen && !inspectorDrawerMode ? (
          <>
            <ResizeHandle resizable={inspectorResize} direction="horizontal" isReversed hasDivider isAlwaysVisible={false} label="인스펙터 너비 조절" />
            <LayoutPanel resizable={inspectorResize} hasDivider={false} padding={0} isScrollable={false} label="위키 지식 정보">
              {inspectorBody}
            </LayoutPanel>
          </>
        ) : undefined}
        content={
          <Layout height="fill" padding={0}>
            <LayoutHeader hasDivider padding={0} label="문서 도구 모음">
              {mainHeader}
            </LayoutHeader>
            <LayoutContent padding={0} isScrollable={false} label="문서 본문">
              <div className="wk-canvas-wrap">
                {detail && (editorMode === "edit" || editorMode === "split") ? (
                  <div className="wk-editor-pane">
                    <div className="wk-editor-meta">
                      <input
                        className="field"
                        style={{ flex: "1 1 160px" }}
                        value={draftTitle}
                        aria-label="문서 제목"
                        placeholder="문서 제목"
                        onChange={(e) => { setDraftTitle(e.target.value); setDirty(true); }}
                      />
                      <input
                        className="field mono"
                        style={{ flex: "1 1 180px", fontSize: "var(--fs-11-5)" }}
                        value={draftPath}
                        aria-label="문서 경로"
                        placeholder="10-Projects/Note.md"
                        onChange={(e) => { setDraftPath(e.target.value); setDirty(true); }}
                      />
                      <select
                        className="field"
                        aria-label="PARA 구분"
                        value={draftPara}
                        onChange={(e) => { setDraftPara(e.target.value as ParaLevel); setDirty(true); }}
                      >
                        {(Object.keys(PARA_LABEL) as ParaLevel[]).map((k) => (
                          <option key={k} value={k}>{PARA_LABEL[k]}</option>
                        ))}
                      </select>
                      <select
                        className="field"
                        aria-label="연결 프로젝트"
                        value={draftProjectId}
                        onChange={(e) => { setDraftProjectId(e.target.value); setDirty(true); }}
                      >
                        <option value="">프로젝트 연결 없음</option>
                        {projects.map((p) => <option key={p.id} value={p.id}>{p.key} · {p.name}</option>)}
                      </select>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        label="삭제"
                        onClick={() => {
                          if (!window.confirm(`「${detail.title}」 문서를 지울까요?`)) return;
                          void deleteNote.mutateAsync(detail.id).then(() => {
                            showToast("문서를 지웠어요.");
                            void navigate({ to: "/w/$ws/wiki", params: { ws }, search: {} });
                          });
                        }}
                      />
                    </div>
                    <textarea
                      className="wk-editor-textarea"
                      aria-label="마크다운 본문 편집"
                      value={draftContent}
                      onChange={(e) => { setDraftContent(e.target.value); setDirty(true); }}
                    />
                  </div>
                ) : null}

                {editorMode !== "edit" ? (
                  <div ref={readerScrollRef} className="wk-reader">
                    {detail ? (() => {
                      const leadH1 = parsed.blocks[0]?.kind === "heading" && parsed.blocks[0].level === 1 ? parsed.blocks[0] : null;
                      const bodyBlocks = leadH1 ? parsed.blocks.slice(1) : parsed.blocks;
                      const linkedProject = detail.projectId ? projects.find((p) => p.id === detail.projectId) ?? null : null;
                      const extraFrontmatter = Object.entries(parsed.frontmatter).filter(([k]) => k !== "para" && k !== "tags" && k !== "layer");
                      return (
                        <div className="wk-reader-inner">
                          <header className="wk-doc-head">
                            <Heading level={1} id={leadH1?.id} className="wk-doc-title">
                              {leadH1 ? leadH1.text : detail.title}
                            </Heading>
                            <div className="wk-doc-byline">
                              <span>{(detail.layer || "l2").toUpperCase()}{detail.immutable ? " · 불변" : ""}</span>
                              {linkedProject ? (
                                <>
                                  <span className="wk-doc-sep" aria-hidden="true">·</span>
                                  <Link className="wk-doc-proj-link" to="/w/$ws/projects/$id" params={{ ws, id: linkedProject.id }} search={{}}>
                                    {linkedProject.name}
                                  </Link>
                                </>
                              ) : null}
                              <span className="wk-doc-sep" aria-hidden="true">·</span>
                              <span className="tnum">v{detail.version} · {detail.updatedAt.slice(0, 10)}</span>
                              <button
                                type="button"
                                className="wk-doc-props-toggle"
                                aria-expanded={propsOpen}
                                onClick={() => setPropsOpen((v) => !v)}
                              >
                                {propsOpen ? "속성 접기 ▴" : "속성 ▾"}
                              </button>
                            </div>

                            {propsOpen ? (
                              <div className="wk-doc-props-drawer">
                                <MetadataList orientation="vertical" columns="multi">
                                  <MetadataListItem label="계층">
                                    {LAYER_LABEL[detail.layer || "l2"]}{detail.immutable ? " (불변)" : ""}
                                  </MetadataListItem>
                                  <MetadataListItem label="분류">
                                    {PARA_LABEL[detail.paraLevel]}
                                  </MetadataListItem>
                                  {detail.layer === "l1" ? (
                                    <MetadataListItem label="예산">
                                      <span className="tnum">{detail.content.length.toLocaleString()} / 12,000자</span>
                                    </MetadataListItem>
                                  ) : detail.layer === "l2" ? (
                                    <MetadataListItem label="분량">
                                      <span className="tnum">{detail.content.length.toLocaleString()} / 6,000자</span>
                                    </MetadataListItem>
                                  ) : null}
                                  {extraFrontmatter.map(([k, v]) => (
                                    <MetadataListItem key={k} label={k}>{v}</MetadataListItem>
                                  ))}
                                  {detail.tags.length ? (
                                    <MetadataListItem label="태그">
                                      <span className="wk-meta-tags">
                                        {detail.tags.map((t) => (
                                          <button key={t} type="button" className="wk-tag" onClick={() => setFilterText(t)}>#{t}</button>
                                        ))}
                                      </span>
                                    </MetadataListItem>
                                  ) : null}
                                </MetadataList>
                              </div>
                            ) : null}
                          </header>

                          <Divider variant="subtle" />

                          <article className="wk-prose">
                            {bodyBlocks.map((b, idx) => (
                              <MarkdownBlockView
                                key={idx}
                                block={b}
                                onWikiLink={(t) => void jumpToWikiLink(t)}
                                onTag={(t) => setFilterText(t)}
                                onToggleCheckbox={(ci) => void handleToggleCheckbox(ci)}
                                onCopied={() => showToast("코드를 복사했어요.")}
                              />
                            ))}
                          </article>
                        </div>
                      );
                    })() : (
                      <div style={{ padding: "48px 0" }}>
                        <EmptyState
                          isCompact
                          title={notesQ.isPending ? "문서를 불러오는 중…" : "아직 선택된 문서가 없어요"}
                          description={notesQ.isPending ? undefined : "왼쪽에서 + 새 문서를 만들거나 .md 파일을 끌어다 놓아 보세요."}
                        />
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            </LayoutContent>
          </Layout>
        }
      />

      {narrow ? (
        <Drawer isOpen={explorerOpen} onOpenChange={setExplorerOpen} side="start" width={288} padding={0} label="위키 문서함">
          {explorerBody}
        </Drawer>
      ) : null}

      {inspectorDrawerMode ? (
        <Drawer isOpen={inspectorOpen} onOpenChange={setInspectorOpen} side="end" width={310} padding={0} label="위키 지식 정보">
          {inspectorBody}
        </Drawer>
      ) : null}

      {/* 새 문서 모달 (Meta Astryx Dialog) */}
      <Dialog
        isOpen={creating}
        onOpenChange={setCreating}
        width={440}
        padding={4}
        purpose="form"
      >
        <form style={{ display: "contents" }} onSubmit={(e) => void handleCreateSubmit(e)}>
          <Layout
            height="auto"
            header={<DialogHeader title="새 마크다운 문서" onOpenChange={setCreating} hasDivider />}
            footer={
              <LayoutFooter hasDivider>
                <div className="wk-dialog-foot" style={{ justifyContent: "flex-end" }}>
                  <HStack gap={2}>
                    <Button type="button" variant="ghost" size="sm" label="취소" onClick={() => setCreating(false)} />
                    <Button type="submit" variant="primary" size="sm" isLoading={createNote.isPending} isDisabled={!newTitle.trim()} label="만들기" />
                  </HStack>
                </div>
              </LayoutFooter>
            }
          >
            <LayoutContent>
              <VStack gap={3}>
                <TextInput
                  label="문서 제목"
                  width="100%"
                  hasAutoFocus
                  placeholder="예: API 설계 메모"
                  value={newTitle}
                  onChange={setNewTitle}
                />
                <select className="field" value={newLayer} onChange={(e) => setNewLayer(e.target.value as WikiLayer)}>
                  <option value="l2">L2 지식 (Entities · Guides · Personas)</option>
                  <option value="l1">L1 브리핑 (AI 세션 프롬프트)</option>
                  <option value="l3">L3 원본 기록 (append-only)</option>
                </select>
                <select className="field" value={newPara} onChange={(e) => setNewPara(e.target.value as ParaLevel)}>
                  {(Object.keys(PARA_LABEL) as ParaLevel[]).map((k) => <option key={k} value={k}>PARA · {PARA_LABEL[k]}</option>)}
                </select>
                <select className="field" value={newProjectId} onChange={(e) => setNewProjectId(e.target.value)}>
                  <option value="">프로젝트 연결 없음</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.key} · {p.name}</option>)}
                </select>
              </VStack>
            </LayoutContent>
          </Layout>
        </form>
      </Dialog>

      <BootstrapModal
        open={bootstrapOpen}
        pending={parseBootstrap.isPending}
        onClose={() => setBootstrapOpen(false)}
        onToast={showToast}
        onSubmit={async (rawText, sourcePlatform) => {
          try {
            await parseBootstrap.mutateAsync({ rawText, sourcePlatform, year: "2027" });
            setBootstrapOpen(false);
            setDreamOpen(true);
            showToast("L3 원본에 보관하고 정리 제안을 승인함에 올렸어요.");
          } catch {
            showToast("부트스트랩 분석에 실패했어요.");
          }
        }}
      />

      <DreamApprovalModal
        open={dreamOpen}
        proposals={proposalsQ.data ?? []}
        busy={applyProposal.isPending || revertProposal.isPending || rejectProposal.isPending}
        onClose={() => setDreamOpen(false)}
        onApply={async (id, selectedOpIds) => {
          try {
            const res = await applyProposal.mutateAsync({ id, selectedOpIds });
            const snap = res?.snapshot as { appliedCount?: unknown; appliedOpIds?: unknown } | undefined;
            const appliedCount = typeof snap?.appliedCount === "number"
              ? snap.appliedCount
              : Array.isArray(snap?.appliedOpIds)
                ? snap.appliedOpIds.length
                : selectedOpIds.length;
            showToast(`선택한 ${appliedCount}건을 ledger와 위키에 반영했어요.`);
          } catch {
            showToast("제안을 반영하지 못했어요.");
          }
        }}
        onRevert={async (id) => {
          try {
            await revertProposal.mutateAsync(id);
            showToast("반영한 변경 묶음을 원래대로 되돌렸어요.");
          } catch {
            showToast("되돌리기에 실패했어요.");
          }
        }}
        onReject={async (id) => {
          try {
            await rejectProposal.mutateAsync(id);
            showToast("제안을 거절했어요.");
          } catch {
            showToast("거절하지 못했어요.");
          }
        }}
      />

      <QuickEpisodeModal
        open={episodeOpen}
        projects={projects}
        pending={appendEpisode.isPending}
        onClose={() => setEpisodeOpen(false)}
        onSubmit={async (data) => {
          try {
            const r = await appendEpisode.mutateAsync(data);
            setEpisodeOpen(false);
            showToast(`L3 원본(${r.path})에 기록을 덧붙였어요.`);
            selectNote(r.noteId);
          } catch {
            showToast("L3 원본 기록에 실패했어요.");
          }
        }}
      />

      {toast ? <div className="offline-note" role="status">{toast}</div> : null}
    </div>
  );
}

/* ---------- 인라인 마크다운 렌더러 ([[wikilinks]], #tags, **bold**, `code`, [label](url)) ---------- */
function InlineMd({
  text, onWikiLink, onTag,
}: {
  text: string;
  onWikiLink: (target: string) => void;
  onTag: (tag: string) => void;
}) {
  const re = /\[\[([^[\]|#]+)(?:#[^[\]|]*)?(?:\|([^[\]]+))?\]\]|\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|(^|\s)#([A-Za-z0-9_\-/\uAC00-\uD7A3]+)/g;
  const parts: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let key = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1]) {
      const target = m[1].trim();
      const label = (m[2] ?? target).trim();
      parts.push(
        <button key={key++} type="button" className="wk-wikilink" onClick={() => onWikiLink(target)}>
          {label}
        </button>,
      );
    } else if (m[3]) {
      parts.push(<strong key={key++}>{m[3]}</strong>);
    } else if (m[4]) {
      parts.push(<code key={key++}>{m[4]}</code>);
    } else if (m[5] && m[6]) {
      parts.push(<a key={key++} href={m[6]} target="_blank" rel="noopener noreferrer">{m[5]}</a>);
    } else if (m[8]) {
      if (m[7]) parts.push(m[7]);
      const tag = m[8];
      parts.push(
        <button key={key++} type="button" className="wk-tag" onClick={() => onTag(tag)}>
          #{tag}
        </button>,
      );
    }
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

function MarkdownBlockView({
  block, onWikiLink, onTag, onToggleCheckbox, onCopied,
}: {
  block: MdBlock;
  onWikiLink: (target: string) => void;
  onTag: (tag: string) => void;
  onToggleCheckbox: (cbIndex: number) => void;
  onCopied: () => void;
}) {
  if (block.kind === "hr") return <hr />;
  if (block.kind === "heading") {
    if (block.level === 1) return <h1 id={block.id}><InlineMd text={block.text} onWikiLink={onWikiLink} onTag={onTag} /></h1>;
    if (block.level === 2) return <h2 id={block.id}><InlineMd text={block.text} onWikiLink={onWikiLink} onTag={onTag} /></h2>;
    return <h3 id={block.id}><InlineMd text={block.text} onWikiLink={onWikiLink} onTag={onTag} /></h3>;
  }
  if (block.kind === "paragraph") {
    return <p><InlineMd text={block.text} onWikiLink={onWikiLink} onTag={onTag} /></p>;
  }
  if (block.kind === "code") {
    return (
      <pre>
        <button
          type="button"
          className="wk-code-copy"
          onClick={() => { void navigator.clipboard?.writeText(block.code); onCopied(); }}
        >
          복사
        </button>
        <code>{block.code}</code>
      </pre>
    );
  }
  if (block.kind === "callout") {
    return (
      <aside className={`wk-callout ${block.calloutKind}`}>
        <div className="wk-callout-head">
          <span>{block.title}</span>
        </div>
        <div className="wk-callout-body">
          {block.lines.map((l, i) => <p key={i}><InlineMd text={l} onWikiLink={onWikiLink} onTag={onTag} /></p>)}
        </div>
      </aside>
    );
  }
  if (block.kind === "quote") {
    return (
      <div className="wk-quote-wrap">
        <Blockquote>
          {block.lines.map((l, i) => <p key={i}><InlineMd text={l} onWikiLink={onWikiLink} onTag={onTag} /></p>)}
        </Blockquote>
      </div>
    );
  }
  if (block.kind === "table") {
    return (
      <div className="wk-table-wrap">
        <table>
          <thead>
            <tr>{block.headers.map((h, i) => <th key={i}><InlineMd text={h} onWikiLink={onWikiLink} onTag={onTag} /></th>)}</tr>
          </thead>
          <tbody>
            {block.rows.map((r, ri) => (
              <tr key={ri}>{r.map((c, ci) => <td key={ci}><InlineMd text={c} onWikiLink={onWikiLink} onTag={onTag} /></td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (block.kind === "ul") {
    return (
      <ul>
        {block.items.map((it, idx) => (
          <li key={idx} className={it.checked !== null ? `wk-task-item${it.checked ? " done" : ""}` : undefined}>
            {it.checked !== null && it.cbIndex !== null ? (
              <input type="checkbox" checked={it.checked} onChange={() => onToggleCheckbox(it.cbIndex!)} />
            ) : null}
            <InlineMd text={it.text} onWikiLink={onWikiLink} onTag={onTag} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ol>
      {block.items.map((it, idx) => (
        <li key={idx}><InlineMd text={it} onWikiLink={onWikiLink} onTag={onTag} /></li>
      ))}
    </ol>
  );
}

/* ---------- Canvas Force-Directed 지식 그래프 ---------- */
function WikiForceGraph({
  graph, selectedId, mode, onSelect,
}: {
  graph: WikiGraphResponse | null;
  selectedId: string | null;
  mode: "global" | "local";
  onSelect: (id: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [themeTick, setThemeTick] = useState(0);
  useEffect(() => {
    const obs = new MutationObserver(() => setThemeTick((n) => n + 1));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);
  const simRef = useRef<{
    nodes: { id: string; title: string; paraLevel: ParaLevel; x: number; y: number; vx: number; vy: number }[];
    edges: { source: string; target: string }[];
    dragId: string | null;
  }>({ nodes: [], edges: [], dragId: null });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !graph) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(220, rect.width || 256);
    const h = Math.max(200, rect.height || 228);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    let visibleNodes = graph.nodes;
    let visibleEdges = graph.edges;
    if (mode === "local" && selectedId) {
      const keep = new Set<string>([selectedId]);
      for (const e of graph.edges) {
        if (e.source === selectedId) keep.add(e.target);
        if (e.target === selectedId) keep.add(e.source);
      }
      visibleNodes = graph.nodes.filter((n) => keep.has(n.id));
      visibleEdges = graph.edges.filter((e) => keep.has(e.source) && keep.has(e.target));
    }

    const simNodes = visibleNodes.map((n, idx) => {
      const angle = (idx / Math.max(1, visibleNodes.length)) * Math.PI * 2;
      const r = Math.min(w, h) * 0.3;
      return {
        id: n.id,
        title: n.title,
        paraLevel: n.paraLevel,
        x: w / 2 + Math.cos(angle) * r,
        y: h / 2 + Math.sin(angle) * r,
        vx: 0,
        vy: 0,
      };
    });
    simRef.current = { nodes: simNodes, edges: visibleEdges, dragId: null };

    const styles = getComputedStyle(document.documentElement);
    const colOf = (v: string) => styles.getPropertyValue(v).trim();
    const paraColor = (p: ParaLevel) => colOf(`--para-${p}`) || colOf("--ink");

    let raf = 0;
    let step = 0;
    const tick = () => {
      const { nodes, edges, dragId } = simRef.current;
      // Force layout step
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i]!;
        if (a.id === dragId) continue;
        a.vx += (w / 2 - a.x) * 0.008;
        a.vy += (h / 2 - a.y) * 0.008;
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j]!;
          const dx = a.x - b.x || 0.5;
          const dy = a.y - b.y || 0.5;
          const dist2 = Math.max(400, dx * dx + dy * dy);
          const f = 950 / dist2;
          a.vx += dx * f * 0.02;
          a.vy += dy * f * 0.02;
          if (b.id !== dragId) {
            b.vx -= dx * f * 0.02;
            b.vy -= dy * f * 0.02;
          }
        }
      }
      const byId = new Map(nodes.map((n) => [n.id, n]));
      for (const e of edges) {
        const a = byId.get(e.source);
        const b = byId.get(e.target);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        const pull = (d - 64) * 0.012;
        if (a.id !== dragId) { a.vx += (dx / d) * pull; a.vy += (dy / d) * pull; }
        if (b.id !== dragId) { b.vx -= (dx / d) * pull; b.vy -= (dy / d) * pull; }
      }
      for (const n of nodes) {
        if (n.id === dragId) continue;
        n.vx *= 0.84;
        n.vy *= 0.84;
        n.x = Math.max(48, Math.min(w - 48, n.x + n.vx));
        n.y = Math.max(18, Math.min(h - 24, n.y + n.vy));
      }

      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, w, h);

        ctx.strokeStyle = colOf("--border-strong");
        ctx.lineWidth = 1;
        for (const e of edges) {
          const a = byId.get(e.source);
          const b = byId.get(e.target);
          if (!a || !b) continue;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }

        ctx.font = "10.5px -apple-system, BlinkMacSystemFont, sans-serif";
        ctx.textAlign = "center";
        for (const n of nodes) {
          const active = n.id === selectedId;
          ctx.beginPath();
          ctx.arc(n.x, n.y, active ? 6.5 : 4.5, 0, Math.PI * 2);
          ctx.fillStyle = active ? colOf("--wiki-link") : paraColor(n.paraLevel);
          ctx.fill();
          ctx.fillStyle = active ? colOf("--text-primary") : colOf("--text-muted");
          const lbl = n.title.length > 14 ? `${n.title.slice(0, 13)}…` : n.title;
          ctx.fillText(lbl, n.x, n.y + 15);
        }
        ctx.restore();
      }
      step++;
      if (step < 140 || simRef.current.dragId) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [graph, selectedId, mode, themeTick]);

  const hitNode = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    return simRef.current.nodes.find((n) => Math.hypot(n.x - x, n.y - y) < 12) ?? null;
  };

  return (
    <div className="wk-graph-box">
      <canvas
        ref={canvasRef}
        onMouseDown={(e) => {
          const h = hitNode(e.clientX, e.clientY);
          if (h) simRef.current.dragId = h.id;
        }}
        onMouseMove={(e) => {
          const id = simRef.current.dragId;
          if (!id || !canvasRef.current) return;
          const rect = canvasRef.current.getBoundingClientRect();
          const node = simRef.current.nodes.find((n) => n.id === id);
          if (node) {
            node.x = e.clientX - rect.left;
            node.y = e.clientY - rect.top;
          }
        }}
        onMouseUp={(e) => {
          const dragged = simRef.current.dragId;
          simRef.current.dragId = null;
          if (dragged) {
            const h = hitNode(e.clientX, e.clientY);
            if (h && h.id === dragged) onSelect(h.id);
          }
        }}
      />
    </div>
  );
}
