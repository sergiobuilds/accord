// 보기 여러 곳이 쓰는 것: 빠른 추가(슬래시 명령), 새 작업 대화상자, 담당 고르기 목록.
import { useState } from "react";
import { parseQuickAdd } from "../../../lib/projects";
import { errText, say, useCall, useLabels, useMembers, useStages } from "../../../lib/q-projects";
import type { AssigneeInput } from "../../../lib/work";
import { URGENCY } from "../../../lib/work";
import { Dialog } from "./ui";
import { josa } from "../../../lib/josa";

/** 담당 후보: 워크스페이스 구성원. */
export function useAssigneeOptions(ws: string) {
  const members = useMembers(ws).data ?? [];
  const opts: { key: string; label: string; input: AssigneeInput; me?: boolean }[] = [
    ...members.map((m) => ({ key: `u:${m.userId}`, label: m.isMe ? `${m.displayName} (나)` : m.displayName, input: { kind: "user" as const, userId: m.userId }, me: m.isMe })),
  ];
  return { members, opts };
}

/** 빠른 추가: "제목 /우선 높음 /담당 나 /라벨 디자인"을 풀어 POST /tasks. */
export function useQuickAdd(ws: string, projectId: string) {
  const call = useCall(ws);
  const labels = useLabels(ws, projectId).data ?? [];
  const { members } = useAssigneeOptions(ws);
  return {
    pending: call.isPending,
    add: async (text: string, extra: Record<string, unknown> = {}) => {
      const p = parseQuickAdd(text);
      if (!p.title) return false;
      const body: Record<string, unknown> = { projectId, title: p.title, ...extra };
      if (p.urgency !== undefined) body.urgency = p.urgency;
      if (p.assignee) {
        const a = p.assignee;
        const me = members.find((m) => m.isMe);
        const m = a === "나" ? me : members.find((x) => x.displayName === a);
        const hit: AssigneeInput | null = m ? { kind: "user", userId: m.userId } : null;
        if (hit) body.assignees = [hit];
        else say(`담당 "${a}"${josa(a, "을")} 찾지 못해서 비워 두었어요.`);
      }
      if (p.labels.length) {
        const ids = p.labels.map((n) => labels.find((l) => l.name === n)?.id).filter((x): x is string => !!x);
        if (ids.length < p.labels.length) say("없는 라벨은 빼고 만들었어요. 라벨은 프로젝트 위 「설정」에서 먼저 만들어 주세요.");
        if (ids.length) body.labelIds = ids;
      }
      try { await call.mutateAsync({ method: "POST", path: "/tasks", body }); return true; } catch { return false; }
    },
  };
}

/** 한 줄 빠른 추가 입력. Enter로 만들고 비운다, Esc로 닫는다. */
export function QuickAddInput({ ws, projectId, extra, onDone, placeholder = "+ 제목을 쓰고 Enter · /우선 /담당 /라벨", label = "빠른 추가", autoFocus }: {
  ws: string; projectId: string; extra?: Record<string, unknown>; onDone?: () => void; placeholder?: string; label?: string; autoFocus?: boolean;
}) {
  const [v, setV] = useState("");
  const qa = useQuickAdd(ws, projectId);
  return (
    <form className="pj-quick" onSubmit={async (e) => {
      // 바로 비우고 포커스를 둔 채 보낸다. 다음 줄을 곧바로 칠 수 있게. 실패하면 칸이 비어 있을 때만 되돌린다.
      e.preventDefault(); const text = v; if (!text.trim()) return; setV("");
      if (!(await qa.add(text, extra))) setV((cur) => cur || text);
    }}>
      <input className="field" value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} aria-label={label} autoFocus={autoFocus}
        onKeyDown={(e) => { if (e.key === "Escape") { setV(""); onDone?.(); } }} onBlur={() => { if (!v.trim()) onDone?.(); }} />
    </form>
  );
}

/** 새 작업 대화상자(프로젝트 안). */
export function NewTaskDialog({ ws, projectId, stageId, onClose, onCreated }: { ws: string; projectId: string; stageId?: string; onClose: () => void; onCreated?: (id: string) => void }) {
  const stages = useStages(ws, projectId).data ?? [];
  const labels = useLabels(ws, projectId).data ?? [];
  const { opts } = useAssigneeOptions(ws);
  const call = useCall(ws, { quiet: true });
  const [title, setTitle] = useState("");
  const [stage, setStage] = useState(stageId ?? "");
  const [urgency, setUrgency] = useState<string>("");
  const [startOn, setStartOn] = useState("");
  const [dueOn, setDueOn] = useState("");
  const [who, setWho] = useState<string[]>([]);
  const [lab, setLab] = useState<string[]>([]);
  const [desc, setDesc] = useState("");
  const [err, setErr] = useState("");
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (startOn && dueOn && startOn > dueOn) { setErr("시작일이 마감일보다 늦어요."); return; }
    try {
      const t = (await call.mutateAsync({
        method: "POST", path: "/tasks", body: {
          projectId, title: title.trim(), description: desc || undefined, stageId: stage || undefined,
          urgency: urgency === "" ? undefined : Number(urgency), startOn: startOn || undefined, dueOn: dueOn || undefined,
          assignees: who.length ? who.map((k) => opts.find((o) => o.key === k)!.input) : undefined, labelIds: lab.length ? lab : undefined,
        },
      })) as { id: string };
      onCreated?.(t.id);
      onClose();
    } catch (x) { setErr(errText(x, "만들지")); }
  };
  return (
    <Dialog title="새 작업" onClose={onClose} width={520}>
      <form className="pj-form" style={{ padding: 0 }} onSubmit={submit}>
        <label htmlFor="nt-title">제목</label>
        <input id="nt-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} />
        <label htmlFor="nt-stage">단계</label>
        <select id="nt-stage" className="field" value={stage} onChange={(e) => setStage(e.target.value)}>
          <option value="">첫 단계</option>
          {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <label htmlFor="nt-urg">우선순위</label>
        <select id="nt-urg" className="field" value={urgency} onChange={(e) => setUrgency(e.target.value)}>
          <option value="">없음</option>
          {URGENCY.map((u, i) => <option key={u} value={i}>{u}</option>)}
        </select>
        <label htmlFor="nt-start">시작일</label>
        <input id="nt-start" className="field" type="date" style={{ justifySelf: "start" }} value={startOn} onChange={(e) => setStartOn(e.target.value)} />
        <label htmlFor="nt-due">마감일</label>
        <input id="nt-due" className="field" type="date" style={{ justifySelf: "start" }} value={dueOn} onChange={(e) => setDueOn(e.target.value)} />
        <span className="pj-muted">담당</span>
        <span className="chips" style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {opts.map((o) => <button type="button" key={o.key} className="toggle-pill" aria-pressed={who.includes(o.key)} onClick={() => setWho(toggle(who, o.key))}>{who.includes(o.key) ? "✓ " : ""}{o.label}</button>)}
        </span>
        <span className="pj-muted">라벨</span>
        <span style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {labels.length ? labels.map((l) => <button type="button" key={l.id} className="toggle-pill" aria-pressed={lab.includes(l.id)} onClick={() => setLab(toggle(lab, l.id))}>{lab.includes(l.id) ? "✓ " : ""}{l.name}</button>) : <span className="hint">라벨이 없어요. 프로젝트 위 「설정」 › 라벨에서 만들어 주세요.</span>}
        </span>
        <label htmlFor="nt-desc">설명</label>
        <textarea id="nt-desc" className="field" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} />
        {err ? <span className="error-text" role="alert" style={{ gridColumn: "1 / -1" }}>{err}</span> : null}
        <span style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>닫기</button>
          <button className="btn btn-primary" disabled={!title.trim() || call.isPending}>만들기</button>
        </span>
      </form>
    </Dialog>
  );
}
