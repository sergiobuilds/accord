import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { todayKst } from "../lib/dates";
import { useDirectionNotes, useGoals, useMe, useMissions, useProjects, useRoles, useValues, useWsCall } from "../lib/queries";
import { roleColor, ROLE_TONES } from "../lib/roles";
import type { CoreValue, DirectionNote, DirectionStatus, LifeRole, MissionVersion } from "../lib/types";
import { privateStorageKey } from "../lib/privacy";
import { josa } from "../lib/josa";

type Tab = "mission" | "values" | "roles" | "notes";
const TABS: [Tab, string][] = [["mission", "원칙 문서"], ["values", "핵심 가치"], ["roles", "역할"], ["notes", "방향 메모"]];
const KINDS: [MissionVersion["kind"], string][] = [["personal", "개인"], ["family", "가족"], ["company", "회사"]];
const DIR_STATUS: [DirectionStatus, string][] = [["exploring", "탐색 중"], ["confirmed", "확인됨"], ["hold", "보류"]];
const DIR_LABEL: Record<DirectionStatus, string> = { exploring: "탐색 중", confirmed: "확인됨", hold: "보류" };

const stamp = (iso: string) => {
  const d = new Date(iso);
  const k = new Date(d.getTime() + 9 * 3_600_000).toISOString();
  return `${k.slice(0, 4)}. ${Number(k.slice(5, 7))}. ${Number(k.slice(8, 10))}. ${k.slice(11, 16)}`;
};

const longStamp = (iso: string) => {
  const k = new Date(new Date(iso).getTime() + 9 * 3_600_000).toISOString();
  return `${k.slice(0, 4)}년 ${Number(k.slice(5, 7))}월 ${Number(k.slice(8, 10))}일 ${k.slice(11, 16)}`;
};

/** 원칙 장: 원칙 문서 이력, 핵심 가치, 역할, 방향 메모. */
export function MissionPage() {
  const { ws } = useParams({ from: "/w/$ws/mission" });
  const { tab = "mission" } = useSearch({ from: "/w/$ws/mission" });
  const navigate = useNavigate();
  const owner = useMe().data?.id;
  if (!owner) return null;
  return (
    <>
      <header className="page-head">
        <h1 className="page-title">원칙</h1>
        <span className="page-sub">판단이 흔들릴 때 돌아오는 나의 기준과 역할</span>
        <div className="seg" style={{ marginLeft: "auto" }} role="tablist">
          {TABS.map(([k, l]) => <button key={k} role="tab" aria-pressed={tab === k} aria-selected={tab === k} onClick={() => void navigate({ to: "/w/$ws/mission", params: { ws }, search: { tab: k } })}>{l}</button>)}
        </div>
      </header>
      {tab === "mission" ? <MissionTab key={JSON.stringify([owner, ws])} ws={ws} owner={owner} /> : tab === "values" ? <ValuesTab ws={ws} /> : tab === "roles" ? <RolesTab ws={ws} /> : <NotesTab ws={ws} />}
    </>
  );
}

function MissionTab({ ws, owner }: { ws: string; owner: string }) {
  const [kind, setKind] = useState<MissionVersion["kind"]>("personal");
  const all = [useMissions(ws, "personal"), useMissions(ws, "family"), useMissions(ws, "company")];
  const history = all.flatMap((q) => q.data ?? []).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const list = history.filter((m) => m.kind === kind);
  const [selId, setSelId] = useState<string | null>(null);
  const sel = history.find((m) => m.id === selId) ?? list[0];
  const [draft, setDraft] = useState("");
  const [restored, setRestored] = useState(false);
  const draftKey = privateStorageKey("mission", owner, ws, kind, sel?.id ?? "");
  useEffect(() => {
    const kept = readDraft(draftKey);
    const base = sel?.id ?? null;
    if (kept && kept.base === base && kept.text.trim() !== (sel?.body ?? "").trim()) { setDraft(kept.text); setRestored(true); }
    else { setDraft(sel?.body ?? ""); setRestored(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, sel?.id, sel?.body]);
  const edit = (text: string) => {
    setDraft(text);
    setRestored(false);
    if (text.trim() === (sel?.body ?? "").trim()) localStorage.removeItem(draftKey);
    else localStorage.setItem(draftKey, JSON.stringify({ base: sel?.id ?? null, text }));
  };
  const call = useWsCall(ws);
  const values = useValues(ws).data ?? [];
  const roles = useRoles(ws).data ?? [];
  const latest = list[0];
  const dirty = draft.trim() !== (sel?.body ?? "").trim();
  return (
    <div className="ms-grid ms-main">
      <section className="card">
        <h2 className="card-head">이전 버전</h2>
        <ul className="rec-list">
          {history.map((m) => (
            <li key={m.id}>
              <button className="ms-hist" aria-current={sel?.id === m.id} onClick={() => { setSelId(m.id); setKind(m.kind); }}>
                <span className="ms-hist-text" title={m.body}><b className="tnum">{stamp(m.createdAt)}</b><span>{m.body.split("\n")[0]}</span></span>
                <span className="ms-kind">{KINDS.find(([k]) => k === m.kind)?.[1]}</span>
              </button>
            </li>
          ))}
        </ul>
        {history.length === 0 ? <div className="empty">아직 적은 원칙이 없어요. 첫 원칙을 적어 보세요.</div> : null}
      </section>
      <div className="rec-right">
        <section className="card ms-editor">
          <div className="card-head">
            <span><b>원칙 문서</b> <span className="hint">{sel ? `${longStamp(sel.createdAt)} 저장${sel.id !== latest?.id ? " · 예전 버전" : ""}` : "새로 쓰기"}</span></span>
            <div className="seg">{KINDS.map(([k, l]) => <button key={k} aria-pressed={kind === k} onClick={() => { setKind(k); setSelId(null); }}>{l}</button>)}</div>
          </div>
          <textarea className="ms-text" value={draft} onChange={(e) => edit(e.target.value)} aria-label="원칙 문서" placeholder="중요한 결정을 내릴 때 지키고 싶은 기준, 하지 않을 일, 집중할 방향을 적어 두세요." />
          <div className="ms-foot">
            <span className="hint">{restored ? "저장하지 않은 글을 되살렸어요. " : ""}저장하면 새 버전으로 쌓이고 예전 버전은 그대로 남아요.{call.isError ? " · 저장하지 못했어요." : ""}</span>
            <button className="btn btn-primary" disabled={!draft.trim() || !dirty || call.isPending}
              onClick={() => call.mutate({ method: "POST", path: "/missions", body: { kind, body: draft.trim() } }, { onSuccess: () => { localStorage.removeItem(draftKey); setSelId(null); } })}>새 버전으로 저장</button>
          </div>
        </section>
        <div className="ms-two">
          <section className="card ms-mini">
            <div className="ms-mini-head">
              <h3>핵심 가치 <span className="hint">· 순서대로</span></h3>
              <Link className="team-more" to="/w/$ws/mission" params={{ ws }} search={{ tab: "values" }}>관리 ›</Link>
            </div>
            {values.length ? (
              <ol className="ms-list">{values.map((v, i) => <li key={v.id}><span className="hint tnum">{i + 1}</span><b>{v.name}</b><span className="hint">{v.goalCount ? `목표 ${v.goalCount}` : v.roleCount ? `역할 ${v.roleCount}` : "연결 없음"}</span></li>)}</ol>
            ) : (
              <div className="empty-cta">
                <span className="hint">지키고 싶은 핵심 가치를 순서대로 적어 보세요.</span>
                <Link className="btn" to="/w/$ws/mission" params={{ ws }} search={{ tab: "values" }}>+ 핵심 가치 추가</Link>
              </div>
            )}
          </section>
          <section className="card ms-mini">
            <div className="ms-mini-head">
              <h3>역할</h3>
              <Link className="team-more" to="/w/$ws/mission" params={{ ws }} search={{ tab: "roles" }}>관리 ›</Link>
            </div>
            {roles.length ? (
              <ul className="ms-list ms-roles">{roles.map((r) => <li key={r.id}><b title={r.name}>{r.name}</b><span className="hint">{r.statement}</span></li>)}</ul>
            ) : (
              <div className="empty-cta">
                <span className="hint">목표와 주간 계획을 묶어 줄 역할을 만들어 보세요.</span>
                <Link className="btn" to="/w/$ws/mission" params={{ ws }} search={{ tab: "roles" }}>+ 역할 만들기</Link>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function ValuesTab({ ws }: { ws: string }) {
  const values = useValues(ws).data ?? [];
  const call = useWsCall(ws);
  const [name, setName] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const swap = (a: CoreValue, b: CoreValue) => {
    if (a.id === b.id) return;
    call.mutate({ method: "PATCH", path: `/values/${a.id}`, body: { version: a.version, position: b.position } });
    call.mutate({ method: "PATCH", path: `/values/${b.id}`, body: { version: b.version, position: a.position } });
  };
  const move = (v: CoreValue, dir: -1 | 1) => {
    const i = values.indexOf(v), other = values[i + dir];
    if (other) swap(v, other);
  };
  return (
    <section className="card" style={{ margin: "0 var(--page-pad-x) 22px", maxWidth: 760 }}>
      <h2 className="card-head"><span>핵심 가치 <span className="hint">· 끌거나 ↑↓로 순서를 정해요. 목표와 역할에 연결돼요.</span></span></h2>
      <ol className="ms-values">
        {values.map((v, i) => (
          <li
            key={v.id}
            draggable
            onDragStart={() => setDragId(v.id)}
            onDragEnd={() => setDragId(null)}
            onDragOver={(e) => { if (dragId && dragId !== v.id) e.preventDefault(); }}
            onDrop={(e) => {
              e.preventDefault();
              const src = values.find((x) => x.id === dragId);
              setDragId(null);
              if (src) swap(src, v);
            }}
            style={{ cursor: "grab" }}
          >
            <span className="hint tnum">{i + 1}</span>
            <input className="field" defaultValue={v.name} aria-label="가치 이름" onBlur={(e) => { if (!e.target.value.trim()) { e.target.value = v.name; return; } if (e.target.value !== v.name) call.mutate({ method: "PATCH", path: `/values/${v.id}`, body: { version: v.version, name: e.target.value.trim() } }); }} />
            <input className="field" style={{ flex: 2 }} defaultValue={v.description} placeholder="이 가치가 뜻하는 것" aria-label="설명" onBlur={(e) => e.target.value !== v.description && call.mutate({ method: "PATCH", path: `/values/${v.id}`, body: { version: v.version, description: e.target.value } })} />
            <span className="hint" style={{ width: 90 }}>목표 {v.goalCount} · 역할 {v.roleCount}</span>
            <button className="btn btn-ghost" aria-label="위로" onClick={() => move(v, -1)} disabled={i === 0}>↑</button>
            <button className="btn btn-ghost" aria-label="아래로" onClick={() => move(v, 1)} disabled={i === values.length - 1}>↓</button>
            <button className="btn btn-ghost btn-danger" aria-label="지우기" onClick={() => confirm(`"${v.name}"${josa(v.name, "을")} 지울까요? 목표·역할과의 연결도 풀려요.`) && call.mutate({ method: "DELETE", path: `/values/${v.id}` })}>✕</button>
          </li>
        ))}
      </ol>
      <form className="bd-form" style={{ padding: 12 }} onSubmit={(e) => { e.preventDefault(); if (name.trim()) call.mutate({ method: "POST", path: "/values", body: { name: name.trim() } }, { onSuccess: () => setName("") }); }}>
        <input className="field" placeholder="새 가치" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn">추가</button>
        {call.isError ? <span className="error-text">저장하지 못했어요. 같은 이름이 있는지 확인해 주세요.</span> : null}
      </form>
    </section>
  );
}

function RolesTab({ ws }: { ws: string }) {
  const roles = useRoles(ws, true).data ?? [];
  const values = useValues(ws).data ?? [];
  const goals = useGoals(ws).data ?? [];
  const projects = useProjects(ws).data ?? [];
  const active = roles.filter((r) => !r.archived);
  const archived = roles.filter((r) => r.archived);
  const [selId, setSelId] = useState<string | null>(null);
  const sel = roles.find((r) => r.id === selId) ?? active[0];
  const call = useWsCall(ws);
  const [adding, setAdding] = useState(false);
  return (
    <div className="ms-grid ms-main">
      <section className="card">
        <h2 className="card-head"><span>역할 목록 <span className="hint">· 5~7개를 권해요</span></span></h2>
        <nav className="group-list">
          {active.map((r) => (
            <button key={r.id} className="group-item" aria-current={sel?.id === r.id || undefined} onClick={() => setSelId(r.id)}>
              <span className="role-dot" style={{ background: roleColor(r) }} /><span className="gi-name">{r.name}</span><span className="gi-count">목표 {goals.filter((g) => g.roleIds.includes(r.id) && g.status === "active").length}</span>
            </button>
          ))}
          {archived.length ? (
            <div className="ro-archived">
              <div className="hint" style={{ padding: "8px 12px 4px" }}>보관한 역할 {archived.length}</div>
              {archived.map((r) => (
                <div key={r.id} className="ro-archived-row">
                  <span className="role-dot" style={{ background: roleColor(r), opacity: 0.5 }} />
                  <span className="gi-name hint">{r.name}</span>
                  <button
                    type="button"
                    className="btn-link"
                    onClick={() => call.mutate({ method: "PATCH", path: `/roles/${r.id}`, body: { version: r.version, archived: false } })}
                  >
                    복구
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </nav>
        <div style={{ display: "flex", justifyContent: "flex-end", padding: 10 }}><button className="btn btn-square" aria-label="역할 추가" onClick={() => setAdding(true)}>+</button></div>
      </section>
      <div className="rec-right">
        {adding ? <NewRole ws={ws} onDone={(id) => { setAdding(false); if (id) setSelId(id); }} /> : sel ? (
          <RoleEditor
            key={sel.id + (sel.version ?? 0)}
            ws={ws}
            role={sel}
            values={values}
            roleGoals={goals.filter((g) => g.roleIds.includes(sel.id) && g.status === "active")}
            roleProjects={projects.filter((p) => p.roleId === sel.id)}
          />
        ) : null}
        <section className="card ro-note">
          <span className="hint">역할을 지우지 않고 보관하면 지난 기록과 시간은 그대로 남고, 새 계획·목표에서만 빠져요. 필요할 때 언제든 복구할 수 있어요.</span>
          {call.isError ? <span className="error-text"> 저장하지 못했어요.</span> : null}
        </section>
      </div>
    </div>
  );
}

function NewRole({ ws, onDone }: { ws: string; onDone: (id?: string) => void }) {
  const call = useWsCall(ws);
  const [name, setName] = useState("");
  const [color, setColor] = useState(ROLE_TONES[0]!.id);
  return (
    <form className="card rec-detail" onSubmit={async (e) => { e.preventDefault(); const r = (await call.mutateAsync({ method: "POST", path: "/roles", body: { name: name.trim(), color } })) as LifeRole; onDone(r.id); }}>
      <h2 className="rec-title">새 역할</h2>
      <input className="field" autoFocus required placeholder="이름 (예: 아버지)" value={name} onChange={(e) => setName(e.target.value)} />
      <ColorPick value={color} onChange={setColor} />
      <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
        {call.isError ? <span className="error-text">저장하지 못했어요.</span> : null}
        <button type="button" className="btn btn-ghost" onClick={() => onDone()}>취소</button>
        <button className="btn btn-primary" disabled={!name.trim()}>만들기</button>
      </div>
    </form>
  );
}

export function ColorPick({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center" }} role="radiogroup" aria-label="톤">
      {ROLE_TONES.map((t) => (
        <button key={t.id} type="button" role="radio" aria-checked={roleColor({ color: value }) === t.token} aria-label={t.label} title={t.label} className="swatch" style={{ background: t.token }} onClick={() => onChange(t.id)} />
      ))}
    </div>
  );
}

function RoleEditor({ ws, role, values, roleGoals, roleProjects }: {
  ws: string;
  role: LifeRole;
  values: CoreValue[];
  roleGoals: { id: string; title: string }[];
  roleProjects: { id: string; key: string; name: string }[];
}) {
  const call = useWsCall(ws);
  const [name, setName] = useState(role.name);
  const [color, setColor] = useState(role.color);
  const [statement, setStatement] = useState(role.statement ?? "");
  const [valueIds, setValueIds] = useState<string[]>(role.valueIds ?? []);
  const save = (extra: Record<string, unknown> = {}) =>
    call.mutate({ method: "PATCH", path: `/roles/${role.id}`, body: { version: role.version, name: name.trim(), color, statement, valueIds, ...extra } });
  return (
    <section className="card ro-card">
      <div className="ro-head">
        <span className="role-dot" style={{ background: roleColor({ color }), width: 12, height: 12 }} />
        <h2>{role.name}</h2>
        {role.archived ? (
          <button className="btn" onClick={() => save({ archived: false })}>복구</button>
        ) : (
          <button className="btn" onClick={() => confirm(`"${role.name}" 역할을 보관할까요?`) && save({ archived: true })}>보관</button>
        )}
        <button className="btn btn-primary" onClick={() => save()} disabled={!name.trim()}>저장</button>
      </div>
      <dl className="ro-rows">
        <dt>이름</dt><dd><input className="field ro-name" value={name} onChange={(e) => setName(e.target.value)} /></dd>
        <dt>톤</dt><dd><ColorPick value={color} onChange={setColor} /><span className="hint">역할 점과 표시 톤에 쓰여요</span></dd>
        <dt>역할 한 줄</dt><dd><input className="field" style={{ flex: 1 }} value={statement} onChange={(e) => setStatement(e.target.value)} placeholder="이 역할로 무엇을 지키고 싶나요?" /></dd>
        <dt>연결 가치</dt>
        <dd>
          {values.map((v, i) => (
            <button key={v.id} type="button" className="toggle-pill" aria-pressed={valueIds.includes(v.id)} onClick={() => setValueIds(valueIds.includes(v.id) ? valueIds.filter((x) => x !== v.id) : [...valueIds, v.id])}>{i + 1} · {v.name}</button>
          ))}
        </dd>
        <dt>이 역할의 일</dt>
        <dd className="ro-linked">
          <div className="chips">
            <span className="pill">목표 {roleGoals.length}</span>
            <span className="pill">프로젝트 {roleProjects.length}</span>
          </div>
          {roleGoals.length ? (
            <div className="chips">
              {roleGoals.map((g) => (
                <Link key={g.id} className="pill" to="/w/$ws/goals" params={{ ws }} search={{ id: g.id }}>◎ {g.title}</Link>
              ))}
            </div>
          ) : null}
          {roleProjects.length ? (
            <div className="chips">
              {roleProjects.map((p) => (
                <Link key={p.id} className="pill" to="/w/$ws/projects/$id" params={{ ws, id: p.id }}>{p.key} · {p.name}</Link>
              ))}
            </div>
          ) : null}
        </dd>
      </dl>
      {call.isError ? <span className="error-text" role="alert">저장하지 못했어요. 새로 불러왔으니 한 번 더 해 주세요.</span> : null}
    </section>
  );
}

function NotesTab({ ws }: { ws: string }) {
  const notes = useDirectionNotes(ws).data ?? [];
  const call = useWsCall(ws);
  const [filter, setFilter] = useState<"all" | DirectionStatus>("all");
  const [selId, setSelId] = useState<string | "new" | null>(null);
  const filtered = filter === "all" ? notes : notes.filter((n) => (n.status ?? "exploring") === filter);
  const sel: DirectionNote | null = selId === "new" ? null : (filtered.find((n) => n.id === selId) ?? filtered[0] ?? null);

  return (
    <div className="ms-grid ms-main">
      <section className="card">
        <div className="card-head">
          <span>방향 기록</span>
          <button type="button" className="btn btn-square" aria-label="방향 기록 추가" onClick={() => setSelId("new")}>+</button>
        </div>
        <div className="seg" style={{ margin: "10px 12px 6px", flexWrap: "wrap" }}>
          <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>전체 {notes.length}</button>
          {DIR_STATUS.map(([k, l]) => (
            <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>
              {l} {notes.filter((n) => (n.status ?? "exploring") === k).length}
            </button>
          ))}
        </div>
        <ul className="rec-list">
          {filtered.map((n) => {
            const st = (n.status ?? "exploring") as DirectionStatus;
            const label = n.title?.trim() || n.body.split("\n")[0];
            return (
              <li key={n.id}>
                <button className="ms-hist" aria-current={sel?.id === n.id && selId !== "new"} onClick={() => setSelId(n.id)}>
                  <span className="ms-hist-text">
                    <b>{label}</b>
                    <span className="tnum">{n.writtenOn.replaceAll("-", ". ")}</span>
                  </span>
                  <span className="ms-kind">{DIR_LABEL[st]}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {filtered.length === 0 ? <div className="empty">아직 남긴 방향 기록이 없어요.</div> : null}
      </section>
      <div className="rec-right">
        <DirectionEditor
          key={selId === "new" ? "new" : (sel?.id ?? "empty")}
          ws={ws}
          note={selId === "new" ? null : sel}
          onSaved={(id) => { if (id) setSelId(id); }}
          onDeleted={() => setSelId(null)}
        />
        <section className="card ro-note">
          <span className="hint">방향은 실행 결정이 아니며, ‘확인됨’으로 바꿔도 목표나 업무가 자동으로 생기지 않아요.</span>
          {call.isError ? <span className="error-text"> 처리하지 못했어요.</span> : null}
        </section>
      </div>
    </div>
  );
}

function DirectionEditor({ ws, note, onSaved, onDeleted }: {
  ws: string;
  note: DirectionNote | null;
  onSaved: (id?: string) => void;
  onDeleted: () => void;
}) {
  const call = useWsCall(ws);
  const [title, setTitle] = useState(note?.title ?? "");
  const [body, setBody] = useState(note?.body ?? "");
  const [status, setStatus] = useState<DirectionStatus>(note?.status ?? "exploring");
  const [writtenOn, setWrittenOn] = useState(note?.writtenOn ?? todayKst());

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    if (note) {
      await call.mutateAsync({ method: "PATCH", path: `/direction-notes/${note.id}`, body: { version: note.version, title: title.trim(), body: body.trim(), status, writtenOn } });
      onSaved(note.id);
    } else {
      const created = (await call.mutateAsync({ method: "POST", path: "/direction-notes", body: { title: title.trim(), body: body.trim(), status, writtenOn } })) as DirectionNote;
      onSaved(created.id);
    }
  };

  return (
    <form className="card rec-detail" onSubmit={(e) => void submit(e)}>
      <div className="rec-detail-meta">
        <b className="rec-title" style={{ marginRight: "auto" }}>{note ? "방향 기록 편집" : "새 방향 기록"}</b>
        <div className="seg" role="radiogroup" aria-label="방향 상태">
          {DIR_STATUS.map(([k, l]) => (
            <button key={k} type="button" aria-pressed={status === k} onClick={() => setStatus(k)}>{l}</button>
          ))}
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input className="field" style={{ flex: 1, minWidth: 160 }} placeholder="제목 (예: 올해 제품 집중 방향)" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="제목" maxLength={200} />
        <input className="field" type="date" value={writtenOn} onChange={(e) => setWrittenOn(e.target.value)} aria-label="작성 날짜" />
      </div>
      <textarea className="field" rows={6} required value={body} onChange={(e) => setBody(e.target.value)} placeholder="삶·사업·제품에서 탐색 중인 방향, 바꾼 기준, 보류한 이유" aria-label="내용" />
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        {note ? (
          <button
            type="button"
            className="btn btn-ghost btn-danger"
            onClick={() => {
              if (confirm("이 방향 기록을 지울까요?")) {
                call.mutate({ method: "DELETE", path: `/direction-notes/${note.id}` }, { onSuccess: onDeleted });
              }
            }}
          >
            삭제
          </button>
        ) : null}
        <span style={{ flex: 1 }} />
        <button className="btn btn-primary" disabled={!body.trim() || call.isPending}>{note ? "저장" : "남기기"}</button>
      </div>
    </form>
  );
}

function readDraft(key: string): { base: string | null; text: string } | null {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null") as { base?: unknown; text?: unknown } | null;
    return v && typeof v.text === "string" ? { base: typeof v.base === "string" ? v.base : null, text: v.text } : null;
  } catch { return null; }
}
