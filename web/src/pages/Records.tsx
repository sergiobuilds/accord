import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { addDays, dayParts, kstIso, todayKst } from "../lib/dates";
import {
  useCreateEvent, useCreateRecord, useCreateTask, useDeleteRecord, useGroupMutations, useInbox, useRecordGroups,
  useRecords, useRecordSummary, useUpdateRecord,
} from "../lib/queries";
import { ApiError } from "../lib/api";
import type { LedgerRecord, RecordAttachment, RecordGroup } from "../lib/types";

const SOURCE_LABEL: Record<LedgerRecord["source"], string> = { manual: "직접 적음", inbox: "미결함에서", voice: "말한 원문", mail: "메일에서" };
const MAX_ATTACH = 5;
const MAX_ATTACH_BYTES = 500_000;

async function readFilesAsAttachments(files: FileList | null, existing: RecordAttachment[]): Promise<{ list: RecordAttachment[]; err: string | null }> {
  if (!files || !files.length) return { list: existing, err: null };
  const next = [...existing];
  for (const f of Array.from(files)) {
    if (next.length >= MAX_ATTACH) return { list: next, err: `첨부는 최대 ${MAX_ATTACH}개까지예요.` };
    if (f.size > MAX_ATTACH_BYTES) return { list: next, err: `「${f.name}」이 500KB를 넘어요.` };
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result ?? ""));
      r.onerror = () => reject(new Error("read failed"));
      r.readAsDataURL(f);
    });
    next.push({ name: f.name, mime: f.type || "application/octet-stream", size: f.size, dataUrl });
  }
  return { list: next, err: null };
}

export function kstTime(iso: string) {
  return new Date(iso).toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false });
}
function shortDate(d: string) {
  const p = dayParts(d);
  return `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일 ${p.weekday}`;
}

export function RecordsHead({ sub }: { sub: string }) {
  return (
    <header className="page-head">
      <h1 className="page-title">기록</h1>
      <span className="page-sub">{sub}</span>
      <span className="page-date">{dayParts(todayKst()).long}</span>
    </header>
  );
}

/** 기록 장: 왼쪽 그룹(전체·미결함·기타·사용자 그룹), 오른쪽 위 상세(첨부·이미지·위치), 아래 목록. */
export function RecordsPage() {
  const { ws } = useParams({ from: "/w/$ws/records" });
  const search = useSearch({ from: "/w/$ws/records" });
  const navigate = useNavigate();
  const group = search.group ?? "all";
  const date = search.date ?? todayKst();
  const setSearch = (s: { group?: string; date?: string; id?: string; q?: string }, replace = false) =>
    void navigate({ to: "/w/$ws/records", params: { ws }, search: (prev) => ({ ...prev, ...s }), replace });
  const [text, setText] = useState(search.q ?? "");
  const qRef = useRef(search.q);
  qRef.current = search.q;
  useEffect(() => {
    const t = setTimeout(() => { if ((qRef.current ?? "") !== text.trim()) setSearch({ q: text.trim() || undefined, id: undefined }, true); }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  const found = search.q;
  const pickGroup = (s: { group?: string; id?: string }) => { setText(""); setSearch({ ...s, q: undefined }); };

  const groups = useRecordGroups(ws);
  const summary = useRecordSummary(ws);
  const inbox = useInbox(ws);
  const untriaged = inbox.data?.filter((i) => i.state === "untriaged").length ?? 0;
  const byDate = group === "all" && !found;
  const filter = found ? { q: found } : byDate ? { on: date } : group === "voice" ? { source: "voice" } : group === "open" ? { open: true } : group === "none" ? {} : { groupId: group };
  const records = useRecords(ws, filter);
  const rawList = records.data ?? [];
  const list = group === "none" && !found ? rawList.filter((r) => !r.groupId) : rawList;
  const selected = list.find((r) => r.id === search.id) ?? list[0];
  const gmap = useMemo(() => new Map((groups.data ?? []).map((g) => [g.id, g])), [groups.data]);
  const [editingGroups, setEditingGroups] = useState(false);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<{ title: string; body: string; location: string; attachments: RecordAttachment[] }>({ title: "", body: "", location: "", attachments: [] });
  useEffect(() => { setDraft({ title: "", body: "", location: "", attachments: [] }); setAdding(false); }, [ws]);

  const groupTitle = group === "voice" ? "말한 원문" : group === "open" ? "다시 볼 기록" : group === "none" ? "기타" : gmap.get(group)?.name;

  return (
    <>
      <RecordsHead sub="나에게 일어난 일을 적어 두고 다시 꺼내 보는 곳" />
      <div className="rec-grid">
        <section className="card" aria-label="그룹">
          <h2 className="card-head">그룹</h2>
          <nav className="group-list">
            <GroupItem icon="▤" label="전체" count={summary.data?.total} active={group === "all"} onClick={() => pickGroup({ group: undefined, id: undefined })} />
            <Link to="/w/$ws/records/inbox" params={{ ws }} className="group-item" title={inbox.data ? `정리 안 함 ${untriaged}건 · 기다리는 일·나중에 포함 ${inbox.data.length}건` : undefined}><span className="gi-icon danger">!</span>미결함<span className="gi-count danger">{inbox.data ? untriaged || "" : ""}</span></Link>
            <GroupItem icon="◉" label="말한 원문" count={summary.data?.voice} active={group === "voice"} onClick={() => pickGroup({ group: "voice", id: undefined })} />
            {summary.data?.open ? <GroupItem icon="↻" label="다시 볼 기록" count={summary.data.open} active={group === "open"} onClick={() => pickGroup({ group: "open", id: undefined })} /> : null}
            <GroupItem icon="·" label="기타" active={group === "none"} onClick={() => pickGroup({ group: "none", id: undefined })} />
            <div className="nav-label" style={{ margin: "10px 12px 4px" }}>내 그룹</div>
            {editingGroups ? <GroupEditor ws={ws} groups={groups.data ?? []} onDone={() => setEditingGroups(false)} /> :
              groups.data?.map((g) => <GroupItem key={g.id} icon="#" label={g.name} count={g.count} active={group === g.id} onClick={() => pickGroup({ group: g.id, id: undefined })} />)}
          </nav>
          {!editingGroups && <div style={{ display: "flex", justifyContent: "flex-end", padding: 10 }}><button className="btn" onClick={() => setEditingGroups(true)}>그룹 편집</button></div>}
        </section>

        <div className="rec-right">
          {selected ? <RecordDetail key={selected.id} ws={ws} r={selected} group={selected.groupId ? gmap.get(selected.groupId) : undefined} groups={groups.data ?? []} />
            : records.isPending ? <section className="card"><div className="empty">불러오는 중</div></section> : null}

          <section className="card" aria-label="기록 목록">
            <div className="rec-search">
              <input className="field" type="search" placeholder="찾기 · 모든 기록의 제목·내용·위치" aria-label="기록 찾기" value={text} onChange={(e) => setText(e.target.value)} />
            </div>
            <div className="rec-list-head">
              {found ? <><b>「{found}」 찾기</b><span className="hint">{list.length}건{list.length >= 500 ? " · 앞의 500건만" : ""}</span></> : byDate ? (
                <>
                  <button className="nav-btn" aria-label="전날" onClick={() => setSearch({ date: addDays(date, -1), id: undefined })}>‹</button>
                  <button className="nav-btn wide" onClick={() => setSearch({ date: todayKst(), id: undefined })} disabled={date === todayKst()}>오늘</button>
                  <b>{shortDate(date)}</b>
                  <button className="nav-btn" aria-label="다음 날" onClick={() => setSearch({ date: addDays(date, 1), id: undefined })}>›</button>
                  <span className="hint">그날 기록 {list.length}건</span>
                </>
              ) : <><b>{groupTitle}</b><span className="hint">{list.length}건</span></>}
              <button className="btn btn-square" style={{ marginLeft: "auto" }} aria-label="기록 추가" onClick={() => setAdding(true)}>+</button>
            </div>
            {adding && <NewRecord ws={ws} date={date} groups={groups.data ?? []} defaultGroup={gmap.has(group) ? group : ""} draft={draft} setDraft={setDraft} onDone={(id) => { setAdding(false); if (id) { setDraft({ title: "", body: "", location: "", attachments: [] }); setSearch({ id }); } }} />}
            <ul className="rec-list">
              {list.map((r) => {
                const g = r.groupId ? gmap.get(r.groupId) : undefined;
                const open = r.nextCheckOn && !r.resolvedAt;
                const hasAtt = (r.attachments?.length ?? 0) > 0;
                return (
                  <li key={r.id}>
                    <button className="rec-row" aria-current={selected?.id === r.id} onClick={() => setSearch({ id: r.id })}>
                      <span className="mono hint">{byDate ? kstTime(r.createdAt) : r.recordedOn.slice(5).replace("-", "/")}</span>
                      <span>{g ? <span className="pill">{g.name}</span> : <span className="pill">기타</span>}</span>
                      <span className="rec-row-text">
                        <b>{r.title}{r.location ? ` · ${r.location}` : ""}{hasAtt ? ` (첨부 ${r.attachments!.length})` : ""}</b>
                        {r.body ? <span className="hint">{r.body.split("\n")[0]}</span> : null}
                      </span>
                      <span>{open ? <span className="pill pill-danger">미결함</span> : r.source === "voice" ? <span className="pill">말한 원문</span> : null}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {records.isSuccess && list.length === 0 && !adding ? (
              <div className="empty empty-compact">
                <span>{found ? "찾는 글이 들어간 기록이 없어요." : byDate ? "이날 남긴 기록이 없어요." : "아직 남긴 기록이 없어요."}</span>
                {!found ? <button type="button" className="btn" onClick={() => setAdding(true)}>+ 기록 남기기</button> : null}
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </>
  );
}

function GroupItem({ icon, label, count, active, onClick }: { icon: string; label: string; count?: number; active: boolean; onClick: () => void }) {
  return (
    <button className="group-item" aria-current={active || undefined} onClick={onClick}>
      <span className="gi-icon">{icon}</span>{label}<span className="gi-count">{count ?? ""}</span>
    </button>
  );
}

function GroupEditor({ ws, groups, onDone }: { ws: string; groups: RecordGroup[]; onDone: () => void }) {
  const m = useGroupMutations(ws);
  const [name, setName] = useState("");
  const err = m.create.error ?? m.rename.error ?? m.remove.error;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "0 10px 10px" }}>
      {groups.map((g) => (
        <div key={g.id} style={{ display: "flex", gap: 4 }}>
          <input className="field" style={{ flex: 1 }} defaultValue={g.name} aria-label={`${g.name} 이름`}
            onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== g.name) m.rename.mutate({ id: g.id, name: v }); }} />
          <button className="btn btn-ghost btn-danger" aria-label={`${g.name} 지우기`}
            onClick={() => confirm(`"${g.name}" 그룹을 지울까요? 기록은 그룹 없이 남아요.`) && m.remove.mutate(g.id)}>✕</button>
        </div>
      ))}
      <form style={{ display: "flex", gap: 4 }} onSubmit={(e) => { e.preventDefault(); if (name.trim()) m.create.mutate(name, { onSuccess: () => setName("") }); }}>
        <input className="field" style={{ flex: 1 }} placeholder="새 그룹" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn">추가</button>
      </form>
      {err ? <span className="error-text">{err.message.includes("version") ? "다시 시도해 주세요." : "같은 이름이 있거나 저장하지 못했어요."}</span> : null}
      <button className="btn btn-primary" style={{ alignSelf: "flex-end" }} onClick={onDone}>완료</button>
    </div>
  );
}

function NewRecord({ ws, date, groups, defaultGroup, draft, setDraft, onDone }: {
  ws: string; date: string; groups: RecordGroup[]; defaultGroup: string;
  draft: { title: string; body: string; location: string; attachments: RecordAttachment[] };
  setDraft: (d: { title: string; body: string; location: string; attachments: RecordAttachment[] }) => void;
  onDone: (id?: string) => void;
}) {
  const create = useCreateRecord(ws);
  const { title, body, location, attachments } = draft;
  const [groupId, setGroupId] = useState(defaultGroup);
  const [fileErr, setFileErr] = useState<string | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form ref={formRef} className="add-task" style={{ paddingBottom: 10 }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onDone();
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && title.trim()) { e.preventDefault(); formRef.current?.requestSubmit(); }
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await create.mutateAsync({ title: title.trim(), body, location: location.trim(), attachments, recordedOn: date, groupId: groupId || null });
        onDone(r.id);
      }}>
      <input className="field" autoFocus required placeholder="제목" value={title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} aria-label="제목"
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.metaKey && !e.ctrlKey && !e.nativeEvent.isComposing) { e.preventDefault(); bodyRef.current?.focus(); }
        }} />
      <textarea ref={bodyRef} className="field" rows={3} placeholder="내용 (⌘Enter로 남기기)" value={body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} aria-label="내용" />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <input className="field" style={{ flex: 1, minWidth: 120 }} placeholder="위치 (선택)" value={location} maxLength={200} onChange={(e) => setDraft({ ...draft, location: e.target.value })} aria-label="위치" />
        <label className="btn" style={{ cursor: "pointer" }}>
          첨부 추가
          <input
            type="file"
            multiple
            hidden
            onChange={(e) => {
              void readFilesAsAttachments(e.target.files, attachments).then((res) => {
                setDraft({ ...draft, attachments: res.list });
                setFileErr(res.err);
              });
              e.target.value = "";
            }}
          />
        </label>
        <select className="field" value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="그룹">
          <option value="">기타 (그룹 없음)</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </div>
      {attachments.length ? (
        <div className="chips">
          {attachments.map((a, idx) => (
            <span key={`${a.name}-${idx}`} className="pill">
              {a.name}{" "}
              <button type="button" className="btn-link" aria-label={`${a.name} 제거`} onClick={() => setDraft({ ...draft, attachments: attachments.filter((_, i) => i !== idx) })}>✕</button>
            </span>
          ))}
        </div>
      ) : null}
      {fileErr ? <span className="error-text">{fileErr}</span> : null}
      <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
        <button type="button" className="btn btn-ghost" onClick={() => onDone()}>닫기</button>
        <button className="btn btn-primary" disabled={!title.trim() || create.isPending}>남기기</button>
      </div>
    </form>
  );
}

function RecordDetail({ ws, r, group, groups }: { ws: string; r: LedgerRecord; group?: RecordGroup; groups: RecordGroup[] }) {
  const update = useUpdateRecord(ws);
  const del = useDeleteRecord(ws);
  const navigate = useNavigate();
  const createTask = useCreateTask(ws);
  const createEvent = useCreateEvent(ws);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(r.title);
  const [body, setBody] = useState(r.body);
  const [location, setLocation] = useState(r.location ?? "");
  const [attachments, setAttachments] = useState<RecordAttachment[]>(r.attachments ?? []);
  const [fileErr, setFileErr] = useState<string | null>(null);
  const [groupId, setGroupId] = useState(r.groupId ?? "");
  const [done, setDone] = useState<string | null>(null);
  const editBtn = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  useEffect(() => {
    if (wasEditing.current && !editing) editBtn.current?.focus();
    wasEditing.current = editing;
  }, [editing]);
  const cancelEdit = () => {
    setTitle(r.title);
    setBody(r.body);
    setLocation(r.location ?? "");
    setAttachments(r.attachments ?? []);
    setGroupId(r.groupId ?? "");
    setFileErr(null);
    setEditing(false);
  };
  const open = !!r.nextCheckOn && !r.resolvedAt;
  const day = r.nextCheckOn ?? todayKst();
  const viewAtts = r.attachments ?? [];

  return (
    <section className="card rec-detail" aria-label="고른 기록">
      <div className="rec-detail-meta">
        <span>{shortDate(r.recordedOn)} {kstTime(r.createdAt)}</span>
        {group ? <span className="pill">{group.name}</span> : <span className="pill">기타</span>}
        {r.location ? <span className="pill">⌖ {r.location}</span> : null}
        {open ? <span className="pill pill-danger">미결함</span> : null}
        {r.resolvedAt ? <span className="pill">해결함</span> : null}
        <span className="hint" style={{ marginLeft: "auto" }}>출처 · {SOURCE_LABEL[r.source]}</span>
      </div>
      {editing ? (
        <form style={{ display: "flex", flexDirection: "column", gap: 6 }}
          onKeyDown={(e) => {
            if (e.key === "Escape") { e.preventDefault(); cancelEdit(); }
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.currentTarget.requestSubmit(); }
          }}
          onSubmit={async (e) => {
          e.preventDefault();
          try { await update.mutateAsync({ id: r.id, version: r.version, title, body, location: location.trim(), attachments, groupId: groupId || null }); } catch { return; }
          setEditing(false);
        }}>
          <input className="field" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} aria-label="제목" required />
          <textarea className="field" rows={5} value={body} onChange={(e) => setBody(e.target.value)} aria-label="내용" />
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <input className="field" style={{ flex: 1, minWidth: 120 }} placeholder="위치 (선택)" value={location} maxLength={200} onChange={(e) => setLocation(e.target.value)} aria-label="위치" />
            <label className="btn" style={{ cursor: "pointer" }}>
              첨부 추가
              <input
                type="file"
                multiple
                hidden
                onChange={(e) => {
                  void readFilesAsAttachments(e.target.files, attachments).then((res) => {
                    setAttachments(res.list);
                    setFileErr(res.err);
                  });
                  e.target.value = "";
                }}
              />
            </label>
            <select className="field" value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="그룹">
              <option value="">기타 (그룹 없음)</option>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </div>
          {attachments.length ? (
            <div className="chips">
              {attachments.map((a, idx) => (
                <span key={`${a.name}-${idx}`} className="pill">
                  {a.name}{" "}
                  <button type="button" className="btn-link" onClick={() => setAttachments(attachments.filter((_, i) => i !== idx))}>✕</button>
                </span>
              ))}
            </div>
          ) : null}
          {fileErr ? <span className="error-text">{fileErr}</span> : null}
          <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
            <button type="button" className="btn btn-ghost" onClick={cancelEdit}>취소</button>
            <button className="btn btn-primary">저장</button>
          </div>
        </form>
      ) : (
        <>
          <h2 className="rec-title">{r.title}</h2>
          {r.body ? <p className="rec-body">{r.body}</p> : null}
          {viewAtts.length ? (
            <div className="rec-attachments">
              {viewAtts.filter((a) => /^data:(image\/(png|jpeg|jpg|gif|webp)|application\/pdf|text\/plain);base64,[A-Za-z0-9+/=]+$/.test(a.dataUrl)).map((a, idx) => a.mime.startsWith("image/") && a.mime !== "image/svg+xml" ? (
                <a key={`${a.name}-${idx}`} href={a.dataUrl} download={a.name} rel="noopener noreferrer" className="rec-thumb" title={a.name}>
                  <img src={a.dataUrl} alt={a.name} />
                </a>
              ) : (
                <a key={`${a.name}-${idx}`} href={a.dataUrl} download={a.name} rel="noopener noreferrer" className="pill">
                  {a.name}
                </a>
              ))}
            </div>
          ) : null}
        </>
      )}
      {editing ? null : <div className="rec-actions">
        <label className="hint" style={{ display: "flex", alignItems: "center", gap: 6 }}>
          다음 확인
          <input className="field" type="date" value={r.nextCheckOn ?? ""} aria-label="다음 확인 날짜"
            onChange={(e) => update.mutate({ id: r.id, version: r.version, nextCheckOn: e.target.value || null })} />
        </label>
        <span style={{ flex: 1 }} />
        {done ? <span className="hint" role="status">{done}</span> : null}
        <button className="btn" onClick={async () => { await createTask.mutateAsync({ title: r.title, plannedOn: todayKst() }); setDone("오늘 우선업무에 넣었어요."); }}>우선업무로 만들기</button>
        <button className="btn" onClick={async () => {
          await createEvent.mutateAsync({ title: r.title, startsAt: kstIso(day, "09:00"), endsAt: kstIso(day, "10:00"), kind: "appointment" });
          setDone(`${Number(day.slice(5, 7))}월 ${Number(day.slice(8))}일 9시에 일정을 넣었어요. 시간은 DAY에서 고칠 수 있어요.`);
        }}>일정으로 만들기</button>
        {r.resolvedAt
          ? <button className="btn" onClick={() => update.mutate({ id: r.id, version: r.version, resolved: false })}>다시 열기</button>
          : <button className="btn btn-primary" onClick={() => update.mutate({ id: r.id, version: r.version, resolved: true })}>해결함</button>}
        <button ref={editBtn} className="btn btn-ghost" onClick={() => setEditing(true)}>고치기</button>
        <button className="btn btn-ghost btn-danger" onClick={() => confirm("이 기록을 지울까요? 되돌릴 수 없어요.") && del.mutate(r.id, { onSuccess: () => void navigate({ to: "/w/$ws/records", params: { ws }, search: (s: Record<string, unknown>) => ({ ...s, id: undefined }) }) })}>지우기</button>
      </div>}
      {update.isError ? <span className="error-text" role="alert">{update.error instanceof ApiError && update.error.status === 409
        ? (editing ? "다른 곳에서 이 기록을 먼저 고쳤어요. 저장을 한 번 더 누르면 내 값으로 덮어써요." : "다른 곳에서 이 기록을 먼저 고쳤어요. 새로 불러왔으니 한 번 더 해 주세요.")
        : "저장하지 못했어요. 한 번 더 해 주세요."}</span> : null}
    </section>
  );
}
