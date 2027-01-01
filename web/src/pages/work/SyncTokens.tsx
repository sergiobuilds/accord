// 설정 > 에이전트 · CLI / MCP 토큰: Claude Code · Codex · Git 훅 · MCP 클라이언트용 워크스페이스 스코프 토큰 발급·폐기.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, ApiError } from "../../lib/api";

interface SyncTokenItem {
  id: string;
  label: string;
  scope?: "read" | "write";
  createdAt: string;
  expiresAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

interface SyncTokensResponse {
  tokens: SyncTokenItem[];
}

interface CreatedSyncToken {
  id: string;
  label: string;
  scope?: "read" | "write";
  token: string;
  expiresAt: string;
}

function fmtDate(iso: string | null): string {
  if (!iso) return "미사용";
  return new Date(iso).toLocaleDateString("ko-KR", { dateStyle: "medium" });
}

export function SyncTokensCard({ ws }: { ws: string }) {
  const qc = useQueryClient();
  const qKey = ["w", ws, "sync-tokens"];
  const q = useQuery({
    queryKey: qKey,
    queryFn: () => api<SyncTokensResponse>(`/w/${ws}/sync-tokens`),
  });
  const [label, setLabel] = useState("Claude Code / MCP");
  const [scope, setScope] = useState<"read" | "write">("write");
  const [days, setDays] = useState(90);
  const [issued, setIssued] = useState<CreatedSyncToken | null>(null);
  const [msg, setMsg] = useState<{ text: string; err: boolean } | null>(null);

  const create = useMutation({
    mutationFn: () =>
      api<CreatedSyncToken>(`/w/${ws}/sync-tokens`, {
        method: "POST",
        body: JSON.stringify({ label: label.trim(), expiresInDays: days, scope }),
      }),
    onSuccess: (created) => {
      setIssued(created);
      setMsg({ text: "동기화 토큰을 발급했어요.", err: false });
      void qc.invalidateQueries({ queryKey: qKey });
    },
    onError: (e) => {
      setMsg({ text: e instanceof ApiError ? e.message : "토큰을 발급하지 못했어요.", err: true });
    },
  });

  const revoke = useMutation({
    mutationFn: (id: string) => api(`/w/${ws}/sync-tokens/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setMsg({ text: "토큰을 폐기했어요.", err: false });
      void qc.invalidateQueries({ queryKey: qKey });
    },
    onError: (e) => {
      setMsg({ text: e instanceof ApiError ? e.message : "토큰을 폐기하지 못했어요.", err: true });
    },
  });

  const copyToken = (token: string) => {
    void navigator.clipboard?.writeText(token);
    setMsg({ text: "동기화 토큰을 복사했어요.", err: false });
  };

  return (
    <div id="st-sync" className="card">
      <div className="card-head">
        <h2 className="card-title">에이전트 · CLI / MCP 토큰</h2>
      </div>
      <p className="hint" style={{ margin: "0 14px 10px" }}>
        Claude Code, Codex, Git 훅 및 MCP 클라이언트(`/api/mcp`)가 이 워크스페이스의 위키·작업·CLI 활동에 접근할 때 쓰는 전용 토큰입니다.
      </p>
      {msg ? (
        <div className={msg.err ? "st-note error-text" : "st-note"} role={msg.err ? "alert" : "status"}>
          {msg.text}
        </div>
      ) : null}
      {issued ? (
        <div className="st-note sc-token" role="alert">
          <span><b>{issued.label}</b> 토큰이 발급되었어요. 닫기 전에 안전한 곳에 복사해 주세요.</span>
          <code>{issued.token}</code>
          <span className="sc-actions">
            <button className="btn" type="button" onClick={() => copyToken(issued.token)}>복사</button>
            <button className="btn btn-ghost" type="button" onClick={() => setIssued(null)}>닫기</button>
          </span>
        </div>
      ) : null}
      <form
        className="sc-add"
        onSubmit={(e) => {
          e.preventDefault();
          if (!label.trim()) return;
          setMsg(null);
          create.mutate();
        }}
      >
        <div className="sc-add-row">
          <input
            className="field"
            value={label}
            maxLength={80}
            aria-label="토큰 이름"
            placeholder="예: Claude Code / MCP"
            onChange={(e) => setLabel(e.target.value)}
            required
          />
          <select
            className="field"
            aria-label="토큰 권한"
            value={scope}
            onChange={(e) => setScope(e.target.value as "read" | "write")}
          >
            <option value="write">읽기 + 쓰기</option>
            <option value="read">읽기 전용</option>
          </select>
          <select
            className="field"
            aria-label="토큰 만료 기간"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            <option value={30}>30일</option>
            <option value={90}>90일</option>
            <option value={365}>365일</option>
          </select>
          <button className="btn btn-primary" type="submit" disabled={create.isPending || !label.trim()}>
            토큰 발급
          </button>
        </div>
      </form>
      {q.isPending ? <div className="empty">불러오는 중</div> : null}
      {q.isError ? (
        <div className="empty error-text" role="alert">동기화 토큰 목록을 불러오지 못했어요.</div>
      ) : null}
      {q.data?.tokens.map((t) => {
        const revoked = Boolean(t.revokedAt);
        return (
          <div key={t.id} className={`st-conn sc-row${revoked ? " is-off" : ""}`}>
            <span className="sc-main">
              <b>{t.label}</b>
              <span className="st-conn-desc">
                권한 {t.scope === "read" ? "읽기 전용" : "읽기+쓰기"} · 발급 {fmtDate(t.createdAt)} · 만료 {fmtDate(t.expiresAt)} · 마지막 사용 {fmtDate(t.lastUsedAt)}
              </span>
            </span>
            <span className={`pill${revoked ? " sc-warn" : ""}`}>{revoked ? "폐기됨" : "활성"}</span>
            <span className="sc-actions">
              {!revoked ? (
                <button
                  className="btn btn-ghost btn-danger"
                  disabled={revoke.isPending}
                  onClick={() => {
                    if (!window.confirm(`「${t.label}」 토큰을 폐기할까요? 연결된 CLI·MCP 접근이 즉시 멈춰요.`)) return;
                    revoke.mutate(t.id);
                  }}
                >
                  폐기
                </button>
              ) : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}
