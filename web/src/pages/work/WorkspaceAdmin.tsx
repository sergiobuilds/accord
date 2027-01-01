// 설정 > 워크스페이스 이름 바꾸기, 구성원과 권한(초대·역할 바꾸기·내보내기·나가기). 바꾸기는 주인만 해요.
import type { UseQueryResult } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { josa } from "../../lib/josa";
import {
  adminError, useInvite, useInvites, useLockWorkspace, useRemoveMember, useRenameWorkspace, useRevokeInvite, useSetRole,
} from "../../lib/q-workspace-admin";
import type { Member } from "../../lib/work";

export function RenameRow({ ws, name, owner }: { ws: string; name: string; owner: boolean }) {
  const rename = useRenameWorkspace(ws);
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(name);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (!edit) setV(name); }, [name, edit]);
  if (edit) {
    return (
      <form className="st-row" onSubmit={(e) => {
        e.preventDefault();
        const n = v.trim();
        if (!n) { setErr("이름을 써 주세요."); return; }
        rename.mutate(n, { onSuccess: () => { setEdit(false); setErr(null); }, onError: (x) => setErr(adminError(x, "바꾸지 못했어요.")) });
      }}>
        <label className="st-label" htmlFor="st-ws-name">이름</label>
        <span>
          <input id="st-ws-name" className="field" value={v} maxLength={40} autoFocus onChange={(e) => setV(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") { setEdit(false); setErr(null); } }} />
          {err ? <span className="error-text" role="alert"> {err}</span> : null}
        </span>
        <span className="sc-actions">
          <button className="btn btn-primary" disabled={rename.isPending}>저장</button>
          <button type="button" className="btn btn-ghost" onClick={() => { setEdit(false); setErr(null); }}>그만두기</button>
        </span>
      </form>
    );
  }
  return (
    <div className="st-row">
      <span className="st-label">이름</span><span>{name}</span>
      <button className="btn" disabled={!owner} title={owner ? undefined : "워크스페이스 주인만 바꿀 수 있어요."} onClick={() => setEdit(true)}>바꾸기</button>
    </div>
  );
}

export function LockRow({ ws, name, locked, personal, owner }: { ws: string; name: string; locked: boolean; personal: boolean; owner: boolean }) {
  const lock = useLockWorkspace(ws);
  const [err, setErr] = useState<string | null>(null);
  if (personal) return null;
  return (
    <div className="st-row">
      <span className="st-label">공간 잠금</span>
      <span>
        {locked ? "잠김 · 구성원 열람·수정 중지됨" : "열림 · 구성원이 쓸 수 있어요"}
        {err ? <span className="error-text" role="alert"> · {err}</span> : null}
      </span>
      <button
        className={`btn${locked ? " btn-primary" : ""}`}
        disabled={!owner || lock.isPending}
        title={owner ? undefined : "워크스페이스 주인만 잠그거나 풀 수 있어요."}
        onClick={() => {
          if (!locked && !window.confirm(`「${name}」 워크스페이스를 잠글까요? 잠그면 모든 구성원의 API 접근이 멈추고 주인만 잠금을 풀 수 있어요.`)) return;
          setErr(null);
          lock.mutate(!locked, { onError: (x) => setErr(adminError(x, "바꾸지 못했어요.")) });
        }}
      >
        {locked ? "잠금 풀기" : "워크스페이스 잠그기"}
      </button>
    </div>
  );
}
export function MembersCard({ ws, name, owner, members, personal = false }: {
  ws: string; name: string; owner: boolean; members: UseQueryResult<Member[] | null>; personal?: boolean;
}) {
  const invites = useInvites(ws, owner && !personal);
  const invite = useInvite(ws);
  const revoke = useRevokeInvite(ws);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"owner" | "member">("member");
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);
  const copyInviteGuide = () => {
    const text = `「${name}」 Accord 워크스페이스에 초대합니다.\n접속 주소: ${window.location.origin}/login\n초대받은 이메일 계정으로 로그인해 주세요.`;
    void navigator.clipboard?.writeText(text);
    setMsg({ text: "초대 안내 문구와 접속 주소를 복사했어요.", error: false });
  };
  return (
    <div id="st-members" className="card">
      <div className="card-head st-head">
        <h2 className="card-title">구성원과 권한 · {name}</h2>
        {personal ? <span className="team-meta">개인 워크스페이스는 나만 봐요. 함께 쓰려면 팀 워크스페이스를 만들어 초대해 주세요.</span> : (
          <span className="sc-actions">
            <button className="btn" onClick={copyInviteGuide}>초대 안내 복사</button>
            <button className="btn btn-primary" disabled={!owner} title={owner ? undefined : "워크스페이스 주인만 초대할 수 있어요."}
              aria-expanded={open} onClick={() => setOpen(!open)}>+ 초대</button>
          </span>
        )}
      </div>
      {open && owner && !personal ? (
        <form className="sc-add sc-form" onSubmit={(e) => {
          e.preventDefault();
          const m = email.trim();
          invite.mutate({ email: m, role }, {
            onSuccess: (r) => {
              setEmail("");
              setMsg({
                error: false,
                text: r.status === "added" ? `${m}님을 바로 구성원으로 넣었어요.`
                  : r.status === "already" ? `${m}님은 이미 구성원이에요.`
                  : `${m}${josa(m, "으로")} 초대를 남겼어요. 7일 안에 해당 이메일로 가입하거나 로그인하면 합류돼요.`,
              });
            },
            onError: (x) => setMsg({ text: adminError(x, "초대하지 못했어요."), error: true }),
          });
        }}>
          <p className="hint">초대는 7일간 유효해요. 초대받은 사람이 해당 이메일 주소로 가입하거나 로그인하면 워크스페이스에 합류해요.</p>
          <label>메일<input className="field" type="email" required value={email} placeholder="name@example.com" onChange={(e) => setEmail(e.target.value)} /></label>
          <label>역할
            <select className="field" value={role} onChange={(e) => setRole(e.target.value as "owner" | "member")}>
              <option value="member">구성원</option>
              <option value="owner">주인</option>
            </select>
          </label>
          <button className="btn btn-primary" disabled={invite.isPending}>초대하기</button>
          <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>닫기</button>
        </form>
      ) : null}
      {msg ? <div className={`st-note${msg.error ? " error-text" : ""}`} role={msg.error ? "alert" : "status"}>{msg.text}</div> : null}
      {members.isPending ? <div className="empty">불러오는 중</div> : null}
      {members.isError ? <div className="empty error-text" role="alert">구성원을 불러오지 못했어요.</div> : null}
      {members.data?.map((m) => <MemberRow key={m.userId} ws={ws} m={m} owner={owner} personal={personal} onMsg={(text, error = false) => setMsg({ text, error })} />)}
      {owner && !personal && invites.data?.map((i) => (
        <div key={i.id} className="st-member">
          <span className="st-avatar" aria-hidden="true">{i.email.slice(0, 1).toUpperCase()}</span>
          <span className="st-member-name"><b>{i.email}</b><span>초대 대기 · {new Date(Date.parse(i.createdAt) + 7 * 86400_000).toLocaleString("ko-KR")} 만료 예정</span></span>
          <span>{i.role === "owner" ? "주인" : "구성원"}</span>
          <span className="pill">초대함</span>
          <button className="icon-btn st-more" aria-label={`${i.email} 초대 거두기`} title="초대 거두기" onClick={() => {
            if (!window.confirm(`${i.email} 초대를 거둘까요?`)) return;
            revoke.mutate(i.id, { onError: (x) => setMsg({ text: adminError(x, "거두지 못했어요."), error: true }) });
          }}>✕</button>
        </div>
      ))}
      {!personal && <p className="st-later">「{name}」의 모든 구성원이 이 공간에 저장한 플래너·일정·기록과 프로젝트 작업을 볼 수 있어요. 나만 볼 내용은 개인 워크스페이스에 작성해 주세요.</p>}
    </div>
  );
}

function MemberRow({ ws, m, owner, personal, onMsg }: { ws: string; m: Member; owner: boolean; personal: boolean; onMsg: (t: string, error?: boolean) => void }) {
  const setRole = useSetRole(ws);
  const remove = useRemoveMember(ws);
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!menu) return;
    const out = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setMenu(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
    document.addEventListener("mousedown", out);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", out); document.removeEventListener("keydown", esc); };
  }, [menu]);
  const canMenu = !personal && (owner || m.isMe);
  const fail = (x: unknown) => onMsg(adminError(x, "바꾸지 못했어요."), true);
  return (
    <div className="st-member">
      <span className="st-avatar" aria-hidden="true">{m.displayName.slice(0, 1).toUpperCase()}</span>
      <span className="st-member-name"><b>{m.displayName}</b><span>{m.isMe ? `본인 · ${m.email}` : m.email}</span></span>
      <span>{m.role === "owner" ? "주인" : "구성원"}</span>
      <span className="pill">활성</span>
      <span ref={ref} style={{ position: "relative" }}>
        <button className="icon-btn st-more" disabled={!canMenu} aria-haspopup="menu" aria-expanded={menu}
          aria-label={`${m.displayName} 역할·내보내기`} onClick={() => setMenu(!menu)}>⋯</button>
        {menu ? (
          <div className="menu" role="menu" style={{ right: 0, top: 30, width: 180 }}>
            {owner ? (
              <button role="menuitem" onClick={() => {
                setMenu(false);
                const next = m.role === "owner" ? "member" : "owner";
                setRole.mutate({ userId: m.userId, role: next }, {
                  onSuccess: () => onMsg(`${m.displayName}님을 ${next === "owner" ? "주인" : "구성원"}으로 바꿨어요.`),
                  onError: fail,
                });
              }}>{m.role === "owner" ? "구성원으로 바꾸기" : "주인으로 바꾸기"}</button>
            ) : null}
            <button role="menuitem" onClick={() => {
              setMenu(false);
              const q = m.isMe ? "이 워크스페이스에서 나갈까요? 다시 들어오려면 주인이 초대해야 해요." : `${m.displayName}님을 내보낼까요? 이 워크스페이스가 더는 보이지 않아요.`;
              if (!window.confirm(q)) return;
              remove.mutate(m.userId, {
                onSuccess: () => { if (m.isMe) void navigate({ to: "/" }); else onMsg(`${m.displayName}님을 내보냈어요.`); },
                onError: fail,
              });
            }}>{m.isMe ? "나가기" : "내보내기"}</button>
          </div>
        ) : null}
      </span>
    </div>
  );
}
