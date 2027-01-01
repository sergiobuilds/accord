// 왼쪽 접이식 프로젝트 트리 레일: 1클릭 진입, 현재 공간 기본 필터, 완료·보관함 분리, 새 프로젝트/묶음 생성.
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Drawer } from "@astryxdesign/core/Drawer";
import { api } from "../../../lib/api";
import {
  dotDate, flattenTree, groupOptions, KEY_RE, moveItem, orderedRoles, siblingsOf,
  splitActiveAndDoneNodes, suggestKey, treeKeys, type TreeNode, type TreeRow, type TreeWorkspace,
} from "../../../lib/projects";
import { errText, useAnyCall, useCall, useProjectTree } from "../../../lib/q-projects";
import { useNarrow } from "../../../lib/useNarrow";
import type { ProjectHeader } from "../../../lib/work";
import { Icon } from "../../../components/Icon";
import { Dialog } from "./ui";

const LS_RAIL_OPEN = "accord.projectRailOpen";
const LS_LAST_PROJ = "accord.lastProject.";
const LS_PROJ_VIEW = "accord.projectView.";

export function readRailOpen(): boolean {
  if (typeof window !== "undefined" && window.innerWidth <= 900) return false;
  try { return localStorage.getItem(LS_RAIL_OPEN) !== "0"; } catch { return true; /* 저장소 접근 불가 시 기본 펼침 */ }
}
export function writeRailOpen(open: boolean) {
  try { localStorage.setItem(LS_RAIL_OPEN, open ? "1" : "0"); } catch { /* 저장소 접근 불가 시 무시 */ }
}
export function readLastProject(ws: string): string | null {
  try { return localStorage.getItem(LS_LAST_PROJ + ws); } catch { return null; /* 저장소 접근 불가 시 무시 */ }
}
export function writeLastProject(ws: string, id: string) {
  try { localStorage.setItem(LS_LAST_PROJ + ws, id); } catch { /* 저장소 접근 불가 시 무시 */ }
}
export function readProjectView(id: string): string | null {
  try { return localStorage.getItem(LS_PROJ_VIEW + id); } catch { return null; /* 저장소 접근 불가 시 무시 */ }
}
export function writeProjectView(id: string, view: string) {
  try { localStorage.setItem(LS_PROJ_VIEW + id, view); } catch { /* 저장소 접근 불가 시 무시 */ }
}

export function ProjectRail({
  ws, selectedId, open, onToggle,
}: {
  ws: string; selectedId?: string; open: boolean; onToggle: () => void;
}) {
  const navigate = useNavigate();
  const narrow = useNarrow("(max-width: 900px)");
  const tree = useProjectTree();
  const qc = useQueryClient();
  const anyCall = useAnyCall();
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState<{ parentId?: string; ws?: string } | null>(null);
  const [drag, setDrag] = useState<TreeRow | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const rawWss = useMemo(() => tree.data?.workspaces ?? [], [tree.data]);
  const hasMultiWs = rawWss.length > 1;
  const scopedWss = useMemo(() => {
    const list = hasMultiWs ? rawWss.filter((w) => w.slug === ws) : rawWss;
    return list.map((w) => {
      const { active } = splitActiveAndDoneNodes(w.nodes);
      return { ...w, nodes: active };
    });
  }, [rawWss, hasMultiWs, ws]);

  const doneItems = useMemo(() => {
    const list = hasMultiWs ? rawWss.filter((w) => w.slug === ws) : rawWss.filter((w) => !w.locked);
    return list.flatMap((w) => splitActiveAndDoneNodes(w.nodes).done.map((n) => ({ ws: w, node: n })));
  }, [rawWss, hasMultiWs, ws]);

  const rows = useMemo(() => flattenTree(scopedWss, collapsed, q), [scopedWss, collapsed, q]);

  const openNode = (targetWs: string, node: TreeNode) => {
    if (node.kind === "project") {
      const saved = readProjectView(node.id);
      const valid = saved && ["list", "wiki", "activity"].includes(saved) ? saved : undefined;
      void navigate({
        to: "/w/$ws/projects/$id",
        params: { ws: targetWs, id: node.id },
        search: valid ? { view: valid as "list" | "wiki" | "activity" } : {},
      });
    } else {
      void navigate({ to: "/w/$ws/projects/$id", params: { ws: targetWs, id: node.id }, search: {} });
    }
    if (narrow && open) onToggle();
  };

  const toggle = (key: string) => setCollapsed((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; });

  const canDrop = (a: TreeRow | null, b: TreeRow) => {
    if (!a || a.key === b.key || q.trim()) return false;
    if (a.kind === "role") return b.kind === "role";
    if (!a.node || !b.node || a.ws.id !== b.ws.id) return false;
    const sib = siblingsOf(a.ws, a.node.id);
    return !!sib?.some((n) => n.id === b.node!.id);
  };
  const drop = async (a: TreeRow, b: TreeRow) => {
    if (a.kind === "role") {
      const all = orderedRoles(rawWss);
      const key = (x: { ws: TreeWorkspace; role: { id: string } }) => `r:${x.ws.id}:${x.role.id}`;
      const from = all.findIndex((x) => key(x) === a.key), to = all.findIndex((x) => key(x) === b.key);
      if (from < 0 || to < 0) return;
      await api("/project-tree/roles/reorder", {
        method: "POST",
        body: JSON.stringify({ roles: moveItem(all, from, to).map((x) => ({ ws: x.ws.id, id: x.role.id })) }),
      }).catch(() => undefined);
    } else if (a.node && b.node) {
      const origWs = rawWss.find((w) => w.id === a.ws.id);
      const sib = origWs ? (siblingsOf(origWs, a.node.id) ?? []) : [];
      const from = sib.findIndex((n) => n.id === a.node!.id), to = sib.findIndex((n) => n.id === b.node!.id);
      if (from < 0 || to < 0) return;
      await anyCall.mutateAsync({
        ws: a.ws.slug,
        method: "POST",
        path: "/projects/reorder",
        body: { ids: moveItem(sib, from, to).map((n) => n.id) },
      }).catch(() => undefined);
    }
    await qc.invalidateQueries({ queryKey: ["x", "project-tree"] });
  };

  const railContent = (
    <div className="pj-rail-inner">
      <div className="pj-rail-head">
        <div className="pj-rail-top">
          <b>프로젝트</b>
          <span className="pj-rail-btns">
            <button type="button" className="icon-btn" title="새 프로젝트 또는 묶음" aria-label="새 프로젝트" onClick={() => setCreating({ ws })}>+</button>
            <button type="button" className="icon-btn" title="프로젝트 트리 접기" aria-label="프로젝트 트리 접기" onClick={onToggle}>
              <Icon name="collapse" size={14} />
            </button>
          </span>
        </div>
        <input className="pt-search" type="search" placeholder="프로젝트 찾기" aria-label="프로젝트 찾기" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="pj-rail-scroll" role="tree" aria-label="프로젝트 트리">
        {tree.isPending ? <div className="pj-loading">불러오는 중…</div> : null}
        {tree.isError ? <div className="empty error-text" role="alert">{errText(tree.error, "트리를 불러오지")}</div> : null}
        {rows.map((r) => {
          const label = r.kind === "base" && !r.ws.roles.length ? "프로젝트" : r.name;
          const isLocked = r.kind === "locked";
          const isSel = !!r.node && r.node.id === selectedId;
          return (
            <div
              key={r.key}
              role="treeitem"
              tabIndex={0}
              aria-level={r.depth + 1}
              aria-expanded={r.hasChildren ? r.expanded : undefined}
              aria-selected={isSel}
              className={`pj-rail-row${r.depth === 0 ? " top" : ""}${r.kind === "group" ? " grp" : ""}${isLocked ? " locked" : ""}${over === r.key ? " drop" : ""}${drag?.key === r.key ? " dragging" : ""}`}
              draggable={!q && (r.kind === "role" || !!r.node)}
              onDragStart={(e) => { setDrag(r); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", r.name); }}
              onDragOver={(e) => { if (canDrop(drag, r)) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; setOver(r.key); } }}
              onDragLeave={() => setOver((o) => (o === r.key ? null : o))}
              onDrop={(e) => { e.preventDefault(); const a = drag; setDrag(null); setOver(null); if (a && canDrop(a, r)) void drop(a, r); }}
              onDragEnd={() => { setDrag(null); setOver(null); }}
              style={{ paddingLeft: 8 + r.depth * 14 }}
              title={isLocked ? `${r.name} 워크스페이스는 잠겨 있어요.` : r.name}
              onClick={() => (r.node ? openNode(r.ws.slug, r.node) : r.hasChildren && toggle(r.key))}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (r.node) openNode(r.ws.slug, r.node); else if (r.hasChildren) toggle(r.key); }
              }}
            >
              {r.hasChildren ? (
                <button type="button" className="pt-caret" tabIndex={-1} aria-label={r.expanded ? `${label} 접기` : `${label} 펼치기`}
                  onClick={(e) => { e.stopPropagation(); toggle(r.key); }}>{r.expanded ? "▾" : "▸"}</button>
              ) : <span className="pt-caret" aria-hidden="true">{isLocked ? "▸" : ""}</span>}
              <span className="nm">{label}</span>
              {r.ws.slug !== ws && r.kind !== "base" && r.depth === 0 ? <span className="pt-badge">{r.ws.name}</span> : null}
              {r.node && r.node.openTasks > 0 ? <span className="pj-rail-cnt">{r.node.openTasks}</span> : null}
              {r.node?.nextDueOn && !r.node.openTasks ? <span className="pj-rail-due">{dotDate(r.node.nextDueOn)}</span> : null}
            </div>
          );
        })}
        {tree.data && !rows.length ? (
          <div className="empty">
            {q ? `"${q}"에 맞는 항목이 없어요.` : "아직 프로젝트가 없어요."}
          </div>
        ) : null}
      </div>

      <DoneAndArchivedFoot
        wss={hasMultiWs ? rawWss.filter((w) => w.slug === ws && !w.locked) : rawWss.filter((w) => !w.locked)}
        doneItems={doneItems}
        selectedId={selectedId}
        onPick={() => { if (narrow && open) onToggle(); }}
      />
    </div>
  );

  return (
    <>
      {narrow ? (
        <Drawer
          isOpen={open}
          onOpenChange={(next) => { if (next !== open) onToggle(); }}
          side="start"
          width={272}
          padding={0}
          label="프로젝트 목록"
        >
          {railContent}
        </Drawer>
      ) : (
        <aside className={`pj-rail${open ? "" : " closed"}`} aria-label="프로젝트 목록">
          {railContent}
        </aside>
      )}
      {creating ? (
        <CreateDialog
          wss={rawWss}
          defaults={creating}
          routeWs={ws}
          onClose={() => setCreating(null)}
          onCreated={(p) => { setCreating(null); if (narrow && open) onToggle(); void navigate({ to: "/w/$ws/projects/$id", params: { ws: creating.ws ?? ws, id: p.id }, search: {} }); }}
        />
      ) : null}
    </>
  );
}

function DoneAndArchivedFoot({
  wss, doneItems, selectedId, onPick,
}: {
  wss: TreeWorkspace[]; doneItems: { ws: TreeWorkspace; node: TreeNode }[]; selectedId?: string; onPick?: () => void;
}) {
  const qs = useQueries({
    queries: wss.map((w) => ({
      queryKey: ["w", w.slug, "projects", "archived"],
      queryFn: () => api<{ id: string; name: string; key: string | null; archivedAt: string | null }[]>(`/w/${w.slug}/projects?all=true`),
      staleTime: 60_000,
    })),
  });
  const archived = wss.flatMap((w, i) => (qs[i]?.data ?? []).filter((p) => p.archivedAt).map((p) => ({ ws: w, p })));
  const total = doneItems.length + archived.length;
  if (!total) return null;
  return (
    <details className="pt-foot pt-archived pj-rail-done">
      <summary>{`완료 · 보관함 (${total})`}</summary>
      <ul>
        {doneItems.map(({ ws, node }) => (
          <li key={`done:${ws.slug}:${node.id}`}>
            <Link to="/w/$ws/projects/$id" params={{ ws: ws.slug, id: node.id }} search={{}} aria-current={node.id === selectedId ? "page" : undefined} onClick={onPick}>
              <span>{node.name}</span><span className="hint">완료</span>
            </Link>
          </li>
        ))}
        {archived.map(({ ws, p }) => (
          <li key={`arch:${ws.slug}:${p.id}`}>
            <Link to="/w/$ws/projects/$id" params={{ ws: ws.slug, id: p.id }} search={{ view: "settings" }} aria-current={p.id === selectedId ? "page" : undefined} onClick={onPick}>
              <span className="pj-dot" /><span>{p.name}</span><span className="hint">보관</span>
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function CreateDialog({ wss, defaults, routeWs, onClose, onCreated }: {
  wss: TreeWorkspace[]; defaults: { parentId?: string; ws?: string }; routeWs: string; onClose: () => void; onCreated: (p: ProjectHeader) => void;
}) {
  const open = wss.filter((w) => !w.locked);
  const [slug, setSlug] = useState(defaults.ws ?? (open.find((w) => w.slug === routeWs) ?? open[0])?.slug ?? routeWs);
  const wsData = open.find((w) => w.slug === slug);
  const [kind, setKind] = useState<"group" | "project">(defaults.parentId ? "group" : "project");
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [keyTouched, setKeyTouched] = useState(false);
  const [parentId, setParentId] = useState(defaults.parentId ?? "");
  const [roleId, setRoleId] = useState("");
  const [summary, setSummary] = useState("");
  const [err, setErr] = useState("");
  const call = useCall(slug, { quiet: true });
  const groups = wsData ? groupOptions(wsData.nodes) : [];
  const taken = useMemo(() => treeKeys(wsData?.nodes ?? []), [wsData]);
  const k = keyTouched ? key : suggestKey(name, taken);
  const dup = taken.has(k);
  const ok = !!name.trim() && KEY_RE.test(k) && !dup;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    setErr("");
    try {
      const p = (await call.mutateAsync({ method: "POST", path: "/projects", body: { kind, key: k, name: name.trim(), parentId: parentId || undefined, roleId: roleId || undefined, summary: summary.trim() || undefined } })) as ProjectHeader;
      onCreated(p);
    } catch (x) { setErr(errText(x, "만들지")); }
  };
  return (
    <Dialog title={kind === "group" ? "새 묶음" : "새 프로젝트"} onClose={onClose}>
      <form className="pj-form" style={{ padding: 0 }} onSubmit={submit}>
        <span className="pj-muted">종류</span>
        <span className="pj-tabs" role="tablist" aria-label="종류">
          <button type="button" role="tab" aria-selected={kind === "project"} onClick={() => setKind("project")}>프로젝트</button>
          <button type="button" role="tab" aria-selected={kind === "group"} onClick={() => setKind("group")}>묶음</button>
        </span>
        <span />
        <span className="hint">{kind === "group" ? "묶음은 프로젝트 여러 개를 모아 두는 폴더예요. 작업은 그 안의 프로젝트에 둬요." : "프로젝트에 작업을 넣고 단계별로 진행해요. 비슷한 것끼리는 묶음으로 모을 수 있어요."}</span>
        <label htmlFor="np-ws">워크스페이스</label>
        <select id="np-ws" className="field" value={slug} onChange={(e) => { setSlug(e.target.value); setParentId(""); setRoleId(""); }}>
          {open.map((w) => <option key={w.slug} value={w.slug}>{w.name}</option>)}
        </select>
        <label htmlFor="np-name">이름</label>
        <input id="np-name" className="field" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder={kind === "group" ? "예: 교육 사업" : "예: 신제품 출시"} />
        <label htmlFor="np-key">번호 머리</label>
        <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input id="np-key" className="field mono" style={{ width: 120 }} value={k} maxLength={10} onChange={(e) => { setKeyTouched(true); setKey(e.target.value.toUpperCase()); }} placeholder="ABC" />
          {dup
            ? <span className="error-text" role="alert">{k}는 이 워크스페이스에서 이미 쓰고 있어요. 다른 머리를 적어 주세요.</span>
            : name.trim() && !KEY_RE.test(k)
            ? <span className="error-text" role="alert">{k ? "영문 대문자로 시작하고 영문·숫자만 2–10자로 적어 주세요." : "번호 머리를 영문으로 적어 주세요. 예: ABC"}</span>
            : <span className="hint">영문 대문자로 시작, 2–10자. 작업 번호가 {k || "KEY"}-1처럼 붙고, 나중에 바꿀 수 없어요.</span>}
        </span>
        <label htmlFor="np-parent">위 묶음</label>
        <select id="np-parent" className="field" value={parentId} onChange={(e) => setParentId(e.target.value)}>
          <option value="">없음(최상위)</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
        </select>
        <label htmlFor="np-role">역할</label>
        <select id="np-role" className="field" value={roleId} onChange={(e) => setRoleId(e.target.value)}>
          <option value="">{parentId ? "위 묶음 역할을 따름" : "없음"}</option>
          {(wsData?.roles ?? []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <label htmlFor="np-sum">짧은 설명</label>
        <input id="np-sum" className="field" value={summary} maxLength={500} onChange={(e) => setSummary(e.target.value)} placeholder="예: 3개월 안에 첫 버전 내기" />
        {err ? <span className="error-text" role="alert" style={{ gridColumn: "1 / -1" }}>{err}</span> : null}
        <span style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>닫기</button>
          <button className="btn btn-primary" disabled={!ok || call.isPending}>만들기</button>
        </span>
      </form>
    </Dialog>
  );
}
