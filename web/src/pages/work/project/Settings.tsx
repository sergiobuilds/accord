// 프로젝트 설정: 단계 CRUD·순서·옮기며 지우기, 라벨, 기본 정보, 공유와 공개, 보관·삭제.
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { moveInList } from "../../../lib/projects";
import { errText, say, useCall, useGoalsLite, useLabels, useProjectList, useStages, type Label } from "../../../lib/q-projects";
import { useRoles } from "../../../lib/queries";
import type { ProjectHeader, Stage } from "../../../lib/work";
import { Icon } from "../../../components/Icon";
import { Dialog, Pop, STATUS_PILL, Switch } from "./ui";
import { ProjectSharing } from "./ProjectSharing";
import { josa } from "../../../lib/josa";

type Section = "general" | "stages" | "labels" | "sharing" | "archive";

export function ProjectSettings({ ws, project, railOpen = true, onToggleRail }: { ws: string; project: ProjectHeader; railOpen?: boolean; onToggleRail?: () => void }) {
  const navigate = useNavigate();
  // 보관한 프로젝트는 보관 풀기가 있는 「보관·삭제」부터 연다(트리 보관함에서 들어옴).
  const [section, setSection] = useState<Section>(project.archivedAt ? "archive" : "stages");
  const labels = useLabels(ws, project.id).data ?? [];
  const back = () => void navigate({ to: "/w/$ws/projects/$id", params: { ws, id: project.id }, search: {} });
  const nav: [Section, string, string?][] = [
    ["general", "일반"], ["stages", "단계"], ["labels", "라벨", String(labels.length)],
    ["sharing", "공유와 공개"], ["archive", "보관·삭제"],
  ];
  const pick = (s: Section) => {
    setSection(s);
    if (s === "sharing") {
      const el = document.getElementById(`set-${s}`);
      el?.scrollIntoView({ block: "nearest" });
      el?.focus();
    }
  };
  const center = section === "sharing" ? "stages" : section;
  return (
    <>
      <div className="pj-head">
        <div className="pj-name">
          {!railOpen && onToggleRail ? (
            <button type="button" className="icon-btn" title="프로젝트 트리 펼치기" aria-label="프로젝트 트리 펼치기" onClick={onToggleRail}>
              <Icon name="collapse" size={14} />
            </button>
          ) : null}
          <span className="pj-crumb-set">프로젝트 › {project.name} › <b>설정</b></span>
          <span className="pj-head-right"><button className="btn btn-sm" onClick={back}>← 프로젝트로 돌아가기</button></span>
        </div>
      </div>
      <div className="pj-set">
        <nav className="pj-set-nav" aria-label="설정 항목">
          {nav.map(([k, l, n]) => (
            <button key={k} aria-current={section === k} onClick={() => pick(k)}><span aria-hidden="true">·</span>{l}<span className="n">{n ?? ""}</span></button>
          ))}
        </nav>
        <div className="pj-set-col">
          {center === "general" ? <General ws={ws} p={project} /> : null}
          {center === "stages" ? (project.kind === "group" ? <div className="pj-card2"><div className="empty">묶음에는 단계가 없어요. 일반에서 프로젝트로 바꾸면 기본 단계 4개가 생겨요.</div></div> : <Stages ws={ws} projectId={project.id} />) : null}
          {center === "labels" ? <Labels ws={ws} projectId={project.id} labels={labels} /> : null}
          {center === "archive" ? <Archive ws={ws} p={project} /> : null}
        </div>
        <div className="pj-set-col">
          <ProjectSharing ws={ws} projectId={project.id} />
        </div>
      </div>
    </>
  );
}

function Stages({ ws, projectId }: { ws: string; projectId: string }) {
  const q = useStages(ws, projectId);
  const call = useCall(ws);
  const [edit, setEdit] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [removing, setRemoving] = useState<Stage | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const stages = q.data ?? [];
  const reorder = (ids: string[]) => call.mutate({ method: "POST", path: `/projects/${projectId}/stages/reorder`, body: { ids } });
  const step = (i: number, dir: -1 | 1) => reorder(moveInList(stages.map((s) => s.id), i, dir));
  const drop = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const ids = stages.map((s) => s.id).filter((x) => x !== dragId);
    ids.splice(ids.indexOf(targetId), 0, dragId);
    reorder(ids);
  };
  const patch = (s: Stage, body: Record<string, unknown>) => call.mutate({ method: "PATCH", path: `/stages/${s.id}`, body: { version: s.version, ...body } });
  return (
    <section className="pj-card2" aria-label="단계">
      <div className="pj-card2-head"><h3>단계</h3><span className="hint">보드의 열 · 끌어서 순서 바꾸기</span></div>
      {q.isPending ? <div className="pj-loading">불러오는 중…</div> : null}
      {q.isError ? <div className="empty error-text" role="alert">{errText(q.error, "단계를 불러오지")}</div> : null}
      {stages.map((s, i) => edit === s.id ? (
        <StageEdit key={s.id} s={s} onCancel={() => setEdit(null)} onSave={(b) => { patch(s, b); setEdit(null); }} />
      ) : (
        <div key={s.id} className={`pj-stage${overId === s.id ? " drop" : ""}`}
          onDragOver={(e) => { if (dragId) { e.preventDefault(); setOverId(s.id); } }} onDragLeave={() => setOverId(null)}
          onDrop={(e) => { e.preventDefault(); setOverId(null); drop(s.id); setDragId(null); }}>
          <button className="grip" draggable aria-label={`${s.name} 끌어서 순서 바꾸기 (메뉴의 위로·아래로도 됨)`}
            onDragStart={(e) => { e.dataTransfer.setData("text/stage-id", s.id); setDragId(s.id); }} onDragEnd={() => { setDragId(null); setOverId(null); }}
            onKeyDown={(e) => { if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); step(i, e.key === "ArrowUp" ? -1 : 1); } }}>⋮⋮</button>
          <span className="sw" style={{ background: s.countsAsDone ? "var(--ink)" : "var(--text-muted)" }} aria-hidden="true" />
          <span className="nm" title={`${s.name}${s.hint ? ` · ${s.hint}` : ""}`}>{s.name}{s.hint ? <span> · {s.hint}</span> : null}</span>
          <span className="lim">동시 한도 <b>{s.wipLimit ?? "—"}</b></span>
          <span className="done"><Switch sm on={s.countsAsDone} label={`${s.name} 완료로 셈`} onChange={(v) => patch(s, { countsAsDone: v })} />완료로 셈</span>
          <Pop ariaLabel={`${s.name} 메뉴`} className="icon-btn" label="⋯" right>
            {(close) => (
              <>
                <button role="menuitem" onClick={() => { close(); setEdit(s.id); }}>이름·설명·한도 고치기</button>
                <button role="menuitem" disabled={i === 0} onClick={() => { close(); step(i, -1); }}>↑ 위로</button>
                <button role="menuitem" disabled={i === stages.length - 1} onClick={() => { close(); step(i, 1); }}>↓ 아래로</button>
                <hr />
                <button role="menuitem" className="btn-danger" disabled={stages.length <= 1} onClick={() => { close(); setRemoving(s); }}>지우기{s.count ? ` (작업 ${s.count}건)` : ""}</button>
              </>
            )}
          </Pop>
        </div>
      ))}
      <div className="pj-add-line">
        {adding ? (
          <form style={{ display: "flex", gap: 6, flex: 1 }} onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            call.mutate({ method: "POST", path: `/projects/${projectId}/stages`, body: { name: name.trim() } }, { onSuccess: () => { setName(""); setAdding(false); } });
          }}>
            <input className="field" style={{ flex: 1 }} autoFocus maxLength={40} placeholder="단계 이름" aria-label="새 단계 이름" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setAdding(false)} />
            <button className="btn btn-primary" disabled={!name.trim()}>추가</button>
            <button type="button" className="btn btn-ghost" onClick={() => setAdding(false)}>닫기</button>
          </form>
        ) : <button className="link" onClick={() => setAdding(true)}>+ 단계 추가</button>}
      </div>
      {removing ? <RemoveStage ws={ws} s={removing} stages={stages} onClose={() => setRemoving(null)} /> : null}
    </section>
  );
}

function StageEdit({ s, onSave, onCancel }: { s: Stage; onSave: (b: Record<string, unknown>) => void; onCancel: () => void }) {
  const [name, setName] = useState(s.name);
  const [hint, setHint] = useState(s.hint);
  const [lim, setLim] = useState(s.wipLimit === null ? "" : String(s.wipLimit));
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const limN = lim.trim() === "" ? null : Number(lim);
  const ok = name.trim() && (limN === null || (Number.isInteger(limN) && limN >= 1 && limN <= 999));
  return (
    <form className="pj-form" style={{ borderTop: "1px solid var(--border-subtle)" }} onKeyDown={(e) => e.key === "Escape" && onCancel()}
      onSubmit={(e) => { e.preventDefault(); if (ok) onSave({ name: name.trim(), hint, wipLimit: limN }); }}>
      <label htmlFor={`sn-${s.id}`}>이름</label><input id={`sn-${s.id}`} ref={ref} className="field" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      <label htmlFor={`sh-${s.id}`}>설명</label><input id={`sh-${s.id}`} className="field" maxLength={200} value={hint} onChange={(e) => setHint(e.target.value)} />
      <label htmlFor={`sl-${s.id}`}>동시 한도</label>
      <span style={{ display: "flex", gap: 8, alignItems: "center" }}><input id={`sl-${s.id}`} className="field" style={{ width: 80 }} inputMode="numeric" value={lim} onChange={(e) => setLim(e.target.value.replace(/[^0-9]/g, ""))} placeholder="없음" /><span className="hint">표시만 해요. 넘어도 막지 않아요.</span></span>
      <span style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end", gap: 8 }}>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>닫기</button>
        <button className="btn btn-primary" disabled={!ok}>저장</button>
      </span>
    </form>
  );
}

function RemoveStage({ ws, s, stages, onClose }: { ws: string; s: Stage; stages: Stage[]; onClose: () => void }) {
  const others = stages.filter((x) => x.id !== s.id);
  const [to, setTo] = useState(others[0]?.id ?? "");
  const [err, setErr] = useState("");
  const call = useCall(ws, { quiet: true });
  return (
    <Dialog title={`단계 "${s.name}" 지우기`} onClose={onClose}>
      {s.count ? (
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: "var(--fs-12-5)" }}>
          작업 {s.count}건을 옮길 단계
          <select className="field" value={to} onChange={(e) => setTo(e.target.value)}>{others.map((x) => <option key={x.id} value={x.id}>{x.name}{x.countsAsDone ? " (완료로 셈)" : ""}</option>)}</select>
        </label>
      ) : <p className="hint" style={{ margin: 0 }}>이 단계에는 작업이 없어요.</p>}
      <p className="hint" style={{ margin: 0 }}>옮긴 작업의 상태는 새 단계에 맞춰져요(완료로 세는 단계면 완료). 되돌릴 수 없어요.</p>
      {err ? <span className="error-text" role="alert">{err}</span> : null}
      <span style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
        <button className="btn btn-ghost" onClick={onClose}>닫기</button>
        <button className="btn btn-primary btn-danger" disabled={call.isPending} onClick={async () => {
          try { await call.mutateAsync({ method: "DELETE", path: `/stages/${s.id}${s.count ? `?moveTo=${to}` : ""}` }); say(`단계 "${s.name}"${josa(s.name, "을")} 지웠어요.`); onClose(); }
          catch (x) { setErr(errText(x, "지우지")); }
        }}>지우기</button>
      </span>
    </Dialog>
  );
}

function Labels({ ws, projectId, labels }: { ws: string; projectId: string; labels: Label[] }) {
  const call = useCall(ws);
  const [name, setName] = useState("");
  const [scope, setScope] = useState<"project" | "common">("project");
  const patch = (l: Label, body: Record<string, unknown>) => call.mutate({ method: "PATCH", path: `/labels/${l.id}`, body: { version: l.version, ...body } });
  const sorted = [...labels].sort((a, b) => Number(!!b.projectId) - Number(!!a.projectId) || a.position - b.position);
  return (
    <section className="pj-card2" aria-label="라벨">
      <div className="pj-card2-head"><h3>라벨</h3><span className="hint">이 프로젝트 라벨과 워크스페이스 공용 라벨이에요. 작업에는 둘 다 붙일 수 있어요.</span></div>
      {sorted.map((l) => (
        <div key={l.id} className="pj-labelrow">
          <span className="pj-dot" style={{ background: "var(--text-muted)" }} aria-hidden="true" />
          <input className="field" style={{ height: 26 }} aria-label="라벨 이름" defaultValue={l.name} maxLength={40}
            onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== l.name) patch(l, { name: v }); else e.target.value = l.name; }}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
          <span className="hint">{l.projectId ? "이 프로젝트" : "공용"}</span>
          <span className="hint tnum">작업 {l.taskCount}</span>
          <button className="icon-btn" aria-label={`${l.name} 지우기`} onClick={() => confirm(`라벨 "${l.name}"${josa(l.name, "을")} 지울까요? 붙어 있던 작업 ${l.taskCount}건에서도 떨어져요.`) && call.mutate({ method: "DELETE", path: `/labels/${l.id}` })}>✕</button>
        </div>
      ))}
      {!labels.length ? <div className="empty">아직 라벨이 없어요.</div> : null}
      <form className="pj-add-line" onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        const same = labels.find((l) => l.name.toLowerCase() === name.trim().toLowerCase());
        if (same) { say(`「${same.name}」 라벨이 이미 있어요(${same.projectId ? "이 프로젝트" : "공용"}).`); return; }
        call.mutate({ method: "POST", path: "/labels", body: { name: name.trim(), projectId: scope === "project" ? projectId : undefined } }, { onSuccess: () => setName("") });
      }}>
        <input className="field" style={{ flex: 1 }} placeholder="새 라벨 이름" aria-label="새 라벨 이름" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        <select className="field" aria-label="범위" value={scope} onChange={(e) => setScope(e.target.value as "project" | "common")}><option value="project">이 프로젝트</option><option value="common">공용</option></select>
        <button className="btn btn-primary" disabled={!name.trim()}>추가</button>
      </form>
    </section>
  );
}

function General({ ws, p }: { ws: string; p: ProjectHeader }) {
  const call = useCall(ws);
  const roles = useRoles(ws).data ?? [];
  const goals = useGoalsLite(ws).data ?? [];
  const groups = (useProjectList(ws).data ?? []).filter((x) => x.kind === "group" && x.id !== p.id);
  const patch = (body: Record<string, unknown>) => call.mutate({ method: "PATCH", path: `/projects/${p.id}`, body: { version: p.version, ...body } });
  const text = (k: "name" | "summary", max: number, label: string) => (
    <input key={`${k}-${p.version}`} id={`pg-${k}`} className="field" defaultValue={p[k]} maxLength={max} aria-label={label}
      onBlur={(e) => { const v = e.target.value.trim(); if (v !== p[k] && (k !== "name" || v)) patch({ [k]: v }); }}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
  );
  return (
    <section className="pj-card2" aria-label="일반">
      <div className="pj-card2-head"><h3>일반</h3><span className="hint">번호 머리 <b className="mono">{p.key}</b>는 바꿀 수 없어요.</span></div>
      <div className="pj-form">
        <label htmlFor="pg-name">이름</label>{text("name", 120, "이름")}
        <label htmlFor="pg-summary">짧은 설명</label>{text("summary", 500, "짧은 설명")}
        <label htmlFor="pg-status">상태</label>
        <select id="pg-status" className="field" value={p.status} onChange={(e) => patch({ status: e.target.value })}>
          {Object.entries(STATUS_PILL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <label htmlFor="pg-kind">종류</label>
        <select id="pg-kind" className="field" value={p.kind} onChange={(e) => {
          const k = e.target.value;
          if (confirm(k === "group" ? "묶음으로 바꾸면 단계가 지워져요. 작업이 있으면 바꿀 수 없어요." : "프로젝트로 바꾸면 기본 단계 4개가 생겨요. 하위 항목이 있으면 바꿀 수 없어요.")) patch({ kind: k });
          else e.target.value = p.kind;
        }}>
          <option value="project">프로젝트(작업을 둠)</option><option value="group">묶음(하위 항목을 둠)</option>
        </select>
        <label htmlFor="pg-parent">위 묶음</label>
        <select id="pg-parent" className="field" value={p.parentId ?? ""} onChange={(e) => patch({ parentId: e.target.value || null })}>
          <option value="">없음(최상위)</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <label htmlFor="pg-role">역할</label>
        <select id="pg-role" className="field" value={p.roleId ?? ""} onChange={(e) => patch({ roleId: e.target.value || null })}>
          <option value="">{p.parentId ? "위 묶음 역할을 따름" : "없음"}</option>
          {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <label htmlFor="pg-goal">목표</label>
        <select id="pg-goal" className="field" value={p.goal?.id ?? ""} onChange={(e) => patch({ goalId: e.target.value || null })}>
          <option value="">없음</option>
          {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
        </select>
        <label htmlFor="pg-start">시작일</label>
        <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input id="pg-start" key={`s-${p.version}`} className="field" type="date" defaultValue={p.startOn ?? ""} onBlur={(e) => (e.target.value || null) !== p.startOn && patch({ startOn: e.target.value || null })} />
          <label htmlFor="pg-due" className="pj-muted">기한</label>
          <input id="pg-due" key={`d-${p.version}`} className="field" type="date" defaultValue={p.dueOn ?? ""} onBlur={(e) => (e.target.value || null) !== p.dueOn && patch({ dueOn: e.target.value || null })} />
        </span>
      </div>
    </section>
  );
}

function Archive({ ws, p }: { ws: string; p: ProjectHeader }) {
  const call = useCall(ws, { quiet: true });
  const navigate = useNavigate();
  const [err, setErr] = useState("");
  return (
    <section className="pj-card2" aria-label="보관·삭제">
      <div className="pj-card2-head"><h3>보관·삭제</h3></div>
      <div className="pj-toggle-row">
        <span><b>{p.archivedAt ? "보관됨" : "보관하기"}</b><small>보관하면 트리·목록에서 숨겨져요. 하위 항목도 함께 숨겨지고, 작업과 기록은 그대로 남아요.</small></span>
        <button className="btn" disabled={call.isPending} onClick={async () => {
          setErr("");
          try { await call.mutateAsync({ method: "PATCH", path: `/projects/${p.id}`, body: { version: p.version, archived: !p.archivedAt } }); say(p.archivedAt ? "보관을 풀었어요." : "보관했어요. 트리에서 숨겨졌어요."); }
          catch (x) { setErr(errText(x)); }
        }}>{p.archivedAt ? "보관 풀기" : "보관"}</button>
      </div>
      <div className="pj-toggle-row">
        <span><b>지우기</b><small>작업이나 하위 항목이 없을 때만 지울 수 있어요. 있으면 보관을 써 주세요. 되돌릴 수 없어요.</small></span>
        <button className="btn btn-danger" disabled={call.isPending} onClick={async () => {
          if (!confirm(`"${p.name}"${josa(p.name, "을")} 지울까요? 되돌릴 수 없어요.`)) return;
          setErr("");
          try { await call.mutateAsync({ method: "DELETE", path: `/projects/${p.id}` }); say(`"${p.name}"${josa(p.name, "을")} 지웠어요.`); void navigate({ to: "/w/$ws/projects", params: { ws }, search: {} }); }
          catch (x) { setErr(errText(x, "지우지").replace(/못했어요\. .*$/, "못했어요. 작업이나 하위 항목이 있어서 지울 수 없어요. 보관을 써 주세요.")); }
        }}>지우기</button>
      </div>
      {err ? <p className="error-text" role="alert" style={{ margin: "0 14px 14px" }}>{err}</p> : null}
    </section>
  );
}
