// 프로젝트 설정 > 공유와 공개: 팀 전체 공개 / 지정 팀원만 공개.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, ApiError } from "../../../lib/api";

type Visibility = "workspace" | "members";

interface SharingMember {
  userId: string;
  name: string;
  email: string;
  workspaceRole: "owner" | "member";
  hasAccess: boolean;
}

interface SharingResponse {
  visibility: Visibility;
  canManage: boolean;
  members: SharingMember[];
}

export function ProjectSharing({ ws, projectId }: { ws: string; projectId: string }) {
  const qc = useQueryClient();
  const qKey = ["w", ws, "project", projectId, "sharing"];
  const q = useQuery({
    queryKey: qKey,
    queryFn: () => api<SharingResponse>(`/w/${ws}/projects/${projectId}/sharing`),
  });
  const [draftVis, setDraftVis] = useState<Visibility | null>(null);
  const [draftIds, setDraftIds] = useState<string[] | null>(null);
  const [msg, setMsg] = useState<{ text: string; err: boolean } | null>(null);

  const data = q.data;
  const vis: Visibility = draftVis ?? data?.visibility ?? "workspace";
  const selectedIds = draftIds ?? (data?.members.filter((m) => m.hasAccess).map((m) => m.userId) ?? []);
  const dirty = draftVis !== null || draftIds !== null;

  const save = useMutation({
    mutationFn: () =>
      api<SharingResponse>(`/w/${ws}/projects/${projectId}/sharing`, {
        method: "PUT",
        body: JSON.stringify({
          visibility: vis,
          memberIds: vis === "members" ? selectedIds : [],
        }),
      }),
    onSuccess: (next) => {
      qc.setQueryData(qKey, next);
      void qc.invalidateQueries({ queryKey: ["w", ws, "projects"] });
      void qc.invalidateQueries({ queryKey: ["w", ws, "project", projectId] });
      void qc.invalidateQueries({ queryKey: ["x", "project-tree"] });
      setDraftVis(null);
      setDraftIds(null);
      setMsg({ text: "공유 설정을 저장했어요.", err: false });
    },
    onError: (e) => {
      const text = e instanceof ApiError ? e.message : "공유 설정을 저장하지 못했어요.";
      setMsg({ text, err: true });
    },
  });

  const toggleMember = (userId: string) => {
    const base = selectedIds;
    const next = base.includes(userId) ? base.filter((id) => id !== userId) : [...base, userId];
    setDraftIds(next);
    setMsg(null);
  };

  const switchVis = (nextVis: Visibility) => {
    setDraftVis(nextVis);
    if (nextVis === "members" && draftIds === null && data) {
      setDraftIds(data.members.filter((m) => m.hasAccess).map((m) => m.userId));
    }
    setMsg(null);
  };

  return (
    <section className="pj-card2" id="set-sharing" tabIndex={-1} aria-label="공유와 공개">
      <div className="pj-card2-head">
        <h3>공유와 공개</h3>
        <span className="hint">{vis === "workspace" ? "팀 전체 공개" : "지정 팀원만 공개"}</span>
      </div>
      {q.isPending ? <div className="pj-loading">불러오는 중…</div> : null}
      {q.isError ? (
        <div className="empty error-text" role="alert">
          {q.error instanceof ApiError ? q.error.message : "공유 설정을 불러오지 못했어요."}
        </div>
      ) : null}
      {data ? (
        <>
          <label className="pj-toggle-row" style={{ cursor: "pointer" }}>
            <span>
              <b>팀 전체 공개</b>
              <small>워크스페이스 모든 구성원이 이 프로젝트와 작업을 보고 고칠 수 있어요.</small>
            </span>
            <input
              type="radio"
              name={`vis-${projectId}`}
              value="workspace"
              checked={vis === "workspace"}
              disabled={!data.canManage}
              onChange={() => switchVis("workspace")}
            />
          </label>
          <label className="pj-toggle-row" style={{ cursor: "pointer" }}>
            <span>
              <b>지정 팀원만 공개</b>
              <small>선택한 팀원과 워크스페이스 소유자만 보고 고칠 수 있어요.</small>
            </span>
            <input
              type="radio"
              name={`vis-${projectId}`}
              value="members"
              checked={vis === "members"}
              disabled={!data.canManage}
              onChange={() => switchVis("members")}
            />
          </label>
          {vis === "members" ? (
            <div style={{ borderTop: "1px solid var(--border-subtle)", padding: "8px 14px", display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="hint">접근할 수 있는 팀원</span>
              {data.members.map((m) => {
                const isOwner = m.workspaceRole === "owner";
                const checked = isOwner || selectedIds.includes(m.userId);
                return (
                  <label
                    key={m.userId}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      padding: "4px 0",
                      cursor: isOwner || !data.canManage ? "default" : "pointer",
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isOwner || !data.canManage}
                        onChange={() => toggleMember(m.userId)}
                      />
                      <span style={{ fontSize: "var(--fs-12-5)", fontWeight: 520 }}>{m.name}</span>
                      <span className="hint" style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{m.email}</span>
                    </span>
                    {isOwner ? <span className="pill">소유자 · 항상 접근</span> : null}
                  </label>
                );
              })}
            </div>
          ) : null}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "10px 14px", borderTop: "1px solid var(--border-subtle)" }}>
            <span>
              {msg ? (
                <span className={msg.err ? "error-text" : "hint"} role={msg.err ? "alert" : "status"}>
                  {msg.text}
                </span>
              ) : null}
            </span>
            <button
              className="btn btn-primary"
              disabled={!data.canManage || save.isPending || (!dirty && vis === data.visibility)}
              onClick={() => save.mutate()}
            >
              저장
            </button>
          </div>
        </>
      ) : null}
    </section>
  );
}
