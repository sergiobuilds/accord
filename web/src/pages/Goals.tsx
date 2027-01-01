import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { addDays, dayParts, md, todayKst } from "../lib/dates";
import { useGoals, useMissions, useProjects, useRoles, useValues, useWsCall } from "../lib/queries";
import { roleColor, roleMap } from "../lib/roles";
import type { Goal, GoalStatus, GoalStep } from "../lib/types";
import { useFlipMenu } from "../lib/useFlip";
import { api, ApiError } from "../lib/api";
import { clearNotice, errText, say } from "../lib/q-projects";
import { Notice } from "./work/project/ui";

const STATUS: [GoalStatus, string][] = [["active", "진행"], ["achieved", "달성"], ["hold", "보류"], ["dropped", "포기"]];
const daysLeft = (d: string) => Math.round((Date.parse(d) - Date.parse(todayKst())) / 86_400_000);
const num = (v: number | null) => (v == null ? "" : Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100));

/** 목표설정 장: 왼쪽 목표 리스트, 오른쪽 고른 목표의 SMART 내용과 중간단계. */
export function GoalsPage() {
  const { ws } = useParams({ from: "/w/$ws/goals" });
  const search = useSearch({ from: "/w/$ws/goals" });
  const navigate = useNavigate();
  const status = (search.status ?? "active") as GoalStatus;
  const goalsQ = useGoals(ws);
  const goals = goalsQ.data ?? [];
  const roles = roleMap(useRoles(ws, true).data);
  const list = goals.filter((g) => g.status === status);
  const sel = goals.find((g) => g.id === search.id) ?? list[0];
  const call = useWsCall(ws);
  const set = (s: { status?: string; id?: string }) => void navigate({ to: "/w/$ws/goals", params: { ws }, search: { ...search, ...s } });
  const [fresh, setFresh] = useState<string | null>(null);
  // 「+」는 이름 칸부터 연다. 이름 없이 「새 목표」가 쌓이지 않게, 이름을 쓰고 Enter를 눌러야 만든다.
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const add = async () => {
    const title = name.trim(); if (!title) return;
    const g = (await call.mutateAsync({ method: "POST", path: "/goals", body: { title } })) as Goal;
    setName(""); setNaming(false);
    setFresh(g.id);
    set({ status: "active", id: g.id });
  };
  return (
    <>
      <header className="page-head">
        <h1 className="page-title">목표설정</h1>
        <span className="page-sub">구체적 · 측정 가능한 · 행동 지향적 · 현실적 · 시의 적절한</span>
        <span className="page-date">{dayParts(todayKst()).long}</span>
      </header>
      <div className="ms-grid">
        <section className="card" id="goal-list">
          <h2 className="card-head">목표 리스트</h2>
          <div className="seg" style={{ margin: "10px 12px 6px" }}>
            {STATUS.map(([k, l]) => <button key={k} aria-pressed={status === k} onClick={() => set({ status: k, id: undefined })}>{`${l} ${goals.filter((g) => g.status === k).length}`}</button>)}
          </div>
          <ul className="rec-list">
            {list.map((g) => {
              const r = g.roleIds[0] ? roles.get(g.roleIds[0]) : undefined;
              return (
                <li key={g.id}>
                  <button className="goal-row" aria-current={sel?.id === g.id} onClick={() => {
                    set({ id: g.id });
                    // 휴대폰 폭에서는 내용이 목록 아래에 있어 눌러도 바뀐 줄 모른다. 내용으로 내려간다.
                    if (window.matchMedia?.("(max-width: 760px)").matches) setTimeout(() => document.getElementById("goal-detail")?.scrollIntoView({ block: "start", behavior: "smooth" }), 50);
                  }}>
                    <span className="role-dot" style={{ background: roleColor(r) }} />
                    <span className="rec-row-text"><b>{g.title}</b><span className="hint">{g.dueOn ? `${g.dueOn.slice(0, 4)}년 ${md(g.dueOn)}` : "기한 없음"}</span></span>
                    <b className="tnum">{g.progress == null ? "–" : `${Math.round(g.progress * 100)}%`}</b>
                  </button>
                </li>
              );
            })}
          </ul>
          {goalsQ.isError ? <div className="empty" role="alert">목표를 불러오지 못했어요.</div> : goalsQ.isPending ? null : list.length === 0 ? <div className="empty">이 상태의 목표가 없어요.</div> : null}
          {naming ? (
            <form style={{ display: "flex", gap: 6, padding: 10 }} onSubmit={(e) => { e.preventDefault(); void add(); }}>
              <input className="field" style={{ flex: 1 }} autoFocus ref={(el) => el?.scrollIntoView({ block: "nearest" })} aria-label="새 목표 이름" placeholder="목표 이름 · Enter" value={name} onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Escape") { setName(""); setNaming(false); } }} onBlur={() => { if (!name.trim()) setNaming(false); }} />
              <button className="btn btn-primary" disabled={!name.trim() || call.isPending}>만들기</button>
            </form>
          ) : <div style={{ display: "flex", justifyContent: "flex-end", padding: 10 }}><button className="btn btn-square" aria-label="목표 추가" onClick={() => setNaming(true)}>+</button></div>}
        </section>
        {naming ? <section className="card"><div className="empty">왼쪽 칸에 새 목표 이름을 적고 Enter를 누르면, 여기서 나머지를 이어서 적어요.</div></section>
          : sel ? <GoalDetail key={sel.id} ws={ws} g={sel} fresh={fresh === sel.id} /> : (
            <section className="card empty-cta-card">
              <h2 className="rec-title">아직 선택한 목표가 없어요</h2>
              <p className="hint" style={{ margin: 0, maxWidth: 420 }}>
                구체적이고 측정 가능한 목표를 정하고 중간단계를 우선업무·일정·프로젝트로 이어 보세요.
              </p>
              <button type="button" className="btn btn-primary" onClick={() => setNaming(true)}>+ 새 목표 만들기</button>
            </section>
          )}
      </div>
      <Notice />
    </>
  );
}

function Field({ label, value, onSave, type = "text", wide, suffix, placeholder }: { label: string; value: string; onSave: (v: string) => void; type?: string; wide?: boolean; suffix?: React.ReactNode; placeholder?: string }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <div className="goal-field">
      <span className="goal-k">{label}</span>
      <span className="goal-val">
        <input className="field" type={type} step={type === "number" ? "any" : undefined} inputMode={type === "number" ? "decimal" : undefined} value={v} style={wide ? { flex: 1 } : undefined} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onSave(v)} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} aria-label={label} placeholder={placeholder} />
        {suffix}
      </span>
    </div>
  );
}

function GoalDetail({ ws, g, fresh = false }: { ws: string; g: Goal; fresh?: boolean }) {
  // 방금 만든 목표는 이름부터 쓰게 한다(「새 목표」가 그대로 남지 않게).
  const titleRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (fresh) { titleRef.current?.focus(); titleRef.current?.select(); } }, [fresh]);
  const call = useWsCall(ws);
  const roles = useRoles(ws).data ?? [];
  const rm = roleMap(useRoles(ws, true).data);
  const values = useValues(ws).data ?? [];
  const mission = useMissions(ws, "personal").data?.[0];
  // 칸을 연달아 고치면 앞 저장이 끝나기 전에 다음 저장이 옛 버전으로 나가 충돌한다. 차례로 보내고 받은 버전을 이어 쓴다.
  const ver = useRef(g.version);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => { ver.current = Math.max(ver.current, g.version); }, [g.version]);
  const patch = (body: Record<string, unknown>) => {
    queue.current = queue.current.then(async () => {
      const res = (await call.mutateAsync({ method: "PATCH", path: `/goals/${g.id}`, body: { version: ver.current, ...body } })) as Goal;
      if (res?.version) ver.current = res.version;
    }).catch((e) => {
      // 다른 탭·기기에서 먼저 고쳤으면 지금 버전을 읽어 내가 고친 칸만 다시 보낼 수 있게 한다(작업과 같은 「내 값으로 다시 저장」).
      if (!(e instanceof ApiError) || e.status !== 409 || !/version/i.test(e.message)) return;
      say("다른 곳에서 이 목표를 먼저 고쳤어요. 새로 불러왔어요.", {
        label: "내 값으로 다시 저장",
        run: () => {
          clearNotice();
          api<Goal[]>(`/w/${ws}/goals`)
            .then((list) => { const cur = list.find((x) => x.id === g.id); if (cur) { ver.current = cur.version; patch(body); } })
            .catch((err) => say(errText(err)));
        },
      });
    });
  };
  // 숫자가 아니면 null(지움)이 아니라 저장하지 않는다. 숫자 칸이라 보통 여기까지 오지 않는다.
  const toNum = (s: string) => { if (s.trim() === "") return null; const n = Number(s.replace(/,/g, "")); return Number.isFinite(n) ? n : undefined; };
  const [picking, setPicking] = useState<"values" | "roles" | null>(null);
  const [evOpen, setEvOpen] = useState(false);
  const pct = g.progress == null ? null : Math.round(g.progress * 100);
  const primary = g.roleIds[0] ? rm.get(g.roleIds[0]) : undefined;
  return (
    <div className="rec-right" id="goal-detail">
      {/* 휴대폰 폭: 목록을 누르면 내용으로 내려온다. 다시 올라갈 길. */}
      <button type="button" className="btn-link m-only" onClick={() => document.getElementById("goal-list")?.scrollIntoView({ block: "start", behavior: "smooth" })}>‹ 목표 목록</button>
      <div className="goal-head">
        {primary ? <span className="hint"><span className="role-dot" style={{ background: roleColor(primary) }} /> {primary.name}</span> : null}
        <input ref={titleRef} className="goal-title" defaultValue={g.title} aria-label="목표 이름" placeholder="짧은 이름 · 목록에 보여요"
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} onBlur={(e) => e.target.value.trim() && e.target.value !== g.title && patch({ title: e.target.value.trim() })} />
        <select className="goal-status" value={g.status} onChange={(e) => patch({ status: e.target.value })} aria-label="상태">
          {STATUS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <span className="hint" style={{ marginLeft: "auto" }}>{g.updatedAt ? `마지막 수정 ${md(new Date(Date.parse(g.updatedAt) + 9 * 3_600_000).toISOString().slice(0, 10))}` : ""}</span>
        <button className="btn btn-ghost btn-danger" onClick={() => confirm(`"${g.title}" 목표를 지울까요? 중간단계도 함께 지워져요. 주요업무로 옮긴 일은 남고 이 목표와의 연결만 풀려요.`) && call.mutate({ method: "DELETE", path: `/goals/${g.id}` })}>삭제</button>
      </div>
      <div className="goal-top">
        <section className="card goal-card">
          <h3 className="card-title">목표 <span className="hint">· 무엇을, 언제까지?</span></h3>
          <div className="goal-form">
            <Field label="목표 문장" value={g.statement} wide placeholder="언제까지 무엇을 얼마나 — 예: 12월 말까지 품질 점검 3건 끝내기" onSave={(v) => patch({ statement: v })} />
            <Field label="기한" type="date" value={g.dueOn ?? ""} onSave={(v) => patch({ dueOn: v || null })}
              suffix={g.dueOn ? <span className="hint">({daysLeft(g.dueOn) >= 0 ? `${daysLeft(g.dueOn)}일 남음` : `${-daysLeft(g.dueOn)}일 지남`})</span> : null} />
            <Field label="측정 기준" value={g.measure} wide placeholder="무엇으로 셀지 — 예: 끝낸 품질 점검 건수" onSave={(v) => patch({ measure: v })} />
            <Field label="목표값" type="number" value={num(g.targetValue)} onSave={(v) => patch({ targetValue: toNum(v) })} suffix={<input className="field" style={{ width: 70 }} defaultValue={g.unit} placeholder="단위" aria-label="단위" onBlur={(e) => e.target.value !== g.unit && patch({ unit: e.target.value })} />} />
            <Field label="현재값" type="number" value={num(g.currentValue)} onSave={(v) => patch({ currentValue: toNum(v) })}
              suffix={pct != null ? <><span className="goal-bar"><i style={{ width: `${Math.min(100, pct)}%` }} /></span><b className="tnum">{num(g.currentValue)}{g.unit} · {pct}%</b></> : null} />
          </div>
        </section>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <section className="card goal-card">
            <h3 className="card-title">가치와 원칙 <span className="hint">· 왜?</span></h3>
            <div className="chips">
              {g.valueIds.length === 0 ? <span className="pill pill-danger">미연결</span> : null}
              {g.valueIds.map((id) => { const v = values.find((x) => x.id === id); return v ? <span key={id} className="pill">◎ {v.name}</span> : null; })}
              <button className="toggle-pill" onClick={() => setPicking(picking === "values" ? null : "values")}>+ 고르기</button>
            </div>
            {picking === "values" && <Picker items={values.map((v) => ({ id: v.id, label: v.name }))} selected={g.valueIds} onChange={(ids) => patch({ valueIds: ids })} />}
            {mission ? <p className="hint" style={{ margin: 0 }}>{`원칙 · "${mission.body.split("\n")[0]}"`}</p> : null}
          </section>
          <section className="card goal-card">
            <h3 className="card-title">연결 역할</h3>
            <div className="chips">
              {g.roleIds.map((id) => { const r = rm.get(id); return r ? <span key={id} className="pill"><span className="role-dot" style={{ background: roleColor(r), marginRight: 5 }} />{r.name}</span> : null; })}
              <button className="toggle-pill" aria-label="역할 고르기" onClick={() => setPicking(picking === "roles" ? null : "roles")}>+</button>
            </div>
            {picking === "roles" && <Picker items={roles.map((r) => ({ id: r.id, label: r.name }))} selected={g.roleIds} onChange={(ids) => patch({ roleIds: ids })} />}
          </section>
        </div>
      </div>
      <Steps ws={ws} g={g} />
      <div className="goal-evidence-wrap">
        <div className="goal-evidence">
          <b>진행 근거</b>
          <span>끝낸 업무 <b>{g.evidence?.doneTasks ?? 0}</b></span>
          <span>중간단계 <b>{g.steps.filter((s) => s.doneAt || s.link?.done).length}/{g.steps.length}</b></span>
          {(g.evidence?.projectTotal ?? 0) > 0 ? <span>프로젝트 진행 <b>{g.evidence?.projectDone ?? 0}/{g.evidence?.projectTotal ?? 0}</b></span> : null}
          {(g.evidence?.focusMinutes ?? 0) > 0 ? <span>실제 집중 <b>{g.evidence?.focusMinutes}분</b></span> : null}
          <button type="button" className="btn-link" style={{ marginLeft: "auto" }} onClick={() => setEvOpen((v) => !v)}>
            {evOpen ? "접기" : "자세히 ›"}
          </button>
        </div>
        {evOpen ? (
          <div className="goal-ev-detail">
            {g.evidence?.doneTaskTitles?.length ? (
              <ul className="cp-last-list">
                {g.evidence.doneTaskTitles.map((t, i) => <li key={`${t}-${i}`} className="hint">✓ {t}</li>)}
              </ul>
            ) : <span className="hint">아직 연결되어 완료된 업무 기록이 없어요.</span>}
          </div>
        ) : null}
      </div>
      {call.isError && !(call.error instanceof ApiError && call.error.status === 409) ? <span className="error-text" role="alert">저장하지 못했어요. 새로 불러왔으니 한 번 더 해 주세요.</span> : null}
    </div>
  );
}

function Picker({ items, selected, onChange }: { items: { id: string; label: string }[]; selected: string[]; onChange: (ids: string[]) => void }) {
  return (
    <div className="chips">
      {items.map((i) => (
        <button key={i.id} className="toggle-pill" aria-pressed={selected.includes(i.id)} onClick={() => onChange(selected.includes(i.id) ? selected.filter((x) => x !== i.id) : [...selected, i.id])}>{selected.includes(i.id) ? "✓ " : ""}{i.label}</button>
      ))}
    </div>
  );
}

function Steps({ ws, g }: { ws: string; g: Goal }) {
  const call = useWsCall(ws);
  const [title, setTitle] = useState("");
  const [adding, setAdding] = useState(false);
  return (
    <section className="card card-open goal-steps">
      <div className="card-head"><span>중간단계 <span className="hint">· 어떻게?</span></span><span className="hint">반영해도 원래 단계와 연결된 채로 남아요</span></div>
      <div className="step-row step-headrow hint"><span /><span>내용</span><span>기한</span><span>반영 위치</span><span /></div>
      {g.steps.map((s) => <StepRow key={s.id} ws={ws} s={s} />)}
      {adding ? (
        <form className="bd-form" style={{ padding: "8px 12px" }} onSubmit={(e) => { e.preventDefault(); if (title.trim()) call.mutate({ method: "POST", path: `/goals/${g.id}/steps`, body: { title: title.trim() } }, { onSuccess: () => setTitle("") }); }}>
          <input className="field" style={{ flex: 1 }} autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="중간단계" onKeyDown={(e) => e.key === "Escape" && setAdding(false)} />
          <button className="btn btn-primary" disabled={!title.trim()}>추가</button>
          <button type="button" className="btn btn-ghost" onClick={() => setAdding(false)}>닫기</button>
        </form>
      ) : <button className="goal-add-step" onClick={() => setAdding(true)}>+ 중간단계 추가</button>}
    </section>
  );
}

function StepRow({ ws, s }: { ws: string; s: GoalStep }) {
  const call = useWsCall(ws);
  const projects = useProjects(ws).data ?? [];
  const [menu, setMenu] = useState<null | "menu" | "day" | "event" | "project">(null);
  const menuRef = useFlipMenu<HTMLDivElement>(menu);
  const [day, setDay] = useState(addDays(todayKst(), 1));
  const [at, setAt] = useState("09:00");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setMenu(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(null); };
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", esc); };
  }, [menu]);
  const done = !!s.doneAt || !!s.link?.done;
  const linked = !!(s.taskId || s.projectId || s.eventId);
  const reflect = (body: Record<string, unknown>) => { setMenu(null); call.mutate({ method: "POST", path: `/goal-steps/${s.id}/reflect`, body }); };
  return (
    <div className={`step-row${done ? " closed" : ""}`} ref={ref}>
      <button className="status-btn" aria-label={done ? "완료 취소" : "완료"} onClick={() => call.mutate({ method: "PATCH", path: `/goal-steps/${s.id}`, body: { version: s.version, done: !s.doneAt } })}>{done ? "✓" : s.link ? "•" : ""}</button>
      <input
        className="field step-title-input"
        defaultValue={s.title}
        aria-label="중간단계 제목"
        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
        onBlur={(e) => {
          const next = e.target.value.trim();
          if (!next) { e.target.value = s.title; return; }
          if (next !== s.title) call.mutate({ method: "PATCH", path: `/goal-steps/${s.id}`, body: { version: s.version, title: next } });
        }}
      />
      <input className={`field step-due${s.dueOn ? "" : " is-empty"}`} type="date" defaultValue={s.dueOn ?? ""} aria-label="기한" onBlur={(e) => e.target.value !== (s.dueOn ?? "") && call.mutate({ method: "PATCH", path: `/goal-steps/${s.id}`, body: { version: s.version, dueOn: e.target.value || null } })} />
      <span>{s.link?.kind ? <span className="goal-where">{s.link.label}</span> : <span className="goal-where empty">반영 안 함</span>}</span>
      <span style={{ position: "relative" }}>
        <button className="goal-step-menu" aria-label="반영하기" aria-expanded={!!menu} onClick={() => setMenu(menu ? null : "menu")}>▾</button>
        {menu && (
          <div ref={menuRef} className="menu" role="menu" style={{ right: 0, top: 28, width: 220 }}>
            {menu === "menu" ? (
              <>
                {linked ? <div className="hint" style={{ padding: "6px 10px" }}>이미 {s.link?.label ?? "반영됨"}</div> : null}
                <button role="menuitem" disabled={linked} onClick={() => reflect({ to: "major" })}>주요업무로</button>
                <button role="menuitem" disabled={linked} onClick={() => setMenu("day")}>우선업무로 · 날짜 고르기</button>
                <button role="menuitem" disabled={linked} onClick={() => setMenu("event")}>예정일정으로</button>
                <button role="menuitem" disabled={linked} onClick={() => setMenu("project")}>프로젝트로</button>
                <hr />
                <button role="menuitem" className="btn-danger" onClick={() => { setMenu(null); if (confirm("이 단계를 지울까요?")) call.mutate({ method: "DELETE", path: `/goal-steps/${s.id}` }); }}>삭제</button>
              </>
            ) : menu === "project" ? (
              projects.map((p) => <button key={p.id} role="menuitem" onClick={() => reflect({ to: "project", projectId: p.id })}>{p.key} · {p.name}</button>)
            ) : (
              <form style={{ padding: 6, display: "flex", flexDirection: "column", gap: 6 }} onSubmit={(e) => {
                e.preventDefault();
                if (menu === "day") reflect({ to: "day", plannedOn: day });
                else {
                  // 예정일정은 일정만 만든다. 한 시간짜리로 잡고, 길이는 일정에서 고쳐요.
                  const start = new Date(`${day}T${at}:00+09:00`);
                  reflect({ to: "event", startsAt: start.toISOString(), endsAt: new Date(start.getTime() + 3_600_000).toISOString() });
                }
              }}>
                <input className="field" type="date" value={day} onChange={(e) => setDay(e.target.value)} required aria-label="날짜" />
                {menu === "event" ? <input className="field" type="time" value={at} step={900} onChange={(e) => setAt(e.target.value)} required aria-label="시작 시각" /> : null}
                <button className="btn btn-primary">{menu === "day" ? "그날 우선업무로" : "그 시각 예정일정으로"}</button>
              </form>
            )}
          </div>
        )}
      </span>
    </div>
  );
}
