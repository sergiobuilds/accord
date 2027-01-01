// ⌘K / Ctrl+K 전역 빠른 검색 모달 (프로젝트·작업·예정일정·목표·주간 기준·원칙 문서·기록).
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../lib/api";
import { kstDate, todayKst } from "../lib/dates";
import { useFocusTrap } from "../lib/focusTrap";
import { STATUS_MARK, type TaskStatus } from "../lib/types";

interface ProjectHit { id: string; key: string; name: string; kind: string }
interface TaskHit { id: string; projectId: string | null; number: number | null; title: string; status: TaskStatus; plannedOn: string | null }
interface EventHit { id: string; title: string; startsAt: string; endsAt: string; allDay: boolean }
interface GoalHit { id: string; title: string; status: string; dueOn: string | null }
interface CompassHit { id: string; weekStart: string; title: string }
interface MissionHit { id: string; kind: string; snippet: string; createdAt: string }
interface RecordHit { id: string; recordedOn: string; title: string; snippet: string }
interface WikiHit { id: string; path: string; title: string; paraLevel: string }
interface SearchResponse {
  projects: ProjectHit[];
  tasks: TaskHit[];
  events?: EventHit[];
  goals?: GoalHit[];
  compassGoals?: CompassHit[];
  missions?: MissionHit[];
  records: RecordHit[];
  wikiNotes?: WikiHit[];
}

type Filter = "all" | "wiki" | "tasks" | "events" | "records" | "goals" | "projects";
const FILTERS: [Filter, string][] = [
  ["all", "전체"],
  ["wiki", "위키"],
  ["tasks", "작업"],
  ["events", "일정"],
  ["records", "기록"],
  ["goals", "목표·원칙"],
  ["projects", "프로젝트"],
];
const MISSION_KIND: Record<string, string> = { personal: "개인", family: "가족", company: "회사" };

interface Entry { key: string; group: string; title: string; meta: string; cat: Filter; go: () => void }

export function CommandSearch({ ws, open, onClose }: { ws: string; open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [raw, setRaw] = useState("");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sel, setSel] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  useFocusTrap(box, open);

  useEffect(() => {
    setRaw("");
    setQ("");
    setSel(0);
    setFilter("all");
  }, [ws]);

  useEffect(() => {
    if (!open) return;
    setSel(0);
    setTimeout(() => inputRef.current?.focus(), 0);
  }, [open]);

  useEffect(() => {
    const t = setTimeout(() => setQ(raw.trim()), 180);
    return () => clearTimeout(t);
  }, [raw]);

  const query = useQuery({
    queryKey: ["w", ws, "search", q],
    queryFn: () => api<SearchResponse>(`/w/${ws}/search?q=${encodeURIComponent(q)}`),
    enabled: open && q.length > 0,
    staleTime: 10_000,
  });

  const allEntries: Entry[] = useMemo(() => {
    const d = query.data;
    if (!d) return [];
    const out: Entry[] = [];
    for (const w of d.wikiNotes ?? []) {
      out.push({
        key: `w-${w.id}`,
        group: "위키",
        cat: "wiki",
        title: w.title,
        meta: w.path,
        go: () => { onClose(); void navigate({ to: "/w/$ws/wiki", params: { ws }, search: { note: w.id } }); },
      });
    }
    for (const p of d.projects) {
      out.push({
        key: `p-${p.id}`,
        group: "프로젝트",
        cat: "projects",
        title: `${p.key ? `${p.key} · ` : ""}${p.name}`,
        meta: p.kind === "group" ? "묶음" : "프로젝트",
        go: () => { onClose(); void navigate({ to: "/w/$ws/projects/$id", params: { ws, id: p.id } }); },
      });
    }
    for (const t of d.tasks) {
      out.push({
        key: `t-${t.id}`,
        group: "작업",
        cat: "tasks",
        title: `${STATUS_MARK[t.status] ? `${STATUS_MARK[t.status]} ` : ""}${t.title}`,
        meta: t.plannedOn ?? "할 일",
        go: () => { onClose(); void navigate({ to: "/w/$ws/tasks/$id", params: { ws, id: t.id } }); },
      });
    }
    for (const ev of d.events ?? []) {
      const day = kstDate(ev.startsAt);
      out.push({
        key: `ev-${ev.id}`,
        group: "일정",
        cat: "events",
        title: ev.title,
        meta: ev.allDay ? `${day} 종일` : day,
        go: () => { onClose(); void navigate({ to: "/w/$ws/day/$date", params: { ws, date: day } }); },
      });
    }
    for (const g of d.goals ?? []) {
      out.push({
        key: `g-${g.id}`,
        group: "목표",
        cat: "goals",
        title: g.title,
        meta: g.dueOn ?? "목표",
        go: () => { onClose(); void navigate({ to: "/w/$ws/goals", params: { ws }, search: { id: g.id } }); },
      });
    }
    for (const cg of d.compassGoals ?? []) {
      out.push({
        key: `cg-${cg.id}`,
        group: "주간계획",
        cat: "goals",
        title: cg.title,
        meta: cg.weekStart,
        go: () => { onClose(); void navigate({ to: "/w/$ws/compass/$date", params: { ws, date: cg.weekStart }, search: { mode: "plan" } }); },
      });
    }
    for (const m of d.missions ?? []) {
      out.push({
        key: `m-${m.id}`,
        group: "원칙 문서",
        cat: "goals",
        title: m.snippet.split("\n")[0] || "원칙 문서",
        meta: MISSION_KIND[m.kind] ?? m.kind,
        go: () => { onClose(); void navigate({ to: "/w/$ws/mission", params: { ws }, search: { tab: "mission" } }); },
      });
    }
    for (const r of d.records) {
      out.push({
        key: `r-${r.id}`,
        group: "기록",
        cat: "records",
        title: r.title || r.snippet.slice(0, 40) || "제목 없는 기록",
        meta: r.recordedOn || todayKst(),
        go: () => { onClose(); void navigate({ to: "/w/$ws/records", params: { ws }, search: { date: r.recordedOn, id: r.id } }); },
      });
    }
    return out;
  }, [query.data, navigate, onClose, ws]);

  const entries = useMemo(() => (filter === "all" ? allEntries : allEntries.filter((e) => e.cat === filter)), [allEntries, filter]);

  useEffect(() => {
    if (sel >= entries.length) setSel(0);
  }, [entries.length, sel]);

  if (!open) return null;

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={box}
        className="dialog cmd-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="빠른 검색"
        onKeyDown={(e) => {
          if (e.key === "Escape") { e.preventDefault(); onClose(); }
          else if (e.key === "ArrowDown" && entries.length) { e.preventDefault(); setSel((s) => (s + 1) % entries.length); }
          else if (e.key === "ArrowUp" && entries.length) { e.preventDefault(); setSel((s) => (s - 1 + entries.length) % entries.length); }
          else if (e.key === "Enter" && entries[sel]) { e.preventDefault(); entries[sel].go(); }
        }}
      >
        <input
          ref={inputRef}
          className="field"
          placeholder="위키, 프로젝트, 작업, 일정, 목표, 원칙, 기록 검색 (⌘K)"
          aria-label="검색어"
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
        />
        <div className="chips" role="tablist" aria-label="검색 종류">
          {FILTERS.map(([k, l]) => (
            <button key={k} type="button" className="toggle-pill" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>
          ))}
        </div>
        <div className="cmd-list" role="listbox" aria-label="검색 결과">
          {!q ? <div className="empty">검색어를 입력하면 워크스페이스의 프로젝트·작업·일정·목표·원칙·기록을 한 번에 찾아요.</div> : null}
          {q && query.isPending ? <div className="empty">찾는 중…</div> : null}
          {q && query.isSuccess && entries.length === 0 ? <div className="empty">「{q}」에 맞는 항목이 없어요.</div> : null}
          {entries.map((item, i) => (
            <button
              key={item.key}
              type="button"
              role="option"
              aria-selected={i === sel}
              className={`cmd-item${i === sel ? " is-active" : ""}`}
              onMouseEnter={() => setSel(i)}
              onClick={item.go}
            >
              <span className="cmd-group">{item.group}</span>
              <span className="cmd-title">{item.title}</span>
              <span className="cmd-meta tnum">{item.meta}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
