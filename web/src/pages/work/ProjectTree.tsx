import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { firstActiveProjectId } from "../../lib/projects";
import { errText, useProjectTree } from "../../lib/q-projects";
import { CreateDialog, ProjectRail, readLastProject, readProjectView, readRailOpen, writeRailOpen } from "./project/ProjectRail";
import { Notice } from "./project/ui";
import "../../styles/projects.css";

/** 프로젝트 진입점: 왼쪽 트리 레일 + 마지막으로 연 프로젝트(또는 첫 활성 프로젝트)로 바로 이동. */
export function ProjectTreePage() {
  const { ws } = useParams({ from: "/w/$ws/projects" });
  const search = useSearch({ from: "/w/$ws/projects" });
  const navigate = useNavigate();
  const tree = useProjectTree();
  const [railOpen, setRailOpen] = useState(readRailOpen);
  const [creating, setCreating] = useState(false);

  const wss = useMemo(() => tree.data?.workspaces ?? [], [tree.data]);
  const currentWs = useMemo(() => wss.find((w) => w.slug === ws), [wss, ws]);
  const toggleRail = () => setRailOpen((v) => { const n = !v; writeRailOpen(n); return n; });

  useEffect(() => {
    if (!tree.data || !currentWs) return;
    if (search.id) {
      const saved = readProjectView(search.id);
      const valid = saved && ["list", "wiki", "activity"].includes(saved) ? saved : undefined;
      void navigate({
        to: "/w/$ws/projects/$id",
        params: { ws, id: search.id },
        search: valid ? { view: valid as "list" | "wiki" | "activity" } : {},
        replace: true,
      });
      return;
    }
    const lastId = readLastProject(ws);
    const hasLast = lastId && hasNode(currentWs.nodes, lastId);
    const target = hasLast ? lastId : firstActiveProjectId(currentWs);
    if (target) {
      const saved = readProjectView(target);
      const valid = saved && ["list", "wiki", "activity"].includes(saved) ? saved : undefined;
      void navigate({
        to: "/w/$ws/projects/$id",
        params: { ws, id: target },
        search: valid ? { view: valid as "list" | "wiki" | "activity" } : {},
        replace: true,
      });
    }
  }, [tree.data, currentWs, search.id, ws, navigate]);

  return (
    <div className="pj-shell">
      <ProjectRail ws={ws} open={railOpen} onToggle={toggleRail} />
      <div className="pj-pane">
        <div className="pj-body" style={{ justifyContent: "center", alignItems: "center" }}>
          {tree.isPending ? <div className="pj-loading">프로젝트를 불러오는 중…</div> : null}
          {tree.isError ? <div className="empty error-text" role="alert">{errText(tree.error, "트리를 불러오지")}</div> : null}
          {tree.data && !tree.isPending ? (
            <div className="empty" style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "center" }}>
              <span>아직 열 수 있는 프로젝트가 없어요.</span>
              <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>+ 새 프로젝트</button>
            </div>
          ) : null}
        </div>
      </div>
      {creating ? (
        <CreateDialog
          wss={wss}
          defaults={{ ws }}
          routeWs={ws}
          onClose={() => setCreating(false)}
          onCreated={(p) => { setCreating(false); void navigate({ to: "/w/$ws/projects/$id", params: { ws, id: p.id }, search: {} }); }}
        />
      ) : null}
      <Notice />
    </div>
  );
}

function hasNode(nodes: { id: string; children: { id: string; children: unknown[] }[] }[], id: string): boolean {
  for (const n of nodes) {
    if (n.id === id) return true;
    if (hasNode(n.children as typeof nodes, id)) return true;
  }
  return false;
}
