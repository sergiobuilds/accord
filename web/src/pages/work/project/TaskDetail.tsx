// 작업 상세(§17). 전체 화면(/tasks/$id)과 프로젝트 오른쪽 칸(?task=)이 함께 쓴다.
import { Link, useNavigate } from "@tanstack/react-router";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { todayKst } from "../../../lib/dates";
import { assigneeKey, changeText, daysBetween, extractMentions, inlineParts, mdBlocks, mentionQuery } from "../../../lib/projects";
import { errText, say, useActivityPage, useCall, useGoalsLite, useLabels, useStages, useTaskDetail, type TaskDetail as Detail } from "../../../lib/q-projects";
import { useRoles } from "../../../lib/queries";
import { roleMap } from "../../../lib/roles";
import { STATUS_LABEL, STATUS_MARK, type TaskStatus } from "../../../lib/types";
import { URGENCY, type ActivityItem, type Assignee, type AssigneeInput } from "../../../lib/work";
import { useAssigneeOptions } from "./common";
import { Avatar, Dot, Pop, Switch } from "./ui";
import { josa } from "../../../lib/josa";

const toInput = (a: Assignee): AssigneeInput => ({ kind: "user", userId: a.userId });
const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`;
function when(iso: string, today: string): string {
  const day = todayKst(new Date(iso));
  const t = new Date(Date.parse(iso) + 9 * 3_600_000).toISOString().slice(11, 16);
  return `${day === today ? "오늘" : md(day)} ${t}`;
}

export function TaskDetail({ ws, id, onClose, onOpenTask }: { ws: string; id: string; onClose?: () => void; onOpenTask?: (id: string) => void }) {
  const q = useTaskDetail(ws, id);
  const navigate = useNavigate();
  const openTask = onOpenTask ?? ((tid: string) => void navigate({ to: "/w/$ws/tasks/$id", params: { ws, id: tid } }));
  if (q.isPending) return <div className="pj-loading">불러오는 중…</div>;
  if (q.isError || !q.data) {
    return (
      <div className="td">
        <div className="td-top"><span className="td-path">작업</span><span className="right">{onClose ? <button className="icon-btn" aria-label="닫기" onClick={onClose}>✕</button> : null}</span></div>
        <div className="empty" role="alert">{errText(q.error, "작업을 불러오지")}</div>
      </div>
    );
  }
  return <Body ws={ws} t={q.data} onClose={onClose} openTask={openTask} />;
}

function Body({ ws, t, onClose, openTask }: { ws: string; t: Detail; onClose?: () => void; openTask: (id: string) => void }) {
  const call = useCall(ws);
  const navigate = useNavigate();
  const today = todayKst();
  const roles = roleMap(useRoles(ws, true).data);
  const patch = (body: Record<string, unknown>) => call.mutate({ method: "PATCH", path: `/tasks/${t.id}`, body: { version: t.version, ...body } });
  const sendToDay = () => call.mutate({ method: "POST", path: `/tasks/${t.id}/send-to-day`, body: {} }, { onSuccess: () => say("오늘 우선업무에 넣었어요. 순위는 DAY에서 직접 매겨 주세요.") });
  const copy = async () => {
    const url = `${location.origin}/w/${ws}/tasks/${t.id}`;
    try { await navigator.clipboard.writeText(url); say("링크를 복사했어요."); } catch { say(`복사하지 못했어요. 주소: ${url}`); }
  };
  const remove = () => {
    if (!confirm(`"${t.title}"${josa(t.title, "을")} 지울까요? 하위 작업·댓글·관계도 함께 지워지고 되돌릴 수 없어요.`)) return;
    call.mutate({ method: "DELETE", path: `/tasks/${t.id}` }, {
      onSuccess: () => { say("작업을 지웠어요."); if (onClose) onClose(); else if (t.project) void navigate({ to: "/w/$ws/projects/$id", params: { ws, id: t.project.id }, search: {} }); else void navigate({ to: "/w/$ws/projects", params: { ws }, search: {} }); },
    });
  };
  const blockedOpen = t.relations.blockedBy.filter((r) => r.task.status !== "done" && r.task.status !== "cancelled").length;
  const canSend = !!t.project || t.major;
  return (
    <div className="td">
      <div className="td-top">
        <span className="td-path">
          <Link to="/w/$ws/projects" params={{ ws }} search={{}}>프로젝트</Link>
          {t.path.map((p, i) => (
            <Fragment key={p.id}> › {i === t.path.length - 1 && t.project ? <Link to="/w/$ws/projects/$id" params={{ ws, id: p.id }} search={{}}>{p.name}</Link> : <Link to="/w/$ws/projects" params={{ ws }} search={{ id: p.id }}>{p.name}</Link>}</Fragment>
          ))}
          {t.parent ? <> › <button className="btn-link" style={{ border: 0, background: "none", padding: 0, color: "inherit", font: "inherit" }} onClick={() => openTask(t.parent!.id)}>{t.parent.key ?? t.parent.title}</button></> : null}
          {" › "}<b>{t.key ?? "작업"}</b>
        </span>
        <span className="right">
          <button className="btn" onClick={() => void copy()}>링크 복사</button>
          {t.onDay ? (
            <Link className="pj-pill" to="/w/$ws/day/$date" params={{ ws, date: t.onDay.plannedOn }}>{t.onDay.plannedOn === today ? "오늘 우선업무에 있음" : `${md(t.onDay.plannedOn)} 우선업무에 있음`}</Link>
          ) : (
            <button className="btn" disabled={!canSend || call.isPending} title={!canSend ? "프로젝트나 주요업무에 속한 작업만 보낼 수 있어요." : "오늘 DAY 우선업무에 연결된 채로 넣어요. 순위는 DAY에서 매겨 주세요."} onClick={sendToDay}>우선업무로 보내기</button>
          )}
          <Pop ariaLabel="더 보기" className="icon-btn" label="⋯" right>
            {(close) => (
              <>
                {onClose ? <button role="menuitem" onClick={() => { close(); void navigate({ to: "/w/$ws/tasks/$id", params: { ws, id: t.id } }); }}>전체 화면으로 열기</button> : null}
                <button role="menuitem" onClick={() => { close(); patch({ archived: !t.archivedAt }); }}>{t.archivedAt ? "보관 풀기" : "보관하기"}</button>
                <button role="menuitem" onClick={() => { close(); patch({ status: t.status === "cancelled" ? "open" : "cancelled" }); }}>{t.status === "cancelled" ? "취소 되돌리기" : "✕ 취소로 표시"}</button>
                <hr />
                <button role="menuitem" className="btn-danger" onClick={() => { close(); remove(); }}>지우기</button>
              </>
            )}
          </Pop>
          {onClose ? <button className="icon-btn" aria-label="닫기" onClick={onClose}>✕</button> : null}
        </span>
      </div>
      <div className="td-grid">
        <article className="td-main" aria-label={t.title}>
          <div>
            <Title key={`${t.id}-${t.version}`} value={t.title} onSave={(v) => patch({ title: v })} />
            <div className="td-chips">
              {t.stage ? <span className="pj-pill"><span className="pj-dot" style={{ background: t.stage.countsAsDone ? "var(--ink)" : "var(--text-muted)", width: 6, height: 6 }} />{t.stage.name}</span> : <span className="pj-pill">{STATUS_LABEL[t.status as TaskStatus] ?? t.status}</span>}
              {t.urgency !== null ? <span className="pj-pill">우선순위 {URGENCY[t.urgency]}</span> : null}
              {t.labels.map((l) => <span key={l.id} className="pj-pill"># {l.name}</span>)}
              {t.subtasks.length ? <span className="pj-pill">하위 작업 {t.subtasks.filter((s) => s.status === "done").length}/{t.subtasks.filter((s) => s.status !== "cancelled").length}</span> : null}
              {blockedOpen ? <span className="pj-pill warn">막힘 {blockedOpen}</span> : null}
              {t.isMilestone ? <span className="pj-pill">◆ 마일스톤</span> : null}
              {t.archivedAt ? <span className="pj-pill warn">보관됨</span> : null}
            </div>
          </div>
          <Description key={`d-${t.version}`} value={t.description} onSave={(v) => patch({ description: v })} />
          {!t.parentId ? <Subtasks ws={ws} t={t} openTask={openTask} /> : null}
          <Relations ws={ws} t={t} openTask={openTask} />
          <Activity ws={ws} t={t} />
        </article>
        <Props ws={ws} t={t} patch={patch} roles={roles} />
      </div>
    </div>
  );
}

function Title({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const el = ref.current; if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; } }, [v]);
  return (
    <h1 style={{ margin: 0 }}>
      <textarea ref={ref} className="td-title" rows={1} value={v} maxLength={300} aria-label="제목"
        onChange={(e) => setV(e.target.value.replace(/\n/g, " "))}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); (e.target as HTMLTextAreaElement).blur(); } if (e.key === "Escape") { setV(value); } }}
        onBlur={() => { const n = v.trim(); if (!n) setV(value); else if (n !== value) onSave(n); }} />
    </h1>
  );
}

function Description({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(value);
  const blocks = useMemo(() => mdBlocks(value), [value]);
  const inl = (s: string) => inlineParts(s).map((p, i) => (p.kind === "b" ? <b key={i}>{p.text}</b> : p.kind === "code" ? <code key={i}>{p.text}</code> : <Fragment key={i}>{p.text}</Fragment>));
  return (
    <section className="td-sec" aria-label="설명">
      {edit ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <textarea className="field" autoFocus rows={Math.max(6, v.split("\n").length + 1)} value={v} onChange={(e) => setV(e.target.value)} aria-label="설명"
            onBlur={(e) => { if (e.currentTarget.parentElement?.contains(e.relatedTarget as Node | null)) return; if (v !== value) onSave(v); setEdit(false); }}
            onKeyDown={(e) => { if (e.key === "Escape") { setV(value); setEdit(false); } if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { onSave(v); setEdit(false); } }} />
          <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <span className="hint">**굵게** · - 목록 · ``` 코드 ``` · 바깥을 누르거나 ⌘Enter로 저장</span>
            <button className="btn btn-ghost" style={{ marginLeft: "auto" }} onClick={() => { setV(value); setEdit(false); }}>닫기</button>
            <button className="btn btn-primary" onClick={() => { if (v !== value) onSave(v); setEdit(false); }}>저장</button>
          </span>
        </div>
      ) : (
        <div className="td-desc" role="button" tabIndex={0} aria-label="설명 고치기" onClick={() => setEdit(true)} onKeyDown={(e) => e.key === "Enter" && setEdit(true)}>
          {blocks.length ? blocks.map((b, i) =>
            b.kind === "p" ? <p key={i}>{b.text.split("\n").map((l, j) => <Fragment key={j}>{j ? <br /> : null}{inl(l)}</Fragment>)}</p>
              : b.kind === "pre" ? <pre key={i}>{b.text}</pre>
                : b.kind === "h" ? <h4 key={i}>{inl(b.text)}</h4>
                  : b.kind === "ul" ? <ul key={i}>{b.items.map((x, j) => <li key={j}>{inl(x)}</li>)}</ul>
                    : <ol key={i}>{b.items.map((x, j) => <li key={j}>{inl(x)}</li>)}</ol>,
          ) : <p className="hint">눌러서 설명을 적어 보세요.</p>}
        </div>
      )}
    </section>
  );
}

function Subtasks({ ws, t, openTask }: { ws: string; t: Detail; openTask: (id: string) => void }) {
  const call = useCall(ws);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const list = t.subtasks.filter((s) => s.status !== "cancelled");
  const done = list.filter((s) => s.status === "done").length;
  const flip = (s: Detail["subtasks"][number]) => call.mutate({ method: "PATCH", path: `/tasks/${s.id}`, body: { version: s.version, status: s.status === "done" ? "open" : "done" } });
  return (
    <section className="td-sec" aria-label="하위 작업">
      <div className="td-sec-head">
        <h3>하위 작업</h3>
        {list.length ? <><span className="td-bar" role="img" aria-label={`${done}/${list.length}`}><i style={{ width: `${(done / list.length) * 100}%` }} /></span><span className="hint tnum">{done}/{list.length}</span></> : null}
        <span className="right"><button className="btn" onClick={() => setAdding(true)} disabled={!t.projectId} title={!t.projectId ? "하위 작업은 프로젝트 작업에만 둘 수 있어요." : undefined}>+ 하위 작업</button></span>
      </div>
      {t.subtasks.map((s) => (
        <div key={s.id} className={`td-subrow${s.status === "done" ? " done" : ""}`}>
          <button className="box" role="checkbox" aria-checked={s.status === "done"} aria-label={s.status === "done" ? `${s.title} 다시 열기` : `${s.title} 끝내기`} onClick={() => flip(s)}>{s.status === "done" ? "✓" : STATUS_MARK[s.status as TaskStatus] ?? ""}</button>
          <button className="t" onClick={() => openTask(s.id)}>{s.title}</button>
          <span className="hint tnum">{s.key}</span>
          <span className="pj-who">{s.assignees[0] ? <><Avatar a={s.assignees[0]} /><span className="hint">{s.assignees[0].name}</span></> : null}</span>
        </div>
      ))}
      {adding ? (
        <form className="pj-quick" style={{ marginTop: 6 }} onSubmit={(e) => {
          e.preventDefault();
          const text = title.trim(); if (!text) return; setTitle("");
          call.mutate({ method: "POST", path: "/tasks", body: { title: text, parentId: t.id, projectId: t.projectId } }, { onError: () => setTitle((cur) => cur || text) });
        }}>
          <input className="field" autoFocus placeholder="하위 작업 제목 · Enter" aria-label="하위 작업 제목" value={title} onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setAdding(false)} onBlur={() => !title.trim() && setAdding(false)} />
        </form>
      ) : null}
      {!t.subtasks.length && !adding ? <p className="hint" style={{ margin: 0 }}>하위 작업이 없어요.</p> : null}
    </section>
  );
}

function Relations({ ws, t, openTask }: { ws: string; t: Detail; openTask: (id: string) => void }) {
  if (!t.relations.blocking.length && !t.relations.blockedBy.length) return null;
  const col = (label: string, items: Detail["relations"]["blocking"]) => (
    <div>
      <span className="lab">{label}</span>
      {items.map((r) => (
        <span key={r.relationId} className={`it${r.task.status === "done" || r.task.status === "cancelled" ? " closed" : ""}`} title={r.note || undefined}>
          <a href={`/w/${ws}/tasks/${r.task.id}`} onClick={(e) => { e.preventDefault(); openTask(r.task.id); }}>{r.task.key ? `${r.task.key} · ` : ""}{r.task.title}</a>
        </span>
      ))}
      {!items.length ? <span className="hint">없음</span> : null}
    </div>
  );
  return (
    <section className="td-sec" aria-label="관계">
      <div className="td-sec-head"><h3>관계</h3></div>
      <div className="td-rel">
        {col("이 일이 막고 있음 (후속)", t.relations.blocking)}
        {col("이 일을 막고 있음 (선행)", t.relations.blockedBy)}
      </div>
    </section>
  );
}

function Activity({ ws, t }: { ws: string; t: Detail }) {
  const [tab, setTab] = useState<"all" | "comment" | "change">("all");
  const [before, setBefore] = useState<string | null>(null);
  const older = useActivityPage(ws, t.id, before);
  const [extra, setExtra] = useState<ActivityItem[]>([]);
  const today = todayKst();
  const { members } = useAssigneeOptions(ws);
  useEffect(() => { if (older.data) setExtra((x) => [...older.data.filter((a) => !x.some((y) => y.id === a.id)), ...x]); }, [older.data]);
  const all = [...extra.filter((a) => !t.activity.some((b) => b.id === a.id)), ...t.activity];
  const list = all.filter((a) => tab === "all" || a.kind === tab);
  const hasMore = t.activityHasMore && (!older.data || older.data.length >= 100);
  return (
    <section className="td-sec" aria-label="활동">
      <div className="td-sec-head">
        <h3>활동</h3>
        <span className="pj-tabs" role="tablist" aria-label="활동 거르기">
          {([["all", "전체"], ["comment", "댓글"], ["change", "변경"]] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}
        </span>
      </div>
      <div className="td-act">
        {hasMore ? <button className="btn btn-ghost" style={{ alignSelf: "flex-start" }} disabled={older.isFetching} onClick={() => setBefore(all[0]?.createdAt ?? null)}>이전 활동 더 보기</button> : null}
        {list.map((a) => <ActivityRow key={a.id} a={a} today={today} />)}
        {!list.length ? <p className="hint" style={{ margin: 0 }}>{tab === "comment" ? "아직 댓글이 없어요." : tab === "change" ? "변경 기록이 없어요." : "아직 활동이 없어요."}</p> : null}
        <Compose ws={ws} taskId={t.id} members={members} />
      </div>
    </section>
  );
}

function Mentioned({ body }: { body: string }) {
  const parts = body.split(/(@[\p{L}\p{N}_]+)/u);
  return <>{parts.map((p, i) => (p.startsWith("@") ? <span key={i} className="m">{p}</span> : <Fragment key={i}>{p}</Fragment>))}</>;
}

function ActivityRow({ a, today }: { a: ActivityItem; today: string }) {
  const who = <Avatar a={{ name: a.actor.name }} />;
  return (
    <div className="td-act-item">
      <div className="td-act-line">
        {who}<b>{a.actor.name}</b>
        <span>{a.kind === "comment" ? "댓글" : a.change ? changeText(a.change) : ""}</span>
        <span className="when">{when(a.createdAt, today)}{a.editedAt ? " · 고침" : ""}</span>
      </div>
      {a.kind === "comment" ? <div className="td-act-body"><Mentioned body={a.body} /></div> : null}
    </div>
  );
}

function Compose({ ws, taskId, members }: { ws: string; taskId: string; members: { userId: string; displayName: string }[] }) {
  const call = useCall(ws);
  const [v, setV] = useState("");
  const [mq, setMq] = useState<{ start: number; q: string } | null>(null);
  const [hi, setHi] = useState(0);
  const ref = useRef<HTMLTextAreaElement>(null);
  const cands = mq ? members.map((m) => m.displayName).filter((n) => n.toLowerCase().includes(mq.q.toLowerCase())).slice(0, 6) : [];
  const pick = (name: string) => {
    if (!mq || !ref.current) return;
    const caret = ref.current.selectionStart;
    const next = `${v.slice(0, mq.start)}@${name} ${v.slice(caret)}`;
    setV(next); setMq(null);
    requestAnimationFrame(() => { const p = mq.start + name.length + 2; ref.current?.setSelectionRange(p, p); ref.current?.focus(); });
  };
  const send = () => {
    const body = v.trim();
    if (!body) return;
    const m = extractMentions(body, members);
    call.mutate({ method: "POST", path: `/tasks/${taskId}/comments`, body: { body, mentionUserIds: m.userIds } }, { onSuccess: () => setV("") });
  };
  return (
    <div className="td-compose">
      {mq && cands.length ? (
        <div className="menu td-mention" role="listbox" aria-label="부를 사람">
          {cands.map((n, i) => <button key={n} role="option" aria-selected={i === hi} style={i === hi ? { background: "var(--nav-selected-bg)" } : undefined} onMouseDown={(e) => { e.preventDefault(); pick(n); }}>@{n}</button>)}
        </div>
      ) : null}
      <textarea ref={ref} className="field" rows={1} value={v} placeholder="댓글 남기기 · @로 구성원 부르기" aria-label="댓글"
        onChange={(e) => { setV(e.target.value); setMq(mentionQuery(e.target.value, e.target.selectionStart)); setHi(0); }}
        onKeyDown={(e) => {
          if (mq && cands.length) {
            if (e.key === "ArrowDown") { e.preventDefault(); setHi((hi + 1) % cands.length); return; }
            if (e.key === "ArrowUp") { e.preventDefault(); setHi((hi - 1 + cands.length) % cands.length); return; }
            if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(cands[hi]!); return; }
            if (e.key === "Escape") { e.preventDefault(); setMq(null); return; }
          }
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); }
        }} onBlur={() => setTimeout(() => setMq(null), 100)} />
      <button className="btn btn-primary" disabled={!v.trim() || call.isPending} onClick={send} title="⌘Enter">보내기</button>
    </div>
  );
}

function Props({ ws, t, patch, roles }: { ws: string; t: Detail; patch: (b: Record<string, unknown>) => void; roles: Map<string, { name: string; color: string }> }) {
  const stages = useStages(ws, t.projectId ?? "").data;
  const labels = useLabels(ws, t.projectId).data ?? [];
  const goals = useGoalsLite(ws).data ?? [];
  const roleList = useRoles(ws).data ?? [];
  const { opts } = useAssigneeOptions(ws);
  const today = todayKst();
  const cur = t.assignees.map(assigneeKey);
  const setAssignees = (keys: string[]) => patch({ assignees: keys.map((k) => opts.find((o) => o.key === k)?.input ?? toInput(t.assignees.find((a) => assigneeKey(a) === k)!)) });
  const left = t.dueOn ? daysBetween(today, t.dueOn) : null;
  const role = t.roleId ? roles.get(t.roleId) : undefined;
  const [estimate, setEstimate] = useState(t.estimateMinutes ? String(Math.round((t.estimateMinutes / 60) * 10) / 10) : "");
  useEffect(() => setEstimate(t.estimateMinutes ? String(Math.round((t.estimateMinutes / 60) * 10) / 10) : ""), [t.estimateMinutes]);
  const sent = useRef<{ startOn?: string | null; dueOn?: string | null }>({});
  const typing = useRef(0);
  useEffect(() => { sent.current = {}; }, [t.version]);
  const dateInput = (k: "startOn" | "dueOn", label: string) => (
    <input key={`${k}-${t.version}`} className="field" type="date" aria-label={label} defaultValue={t[k] ?? ""}
      // 달력에서 고르면 바로 저장한다. 키보드로 치는 중(「15」의 「1」만 쳐도 날짜가 완성돼 보임)에는 저장하지 않고, Enter나 칸을 벗어날 때 저장한다.
      onKeyDown={(e) => { typing.current = Date.now(); if (e.key === "Enter") e.currentTarget.blur(); }}
      onChange={(e) => { const v = e.target.value; if (Date.now() - typing.current > 400 && /^(19|20)\d\d-\d\d-\d\d$/.test(v)) e.target.blur(); }}
      onBlur={(e) => { const v = e.target.value || null; if (v !== t[k] && sent.current[k] !== v) { const s = k === "startOn" ? v : t.startOn, d = k === "dueOn" ? v : t.dueOn; if (s && d && s > d) { say("시작일이 마감일보다 늦어요."); e.target.value = t[k] ?? ""; return; } sent.current[k] = v; patch({ [k]: v }); } }} />
  );
  return (
    <aside className="td-aside" aria-label="속성">
      <div className="td-prop"><span>상태</span>
        {t.projectId && stages ? (
          <select aria-label="상태(단계)" value={t.stageId ?? ""} onChange={(e) => patch({ stageId: e.target.value })}>
            {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        ) : (
          <select aria-label="상태" value={t.status} onChange={(e) => patch({ status: e.target.value })}>
            {(Object.keys(STATUS_LABEL) as TaskStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        )}
      </div>
      <div className="td-prop"><span>우선순위</span>
        <select aria-label="우선순위" value={t.urgency ?? ""} onChange={(e) => patch({ urgency: e.target.value === "" ? null : Number(e.target.value) })}>
          <option value="">없음</option>
          {URGENCY.map((u, i) => <option key={u} value={i}>{u}</option>)}
        </select>
      </div>
      <div className="td-prop"><span>담당</span>
        <span className="vals">
          {t.assignees.map((a) => (
            <span key={assigneeKey(a)} className="pj-pill" style={{ paddingLeft: 3 }}><Avatar a={a} />{a.name}
              <button className="icon-btn" style={{ width: 14, height: 14 }} aria-label={`${a.name} 담당에서 빼기`} onClick={() => setAssignees(cur.filter((k) => k !== assigneeKey(a)))}>✕</button></span>
          ))}
          <Pop className="add" ariaLabel="담당 추가" label="+">
            {(close) => opts.map((o) => <button key={o.key} role="menuitemcheckbox" aria-checked={cur.includes(o.key)} onClick={() => { close(); setAssignees(cur.includes(o.key) ? cur.filter((k) => k !== o.key) : [...cur, o.key]); }}>{cur.includes(o.key) ? "✓ " : ""}{o.label}</button>)}
          </Pop>
        </span>
      </div>
      <div className="td-prop"><span>라벨</span>
        <span className="vals">
          {t.labels.map((l) => <span key={l.id} className="pj-pill"># {l.name}<button className="icon-btn" style={{ width: 14, height: 14 }} aria-label={`${l.name} 떼기`} onClick={() => patch({ labelIds: t.labels.filter((x) => x.id !== l.id).map((x) => x.id) })}>✕</button></span>)}
          <Pop className="add" ariaLabel="라벨 붙이기" label="+">
            {(close) => labels.length ? labels.map((l) => {
              const on = t.labels.some((x) => x.id === l.id);
              return <button key={l.id} role="menuitemcheckbox" aria-checked={on} onClick={() => { close(); patch({ labelIds: on ? t.labels.filter((x) => x.id !== l.id).map((x) => x.id) : [...t.labels.map((x) => x.id), l.id] }); }}><span className="pj-dot" style={{ background: "var(--text-muted)" }} />{l.name}{on ? <span aria-hidden="true" style={{ marginLeft: "auto", paddingLeft: 8 }}>✓</span> : null}</button>;
            }) : <div className="menu-label">라벨이 없어요. 프로젝트 설정에서 만들어 주세요.</div>}
          </Pop>
        </span>
      </div>
      <div className="td-prop"><span>시작일</span>{dateInput("startOn", "시작일")}</div>
      <div className="td-prop"><span>마감일</span>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>{dateInput("dueOn", "마감일")}
          {left !== null && t.status !== "done" ? <span className="hint" style={{ whiteSpace: "nowrap", color: left < 0 ? "var(--danger)" : undefined }}>{left > 0 ? `${left}일 남음` : left === 0 ? "오늘" : `${-left}일 지남`}</span> : null}
        </span>
      </div>
      <div className="td-prop"><span>마일스톤</span><Switch sm on={t.isMilestone} label="마일스톤" onChange={(v) => patch({ isMilestone: v })} /></div>
      <hr />
      <div className="td-prop"><span>목표</span>
        <select aria-label="목표" value={t.goalId ?? ""} onChange={(e) => patch({ goalId: e.target.value || null })}>
          <option value="">없음</option>
          {t.goal && !goals.some((g) => g.id === t.goal!.id) ? <option value={t.goal.id}>{t.goal.title}</option> : null}
          {goals.map((g) => <option key={g.id} value={g.id}>{g.title}{g.progress !== null ? ` ${Math.round(g.progress * 100)}%` : ""}</option>)}
        </select>
      </div>
      <div className="td-prop"><span>역할</span>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Dot color={role?.color ?? t.roleColor} />
          <select aria-label="역할" value={t.roleId ?? ""} onChange={(e) => patch({ roleId: e.target.value || null })}>
            <option value="">{t.project ? "프로젝트 역할을 따름" : "없음"}</option>
            {roleList.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </span>
      </div>
      <div className="td-prop"><span>공유</span><span className="pj-later">이 공간의 구성원이 볼 수 있어요</span></div>
      <hr />
      <div className="td-prop"><span>예상</span>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <input className="field" inputMode="decimal" aria-label="예상 시간(시간)" value={estimate} placeholder="—" style={{ width: 70 }}
            onChange={(e) => setEstimate(e.target.value.replace(/[^0-9.]/g, ""))}
            onBlur={() => { const h = estimate.trim() === "" ? null : Number(estimate); const m = h === null ? null : Math.round(h * 60); if (m !== null && (!Number.isFinite(m) || m < 1)) { say("예상 시간은 1분 이상이어야 해요."); return; } if (m !== t.estimateMinutes) patch({ estimateMinutes: m }); }}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
          <span className="hint">시간</span>
        </span>
      </div>
      <p className="hint" style={{ margin: "8px 0 0" }}>{t.createdBy ? `${t.createdBy.name}${josa(t.createdBy.name, "이")} ` : ""}{md(todayKst(new Date(t.createdAt)))} 만듦{t.completedAt ? ` · ${md(todayKst(new Date(t.completedAt)))} 끝냄` : ""}</p>
    </aside>
  );
}
