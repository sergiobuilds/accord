// 설정 — Meta Astryx `settings-sidebar` 템플릿 기반.
// 좌측 고정 섹션 List(모바일에서는 상단 TabList) · 우측 Section / Switch / SegmentedControl / Button.
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Layout, LayoutContent, LayoutHeader, LayoutPanel } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { Section } from "@astryxdesign/core/Section";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { HStack, VStack } from "@astryxdesign/core/Stack";
import { Switch as AstryxSwitch } from "@astryxdesign/core/Switch";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Heading, Text } from "@astryxdesign/core/Text";
import { api, ApiError } from "../../lib/api";
import { LS_SIDEBAR, useMembers, useSaveSettings, useSettings, useShellPref, type SettingsPatch, type StartPage, type UserSettings } from "../../lib/q-settings";
import { DEFAULT_WIKI_URL, wikiHomeUrl } from "../../lib/wiki";
import { useMe, useWorkspaces } from "../../lib/queries";
import { adminError, useChangePassword, useUpdateMe } from "../../lib/q-workspace-admin";
import { getTheme, setAstryxThemeSlug, setTheme, useAstryxThemeSlug, type ThemeChoice } from "../../lib/theme";
import { useNarrow } from "../../lib/useNarrow";
import "../../styles/settings.css";
import { SyncTokensCard } from "./SyncTokens";
import { LockRow, MembersCard, RenameRow } from "./WorkspaceAdmin";

const SECTIONS: { key: string; label: string }[] = [
  { key: "workspace", label: "워크스페이스 · 테마" },
  { key: "account", label: "내 계정" },
  { key: "day", label: "하루와 화면" },
  { key: "export", label: "백업 · 내보내기" },
  { key: "sync", label: "에이전트 · CLI / MCP" },
  { key: "members", label: "구성원과 권한" },
];

function wa(name: string): string {
  const c = name.charCodeAt(name.length - 1);
  if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 ? "과" : "와";
  return /[lmnr]$/i.test(name) ? "과" : "와";
}

function saveError(e: unknown): string {
  if (e instanceof ApiError && e.status === 409) return "다른 곳에서 먼저 바뀌어서 새로 불러왔어요.";
  if (e instanceof ApiError && e.status === 422) return "값이 올바르지 않아 저장하지 못했어요.";
  if (e instanceof ApiError && e.status === 404) return "설정 저장은 아직 준비 중이에요.";
  return "저장하지 못했어요.";
}

export function SettingsPage() {
  const { ws } = useParams({ from: "/w/$ws/settings" });
  const search = useSearch({ from: "/w/$ws/settings" });
  const navigate = useNavigate();
  const narrow = useNarrow("(max-width: 860px)");
  const asked = search.section;
  const section = SECTIONS.some((s) => s.key === asked) ? asked! : "workspace";
  const workspaces = useWorkspaces();
  const current = workspaces.data?.find((w) => w.slug === ws);
  const members = useMembers(ws);
  const settings = useSettings();

  const selectSection = (key: string) => {
    void navigate({ to: "/w/$ws/settings", params: { ws }, search: { section: key }, replace: true });
    document.getElementById(`st-${key}`)?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  useEffect(() => {
    if (search.section) document.getElementById(`st-${search.section}`)?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [search.section]);

  const memberCount = members.data?.length ?? 0;
  const name = current?.name ?? ws;

  const content = (
    <div style={{ maxWidth: 820, padding: narrow ? "18px 16px 64px" : "28px 36px 72px" }}>
      <VStack gap={6}>
        <VStack gap={1}>
          <Heading level={1}>설정</Heading>
          <Text type="body" color="secondary" size="sm">
            워크스페이스, Astryx 테마, 하루 일정과 에이전트 연결을 한곳에서 관리합니다.
          </Text>
        </VStack>

        <div id="st-workspace" className="st-card">
          <h3 className="st-h3">워크스페이스 · 테마</h3>
          <RenameRow ws={ws} name={name} owner={current?.role === "owner"} />
          <LockRow ws={ws} name={name} locked={Boolean(current?.locked)} personal={current?.kind === "personal"} owner={current?.role === "owner"} />
          <div className="st-row">
            <span className="st-label">종류</span>
            <span>{current?.kind === "personal" ? "개인 · 나만 봄" : `팀${members.data ? ` · ${memberCount}명` : ""}`}</span>
          </div>
          <AstryxThemeRow />
          <ThemeRow settings={settings.data ?? null} />
        </div>

        <AccountCard />

        <div id="st-day">
          <DayPrefs settings={settings} />
        </div>

        <ExportPrintCard ws={ws} />

        {!current?.locked ? (
          <SyncTokensCard ws={ws} />
        ) : null}

        <MembersCard ws={ws} name={name} owner={current?.role === "owner"} members={members} personal={current?.kind === "personal"} />

        {current?.kind === "team" ? (
          <Section variant="muted" padding={4}>
            <VStack gap={2}>
              <Heading level={4}>{name}{wa(name)} 나누는 것</Heading>
              <Text type="body" size="sm" color="secondary">
                이 공간에 작성한 플래너·일정·기록, 프로젝트, 위키 문서는 구성원이 함께 볼 수 있습니다. 나만 볼 내용은 개인 워크스페이스에서 작성해 주세요.
              </Text>
            </VStack>
          </Section>
        ) : null}
      </VStack>
    </div>
  );

  return (
    <Layout
      height="fill"
      padding={0}
      header={narrow ? (
        <LayoutHeader hasDivider padding={0}>
          <div style={{ padding: "8px 12px 0" }}>
            <TabList size="sm" overflow="auto" value={section} onChange={selectSection}>
              {SECTIONS.map((s) => <Tab key={s.key} value={s.key} label={s.label} />)}
            </TabList>
          </div>
        </LayoutHeader>
      ) : undefined}
      start={!narrow ? (
        <LayoutPanel width={236} hasDivider padding={3} isScrollable label="설정 항목">
          <VStack gap={3}>
            <div style={{ padding: "6px 8px 0" }}>
              <Heading level={4}>설정</Heading>
            </div>
            <Divider variant="subtle" />
            <List density="balanced" edge="flush">
              {SECTIONS.map((s) => (
                <ListItem
                  key={s.key}
                  label={s.label}
                  isSelected={section === s.key}
                  onClick={() => selectSection(s.key)}
                />
              ))}
            </List>
          </VStack>
        </LayoutPanel>
      ) : undefined}
      content={
        <LayoutContent padding={0} isScrollable label="설정 본문">
          {content}
        </LayoutContent>
      }
    />
  );
}

function AstryxThemeRow() {
  const slug = useAstryxThemeSlug();
  return (
    <div className="st-row">
      <span className="st-label">Astryx 디자인 테마</span>
      <span>{slug === "neutral" ? "Neutral · 미니멀 무채색" : "Stone · 차분한 스톤"}</span>
      <SegmentedControl
        size="sm"
        label="Astryx 테마"
        value={slug}
        onChange={(v) => setAstryxThemeSlug(v === "stone" ? "stone" : "neutral")}
      >
        <SegmentedControlItem value="neutral" label="Neutral" />
        <SegmentedControlItem value="stone" label="Stone" />
      </SegmentedControl>
    </div>
  );
}

function AccountCard() {
  const me = useMe();
  const updateMe = useUpdateMe();
  const changePw = useChangePassword();
  const [name, setName] = useState<string | null>(null);
  const [nameMsg, setNameMsg] = useState<{ text: string; err: boolean } | null>(null);
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwMsg, setPwMsg] = useState<{ text: string; err: boolean } | null>(null);

  const curName = name ?? me.data?.displayName ?? "";
  return (
    <div id="st-account" className="st-card">
      <h3 className="st-h3">내 계정</h3>
      <div className="st-row">
        <span className="st-label">이메일</span>
        <span>{me.data?.email ?? "—"}</span>
        <span className="hint">{me.data?.hasGoogle ? "Google 연결됨" : "로컬 계정"}</span>
      </div>
      <form className="st-row" onSubmit={(e) => {
        e.preventDefault();
        const trimmed = curName.trim();
        if (!trimmed) { setNameMsg({ text: "이름을 써 주세요.", err: true }); return; }
        updateMe.mutate(trimmed, {
          onSuccess: () => { setName(null); setNameMsg({ text: "이름을 저장했어요.", err: false }); },
          onError: (x) => setNameMsg({ text: adminError(x, "이름을 저장하지 못했어요."), err: true }),
        });
      }}>
        <label className="st-label" htmlFor="st-me-name">이름</label>
        <span>
          <input id="st-me-name" className="field" maxLength={80} value={curName} onChange={(e) => setName(e.target.value)} />
          {nameMsg ? <span className={nameMsg.err ? "error-text" : "hint"} role={nameMsg.err ? "alert" : "status"}> {nameMsg.text}</span> : null}
        </span>
        <Button type="submit" variant="secondary" size="sm" isLoading={updateMe.isPending} isDisabled={!curName.trim() || curName.trim() === me.data?.displayName} label="이름 저장" />
      </form>
      <form className="st-row" onSubmit={(e) => {
        e.preventDefault();
        if (newPw.length < 8) { setPwMsg({ text: "새 비밀번호는 8자 이상이어야 해요.", err: true }); return; }
        setPwMsg(null);
        changePw.mutate({ currentPassword: me.data?.hasPassword ? curPw : undefined, newPassword: newPw }, {
          onSuccess: () => { setCurPw(""); setNewPw(""); setPwMsg({ text: "비밀번호를 저장했어요.", err: false }); },
          onError: (x) => setPwMsg({ text: adminError(x, "비밀번호를 바꾸지 못했어요."), err: true }),
        });
      }}>
        <label className="st-label" htmlFor="st-me-pw">비밀번호</label>
        <span className="st-inline" style={{ flexWrap: "wrap", gap: 6 }}>
          {me.data?.hasPassword ? (
            <input className="field" type="password" placeholder="현재 비밀번호" value={curPw} onChange={(e) => setCurPw(e.target.value)} aria-label="현재 비밀번호" />
          ) : null}
          <input id="st-me-pw" className="field" type="password" minLength={8} maxLength={128} placeholder="새 비밀번호 (8자 이상)" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
          {pwMsg ? <span className={pwMsg.err ? "error-text" : "hint"} role={pwMsg.err ? "alert" : "status"}>{pwMsg.text}</span> : null}
        </span>
        <Button type="submit" variant="secondary" size="sm" isLoading={changePw.isPending} isDisabled={newPw.length < 8} label={me.data?.hasPassword ? "비밀번호 변경" : "비밀번호 설정"} />
      </form>
    </div>
  );
}

const THEME_LABEL: Record<ThemeChoice, string> = { light: "라이트", dark: "다크", system: "시스템 설정 따르기" };

function ThemeRow({ settings }: { settings: UserSettings | null }) {
  const save = useSaveSettings();
  const [choice, setChoice] = useState<ThemeChoice>(getTheme);
  useEffect(() => { if (settings && settings.version > 0) setChoice(settings.theme); }, [settings]);
  const pick = (c: ThemeChoice) => {
    setTheme(c);
    setChoice(c);
    if (settings) save.mutate({ theme: c });
  };
  return (
    <div className="st-row">
      <span className="st-label">화면 모드</span>
      <span>
        {THEME_LABEL[choice]}
        {!settings ? <span className="hint"> · 이 기기에만 저장</span> : null}
        {save.isError ? <span className="error-text" role="alert"> · {saveError(save.error)}</span> : null}
      </span>
      <SegmentedControl size="sm" label="화면 모드" value={choice} onChange={(v) => pick(v as ThemeChoice)}>
        <SegmentedControlItem value="light" label="라이트" />
        <SegmentedControlItem value="dark" label="다크" />
        <SegmentedControlItem value="system" label="시스템" />
      </SegmentedControl>
    </div>
  );
}

/** 하위 설정 카드들이 공통으로 쓰는 스위치 — Meta Astryx 공식 Switch 래퍼. */
export function Switch({ on, label, disabled, onChange }: { on: boolean; label: string; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <AstryxSwitch
      size="sm"
      label={label}
      isLabelHidden
      value={on}
      isDisabled={disabled}
      onChange={onChange}
    />
  );
}

const DAYS = ["일", "월", "화", "수", "목", "금", "토"];
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;

export function checkDayPrefs(w: UserSettings["workHours"], triage: string[]): string | null {
  if (w.days.length === 0) return "근무하는 요일을 하루 이상 골라 주세요.";
  if (!HM.test(w.start) || !HM.test(w.end)) return "시각은 00:00–23:59로 적어 주세요.";
  if (w.start >= w.end) return "근무 끝 시각이 시작 시각보다 늦어야 해요.";
  if (triage.length > 4) return "정리 시간은 4개까지 정할 수 있어요.";
  if (triage.some((t) => !HM.test(t))) return "정리 시각을 모두 채워 주세요.";
  if (new Set(triage).size !== triage.length) return "같은 정리 시각이 두 번 있어요.";
  return null;
}

function DayPrefs({ settings }: { settings: ReturnType<typeof useSettings> }) {
  const s = settings.data;
  const save = useSaveSettings();
  const [sidebar, setSidebar] = useShellPref("sidebarCollapsed", LS_SIDEBAR);
  const [work, setWork] = useState<UserSettings["workHours"] | null>(null);
  const [triage, setTriage] = useState<string[] | null>(null);
  const [wikiDraft, setWikiDraft] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  if (settings.isPending) return <div className="st-card empty">불러오는 중</div>;
  if (settings.isError) return <div className="st-card empty error-text" role="alert">설정을 불러오지 못했어요.</div>;
  const off = !s;
  const w = work ?? s?.workHours ?? { days: [1, 2, 3, 4, 5], start: "09:00", end: "18:00" };
  const t = triage ?? s?.triageTimes ?? ["08:30", "21:30"];
  const wikiVal = wikiDraft ?? s?.wikiUrl ?? DEFAULT_WIKI_URL;
  const dirty = work !== null || triage !== null || wikiDraft !== null;

  const quick = (patch: SettingsPatch) => {
    setErr(null); setMsg(null);
    save.mutate(patch, { onError: (e) => setErr(saveError(e)) });
  };
  const submit = () => {
    const sorted = [...t].sort();
    const bad = checkDayPrefs(w, sorted);
    if (bad) { setErr(bad); return; }
    const trimmedWiki = wikiVal.trim().replace(/\/+$/, "");
    if (trimmedWiki && !trimmedWiki.startsWith("https://") && !trimmedWiki.startsWith("http://")) {
      setErr("Accord Wiki 주소는 http:// 또는 https://로 시작해야 해요.");
      return;
    }
    setErr(null);
    save.mutate({ workHours: { ...w, days: [...w.days].sort() }, triageTimes: sorted, wikiUrl: trimmedWiki }, {
      onSuccess: () => { setWork(null); setTriage(null); setWikiDraft(null); setMsg("저장했어요."); },
      onError: (e) => { setErr(saveError(e)); if (e instanceof ApiError && e.status === 409) { setWork(null); setTriage(null); setWikiDraft(null); } },
    });
  };
  const toggleDay = (d: number) => setWork({ ...w, days: w.days.includes(d) ? w.days.filter((x) => x !== d) : [...w.days, d] });

  return (
    <form className="st-card" aria-label="하루와 화면" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <h3 className="st-h3">하루와 화면</h3>
      {off ? <p className="st-later" style={{ marginTop: 0 }}>설정 저장은 아직 준비 중이에요. 사이드바 설정은 이 기기에만 기억해요.</p> : null}
      <div className="st-row">
        <span className="st-label">근무 요일</span>
        <span className="chips" role="group" aria-label="근무 요일">
          {DAYS.map((d, i) => (
            <button type="button" key={d} className="toggle-pill" aria-pressed={w.days.includes(i)} disabled={off} onClick={() => toggleDay(i)}>{d}</button>
          ))}
        </span>
      </div>
      <div className="st-row">
        <label className="st-label" htmlFor="st-start">근무 시간</label>
        <span className="st-inline">
          <input id="st-start" className="field" type="time" value={w.start} disabled={off} onChange={(e) => setWork({ ...w, start: e.target.value })} />
          <span aria-hidden="true">–</span>
          <label className="sr-only" htmlFor="st-end">근무 끝</label>
          <input id="st-end" className="field" type="time" value={w.end} disabled={off} onChange={(e) => setWork({ ...w, end: e.target.value })} />
        </span>
      </div>
      <div className="st-row">
        <span className="st-label">정리 시간</span>
        <span className="st-inline st-wrap">
          {t.map((v, i) => (
            <span key={i} className="st-inline">
              <label className="sr-only" htmlFor={`st-tr-${i}`}>정리 시각 {i + 1}</label>
              <input id={`st-tr-${i}`} className="field" type="time" value={v} disabled={off} onChange={(e) => setTriage(t.map((x, j) => (j === i ? e.target.value : x)))} />
              <button type="button" className="icon-btn" aria-label={`정리 시각 ${v || i + 1} 빼기`} disabled={off} onClick={() => setTriage(t.filter((_, j) => j !== i))}>×</button>
            </span>
          ))}
          {t.length < 4 ? <Button type="button" variant="secondary" size="sm" isDisabled={off} label="+ 시각" onClick={() => setTriage([...t, "12:00"])} /> : null}
          {t.length === 0 ? <span className="hint">정리 시간 없음</span> : null}
        </span>
      </div>
      <div className="st-row st-row-end">
        <span className="st-label" />
        <span className="hint">정리 시간은 미결함을 정리하는 때예요. 근무 시간은 내 작업의 이번 주 빈 시간을 셀 때 써요.</span>
        <HStack gap={1.5}>
          {dirty ? <Button type="button" variant="ghost" size="sm" label="되돌리기" onClick={() => { setWork(null); setTriage(null); setWikiDraft(null); setErr(null); }} /> : null}
          <Button type="submit" variant="primary" size="sm" isLoading={save.isPending} isDisabled={off || !dirty} label="저장" />
        </HStack>
      </div>
      <div className="st-row">
        <label className="st-label" htmlFor="st-wiki-url">외부 위키 주소</label>
        <input
          id="st-wiki-url"
          className="field"
          style={{ flex: 1, minWidth: 200 }}
          type="url"
          placeholder="비워 두면 내장 위키를 사용해요"
          disabled={off}
          value={wikiVal}
          onChange={(e) => setWikiDraft(e.target.value)}
        />
        {(() => {
          const href = wikiHomeUrl(wikiVal);
          return href ? <a className="btn" href={href} target="_blank" rel="noopener noreferrer">위키 열기 ↗</a> : null;
        })()}
      </div>
      <div className="st-row">
        <span className="st-label">월간 보기</span>
        <span className="st-inline st-wrap">
          {(["tasks", "events", "records"] as const).map((k) => (
            <span key={k} className="st-inline">
              <Switch on={s?.monthToggles[k] ?? true} disabled={off} label={`월간 보기에 ${k === "tasks" ? "작업" : k === "events" ? "일정" : "기록"} 보이기`}
                onChange={(v) => s && quick({ monthToggles: { ...s.monthToggles, [k]: v } })} />
              <span>{k === "tasks" ? "작업" : k === "events" ? "일정" : "기록"}</span>
            </span>
          ))}
        </span>
      </div>
      <div className="st-row">
        <label className="st-label" htmlFor="st-start-page">시작 화면</label>
        <select id="st-start-page" className="field" disabled={off} value={s?.startPage ?? "day"}
          onChange={(e) => quick({ startPage: e.target.value as StartPage })}>
          <option value="day">오늘 (DAY)</option>
          <option value="week">이번 주 (WEEK)</option>
          <option value="month">이번 달 (MONTH)</option>
          <option value="compass">주간 기준</option>
          <option value="major">주요업무</option>
          <option value="goals">목표설정</option>
          <option value="mission">원칙</option>
          <option value="records">기록</option>
          <option value="projects">프로젝트</option>
          <option value="wiki">위키</option>
        </select>
        <span className="hint">처음 열 때 이동할 화면</span>
      </div>
      <div className="st-row">
        <span className="st-label">주 시작 요일</span>
        <SegmentedControl size="sm" label="주 시작 요일" value={String(s?.weekStartsOn ?? 0)} onChange={(v) => quick({ weekStartsOn: v === "1" ? 1 : 0 })}>
          <SegmentedControlItem value="0" label="일요일" />
          <SegmentedControlItem value="1" label="월요일" />
        </SegmentedControl>
        <span className="hint">주간·월간·미니 달력에 적용</span>
      </div>
      <div className="st-row">
        <span className="st-label">사이드바</span>
        <span>접어 두기</span>
        <Switch on={sidebar} label="사이드바 접어 두기" onChange={setSidebar} />
      </div>
      {err ? <p className="error-text" role="alert">{err}</p> : msg ? <p className="hint" role="status">{msg}</p> : null}
    </form>
  );
}

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

type ExportDump = {
  exportedAt: string;
  workspace: string;
  tasks?: Record<string, unknown>[];
  events?: Record<string, unknown>[];
  records?: Record<string, unknown>[];
};

function ExportPrintCard({ ws }: { ws: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; err: boolean } | null>(null);

  const exportJson = async () => {
    setBusy(true); setMsg(null);
    try {
      const data = await api<ExportDump>(`/w/${ws}/export`);
      const day = new Date().toISOString().slice(0, 10);
      downloadBlob(`accord-${ws}-${day}.json`, JSON.stringify(data, null, 2), "application/json;charset=utf-8");
      setMsg({ text: "JSON 파일로 내려받았어요.", err: false });
    } catch {
      setMsg({ text: "내보내지 못했어요.", err: true });
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = async () => {
    setBusy(true); setMsg(null);
    try {
      const data = await api<ExportDump>(`/w/${ws}/export`);
      const rows: string[] = [["종류", "제목", "상태", "우선순위", "날짜/시작", "끝", "장소", "반복", "위임", "이월"].join(",")];
      for (const t of data.tasks ?? []) {
        rows.push(["업무", t.title, t.status, t.priority_letter, t.planned_on ?? t.due_on, "", "", t.recurrence, t.delegated_to, t.carry_count].map(csvCell).join(","));
      }
      for (const e of data.events ?? []) {
        rows.push(["일정", e.title, "", "", e.starts_at, e.ends_at, e.location, e.recurrence, "", ""].map(csvCell).join(","));
      }
      for (const r of data.records ?? []) {
        rows.push(["기록", r.title, r.category, "", r.recorded_on, "", r.location, "", "", ""].map(csvCell).join(","));
      }
      const day = new Date().toISOString().slice(0, 10);
      downloadBlob(`accord-${ws}-${day}.csv`, `\uFEFF${rows.join("\r\n")}`, "text/csv;charset=utf-8");
      setMsg({ text: "CSV 파일로 내려받았어요.", err: false });
    } catch {
      setMsg({ text: "CSV로 내보내지 못했어요.", err: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div id="st-export" className="st-card">
      <h3 className="st-h3">데이터 내보내기 · 인쇄</h3>
      <div className="st-row">
        <span className="st-label">백업 · 이동</span>
        <HStack gap={1.5}>
          <Button type="button" variant="secondary" size="sm" isDisabled={busy} label="JSON 전체 내보내기" onClick={() => void exportJson()} />
          <Button type="button" variant="secondary" size="sm" isDisabled={busy} label="CSV 내보내기" onClick={() => void exportCsv()} />
          <Button type="button" variant="ghost" size="sm" label="인쇄 / PDF" onClick={() => window.print()} />
        </HStack>
      </div>
      {msg ? <p className={msg.err ? "error-text" : "hint"} role={msg.err ? "alert" : "status"}>{msg.text}</p> : (
        <p className="hint" style={{ marginTop: 0 }}>역할·가치·원칙·목표·주간 기준·업무·일정·기록을 한 번에 내려받습니다.</p>
      )}
    </div>
  );
}
