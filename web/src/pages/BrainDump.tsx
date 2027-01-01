import { Link, useParams } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "../components/Icon";
import { addDays, daysSince, kstIso, todayKst } from "../lib/dates";
import { useCapture, useConvertInbox, useGoals, useInbox, useProjects, useRecordGroups, useRecordSummary, useUpdateInbox, type ConvertTarget } from "../lib/queries";
import type { InboxItem, InboxState } from "../lib/types";
import { kstTime } from "./Records";

const GROUPS: [InboxState, string][] = [["untriaged", "정리 안 함"], ["waiting", "기다리는 일"], ["later", "나중에 다시"]];
const STALE_DAYS = 3;

function when(item: InboxItem) {
  const d = daysSince(item.createdAt);
  if (item.state !== "untriaged" && item.nextCheckOn) return { text: `${Number(item.nextCheckOn.slice(5, 7))}.${item.nextCheckOn.slice(8)}까지`, stale: false };
  if (d === 0) return { text: `오늘 ${kstTime(item.createdAt)}`, stale: false };
  if (d === 1) return { text: "어제", stale: false };
  return { text: `${d}일째`, stale: item.state === "untriaged" && d >= STALE_DAYS };
}
const firstLine = (s: string) => s.split("\n")[0] ?? s;

/** 브레인덤프(미결함): 다 꺼내 놓고 하나씩 갈 곳을 정해요. */
export function BrainDumpPage() {
  const { ws } = useParams({ from: "/w/$ws/records/inbox" });
  const inbox = useInbox(ws);
  const summary = useRecordSummary(ws);
  const items = useMemo(() => inbox.data ?? [], [inbox.data]);
  const ordered = useMemo(() => GROUPS.flatMap(([s]) => items.filter((i) => i.state === s)), [items]);
  const [selId, setSelId] = useState<string | null>(null);
  const sel = ordered.find((i) => i.id === selId) ?? ordered[0];
  const idx = sel ? ordered.indexOf(sel) : -1;
  const weekCount = items.filter((i) => daysSince(i.createdAt) < 7).length;
  const stale = items.filter((i) => when(i).stale).length;
  const next = () => setSelId(ordered[idx + 1]?.id ?? ordered[idx - 1]?.id ?? null);
  // 정리하면 항목이 목록에서 바로 빠진다. 어디로 갔는지 한 줄로 알리고, 버린 것은 되돌릴 수 있게 한다.
  const [done, setDone] = useState<{ msg: string; undo?: () => Promise<unknown> } | null>(null);
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(null), 10_000); return () => clearTimeout(t); }, [done]);

  return (
    <>
      <header className="page-head">
        <h1 className="page-title">기록</h1>
        <span className="page-sub">미결함 · 머릿속에 있는 것을 다 꺼내 놓고 하나씩 갈 곳을 정해요</span>
        <div className="seg" style={{ marginLeft: "auto" }} role="group" aria-label="보기">
          <Link to="/w/$ws/records" params={{ ws }} search={{}}><button tabIndex={-1}>전체</button></Link>
          <button aria-pressed="true">{`미결함 ${items.length}`}</button>
          <Link to="/w/$ws/records" params={{ ws }} search={{ group: "voice" }}><button tabIndex={-1}>{`말한 원문${summary.data?.voice ? ` ${summary.data.voice}` : ""}`}</button></Link>
        </div>
      </header>
      <div style={{ padding: "0 var(--page-pad-x)" }}>
        <CaptureBar ws={ws} />
        <p className="hint" style={{ margin: "6px 2px 14px" }}>들어오는 길: 이 칸 · 모든 화면의 + 적기(⌘J)</p>
      </div>
      <div className="bd-grid">
        <section className="card" aria-label="미결함 목록">
          <div className="card-head">
            <span>미결함 <span className="hint">이번 주 적음 {weekCount} · 남은 것 {items.length}</span></span>
            {stale ? <span className="pill pill-danger">{STALE_DAYS}일 넘은 것 {stale}</span> : null}
          </div>
          {GROUPS.map(([state, label]) => {
            const g = items.filter((i) => i.state === state);
            if (!g.length) return null;
            return (
              <div key={state}>
                <div className="bd-group">{label} <span>{g.length}</span></div>
                <ul className="rec-list">
                  {g.map((i) => {
                    const w = when(i);
                    return (
                      <li key={i.id}>
                        <button className="bd-row" aria-current={sel?.id === i.id} onClick={() => setSelId(i.id)}>
                          <span className="bd-row-title">{firstLine(i.body)}</span>
                          <span className={`hint tnum${w.stale ? " danger" : ""}`}>{w.text}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {inbox.isSuccess && items.length === 0 ? <div className="empty">미결함을 모두 정리했어요.</div> : null}
        </section>

        <div className="rec-right">
          {done ? (
            <div className="bd-done" role="status">
              <span>{done.msg}</span>
              {done.undo ? <button className="btn btn-ghost" onClick={() => { const u = done.undo!; setDone(null); void u(); }}>되돌리기</button> : null}
            </div>
          ) : null}
          {sel ? <Triage key={sel.id} ws={ws} item={sel} index={idx} total={ordered.length}
            onPrev={() => setSelId(ordered[idx - 1]?.id ?? sel.id)} onNext={() => setSelId(ordered[idx + 1]?.id ?? sel.id)} onDone={(d) => { setDone(d); next(); }} /> : null}
          <section className="card bd-organize">
            <b>정리 시간</b>
            <span>설정 › 하루와 화면에서 정한 정리 시간에 남은 미결함을 정리해요</span>
            <span className="hint">{STALE_DAYS}일 넘은 것은 DAY에도 「정리할 것」으로 보여요</span>
          </section>
        </div>
      </div>
    </>
  );
}

function CaptureBar({ ws }: { ws: string }) {
  const capture = useCapture(ws);
  const [text, setText] = useState("");
  const save = async () => {
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    for (const l of lines) await capture.mutateAsync(l);
    setText("");
  };
  return (
    <div className="bd-capture">
      <span className="hint">+</span>
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder="떠오르는 대로 적기 · 한 줄에 하나 · Enter로 저장, 정리는 나중에" aria-label="미결함에 적기"
        onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); void save(); } }}
        onPaste={(e) => { const t = e.clipboardData.getData("text"); if (t.includes("\n")) { e.preventDefault(); setText(t); } }} />
      {capture.isError ? <span className="error-text">저장하지 못했어요</span> : null}
      <kbd className="hint">⌘J 어디서나</kbd>
      <button className="mic" style={{ marginTop: 0, width: 30, height: 30 }} aria-label="말로 적기 (연결 전)" disabled><Icon name="mic" size={14} /></button>
    </div>
  );
}

type Pending = "project" | "event" | "waiting" | "record" | "goal" | null;

function Triage({ ws, item, index, total, onPrev, onNext, onDone }: { ws: string; item: InboxItem; index: number; total: number; onPrev: () => void; onNext: () => void; onDone: (d: { msg: string; undo?: () => Promise<unknown> }) => void }) {
  const convert = useConvertInbox(ws);
  const update = useUpdateInbox(ws);
  const projects = useProjects(ws);
  const groups = useRecordGroups(ws);
  const goals = (useGoals(ws).data ?? []).filter((g) => g.status === "active");
  const [goalId, setGoalId] = useState("");
  const [pending, setPending] = useState<Pending>(null);
  const today = todayKst();
  const [projectId, setProjectId] = useState("");
  const [day, setDay] = useState(today);
  const [from, setFrom] = useState("09:00");
  const [to, setTo] = useState("10:00");
  const [checkOn, setCheckOn] = useState(addDays(today, 3));
  const [groupId, setGroupId] = useState("");
  const title = firstLine(item.body).slice(0, 300);
  const err = convert.error ?? update.error;

  const short = title.length > 24 ? `${title.slice(0, 24)}…` : title;
  const go = async (target: ConvertTarget, where: string) => { await convert.mutateAsync({ id: item.id, version: item.version, target: { title, ...target } as ConvertTarget }); onDone({ msg: `「${short}」 ${where}` }); };
  // 목표 중간단계: 서버가 단계를 만들고 항목을 정리함으로 닫는다(한 트랜잭션).
  const toGoal = () => {
    const g = goals.find((x) => x.id === goalId);
    if (g) void go({ to: "goalStep", goalId: g.id }, `「${g.title}」 중간단계로 넣었어요.`);
  };
  const setState = async (state: InboxState, nextCheckOn: string | null, where: string) => {
    const r = await update.mutateAsync({ id: item.id, version: item.version, state, nextCheckOn });
    onDone({ msg: `「${short}」 ${where}`, undo: state === "discarded" ? () => update.mutateAsync({ id: r.id, version: r.version, state: "untriaged", nextCheckOn: null }) : undefined });
  };

  const DEST: { key: string; title: string; sub: string; act: () => void; disabled?: string }[] = [
    { key: "project", title: "프로젝트 작업으로", sub: "프로젝트 고르기", act: () => setPending("project") },
    { key: "today", title: "오늘 우선업무로", sub: "DAY · 순위는 직접", act: () => void go({ to: "task", plannedOn: today }, "오늘 우선업무로 옮겼어요.") },
    { key: "major", title: "주요업무로", sub: "날짜 없이 하고 싶은 일", act: () => void go({ to: "task", plannedOn: null, major: true }, "주요업무로 옮겼어요.") },
    { key: "event", title: "예정일정으로", sub: "날짜·시간 정하기", act: () => setPending("event") },
    { key: "goal", title: "목표 중간단계로", sub: "목표 고르기", act: () => setPending("goal"), disabled: goals.length ? undefined : "진행 중인 목표가 없어요. 목표설정에서 먼저 만들어 주세요." },
    { key: "waiting", title: "기다리는 일로", sub: "언제 다시 볼지", act: () => setPending("waiting") },
    { key: "record", title: "기록으로 남기기", sub: "그룹 골라 보관", act: () => setPending("record") },
    { key: "discard", title: "버리기", sub: "목록에서 빼요", act: () => void setState("discarded", null, "버렸어요.") },
  ];

  return (
    <section className="card bd-triage" aria-label="정리하기">
      <div className="rec-detail-meta">
        <span>{daysSince(item.createdAt) === 0 ? "오늘" : `${daysSince(item.createdAt)}일 전`} {kstTime(item.createdAt)} · 적은 원문에서</span>
        <span style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
          <button className="btn" onClick={onPrev} disabled={index <= 0}>‹ 이전</button>
          <button className="btn" onClick={onNext} disabled={index >= total - 1}>다음 ›</button>
        </span>
      </div>
      <h2 className="rec-title" style={{ fontSize: "var(--fs-20)" }}>{title}</h2>
      <blockquote className="bd-quote">"{item.body}"</blockquote>
      <div className="bd-dest" role="group" aria-label="갈 곳">
        {DEST.map((d) => (
          <button key={d.key} className="bd-dest-btn" aria-pressed={pending === d.key} disabled={!!d.disabled || convert.isPending || update.isPending} title={d.disabled} onClick={d.act}>
            <b>{d.title}</b><span>{d.sub}</span>
          </button>
        ))}
      </div>
      {pending === "project" && (
        <form className="bd-form" onSubmit={(e) => { e.preventDefault(); void go({ to: "task", projectId, plannedOn: null }, "프로젝트 작업으로 보냈어요."); }}>
          <select className="field" required value={projectId} onChange={(e) => setProjectId(e.target.value)} aria-label="프로젝트">
            <option value="">프로젝트 고르기</option>
            {projects.data?.map((p) => <option key={p.id} value={p.id}>{p.key} · {p.name}</option>)}
          </select>
          <button className="btn btn-primary" disabled={!projectId}>작업으로 보내기</button>
        </form>
      )}
      {pending === "event" && (
        <form className="bd-form" onSubmit={(e) => { e.preventDefault(); if (to > from) void go({ to: "event", startsAt: kstIso(day, from), endsAt: kstIso(day, to) }, "예정일정으로 넣었어요."); }}>
          <input className="field" type="date" value={day} onChange={(e) => setDay(e.target.value)} aria-label="날짜" required />
          <input className="field" type="time" value={from} aria-label="시작" onChange={(e) => {
            const f = e.target.value;
            setFrom(f);
            // 시작을 끝 뒤로 옮기면 끝을 한 시간 뒤로 따라 옮긴다.
            if (f && f >= to) { const [h, m] = f.split(":").map(Number); setTo(`${String(Math.min(23, (h ?? 0) + 1)).padStart(2, "0")}:${String(h !== undefined && h >= 23 ? 59 : m ?? 0).padStart(2, "0")}`); }
          }} />
          <input className="field" type="time" value={to} onChange={(e) => setTo(e.target.value)} aria-label="끝" />
          <button className="btn btn-primary" disabled={to <= from}>일정으로 넣기</button>
          {to <= from ? <span className="error-text" role="alert">끝 시각이 시작보다 늦어야 해요.</span> : null}
        </form>
      )}
      {pending === "waiting" && (
        <form className="bd-form" onSubmit={(e) => { e.preventDefault(); void setState("waiting", checkOn, "기다리는 일로 옮겼어요."); }}>
          <label className="hint">다시 볼 날 <input className="field" type="date" value={checkOn} onChange={(e) => setCheckOn(e.target.value)} required /></label>
          <button className="btn btn-primary">기다리는 일로</button>
          <button type="button" className="btn" onClick={() => void setState("later", checkOn, "나중에 다시 볼 것으로 옮겼어요.")}>나중에 다시로</button>
        </form>
      )}
      {pending === "goal" && (
        <form className="bd-form" onSubmit={(e) => { e.preventDefault(); toGoal(); }}>
          <select className="field" required value={goalId} onChange={(e) => setGoalId(e.target.value)} aria-label="목표">
            <option value="">목표 고르기</option>
            {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
          <button className="btn btn-primary" disabled={!goalId || convert.isPending}>중간단계로 넣기</button>
        </form>
      )}
      {pending === "record" && (
        <form className="bd-form" onSubmit={(e) => { e.preventDefault(); void go({ to: "record", recordedOn: today, groupId: groupId || null }, "기록으로 남겼어요."); }}>
          <select className="field" value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="그룹">
            <option value="">그룹 없음</option>
            {groups.data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <button className="btn btn-primary">기록으로 남기기</button>
        </form>
      )}
      {err ? <span className="error-text" role="alert">처리하지 못했어요. 목록을 다시 불러왔으니 한 번 더 해 주세요.</span> : null}
    </section>
  );
}
