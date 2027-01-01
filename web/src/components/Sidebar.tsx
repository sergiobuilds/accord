import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { IconButton } from "@astryxdesign/core/IconButton";
import {
  SideNav,
  SideNavHeading,
  SideNavItem,
  SideNavSection,
} from "@astryxdesign/core/SideNav";
import { LogoMark } from "./Logo";
import { Icon, type IconName } from "./Icon";
import { useDreamProposals } from "../lib/q-wiki";
import { useMe, useWorkspaces } from "../lib/queries";
import { adminError, useCreateWorkspace } from "../lib/q-workspace-admin";
import { announceSessionChange } from "../lib/privacy";
import { api, ApiError } from "../lib/api";
import {
  setAstryxThemeSlug,
  setTheme,
  useAstryxThemeSlug,
  useResolvedTheme,
} from "../lib/theme";
import { setLang, useLang } from "../lib/i18n";

export type Section = "planner" | "projects" | "wiki" | "settings";

type SectionPath =
  | "/w/$ws/day"
  | "/w/$ws/projects"
  | "/w/$ws/wiki"
  | "/w/$ws/settings";

interface NavDef {
  key: Section;
  label: string;
  icon: IconName;
  to: SectionPath;
  count?: number;
}

/** v0.1 출시 범위: 플래너 · 프로젝트 · 위키 3대 핵심 축 + 설정. */
export function Sidebar({
  ws,
  active,
  collapsed,
  onToggle,
}: {
  ws: string;
  active: Section;
  collapsed: boolean;
  onToggle: (next: boolean) => void;
}) {
  const navigate = useNavigate();
  const workspaces = useWorkspaces();
  const me = useMe();
  const createWs = useCreateWorkspace();
  const here = workspaces.data?.find((w) => w.slug === ws);
  const accessible = Boolean(here && !here.locked);
  const proposals = useDreamProposals(ws);
  const pendingApprovals = accessible
    ? (proposals.data ?? []).filter((p) => p.status === "pending").length
    : 0;

  const mode = useResolvedTheme();
  const themeSlug = useAstryxThemeSlug();
  const lang = useLang();
  const [creating, setCreating] = useState(false);
  const [wsName, setWsName] = useState("");
  const [wsErr, setWsErr] = useState<string | null>(null);
  const [logoutFailed, setLogoutFailed] = useState(false);

  const go = (to: SectionPath) => (e: React.MouseEvent) => {
    e.preventDefault();
    void navigate({ to, params: { ws } });
  };

  const renderItem = (item: NavDef) => (
    <SideNavItem
      key={item.key}
      label={item.label}
      href={item.to.replace("$ws", ws)}
      icon={<Icon name={item.icon} size={16} />}
      isSelected={active === item.key}
      onClick={go(item.to)}
      endContent={item.count ? <Badge variant="neutral" label={String(item.count)} /> : undefined}
    />
  );

  const workspaceMenu = (
    <div className="accord-ws-popover">
      <div className="accord-ws-list">
        {workspaces.data?.map((w) => (
          <button
            key={w.id}
            type="button"
            className="accord-ws-row"
            aria-current={w.slug === ws ? "true" : undefined}
            disabled={w.locked && w.role !== "owner"}
            onClick={() => window.location.assign(sameSection(w.slug))}
          >
            <span className="accord-ws-dot">{w.name.slice(0, 1).toUpperCase()}</span>
            <span className="accord-ws-label">{w.name}</span>
            {w.locked ? <span className="hint">잠김</span> : null}
          </button>
        ))}
      </div>
      {creating ? (
        <form
          className="accord-ws-create"
          onSubmit={async (e) => {
            e.preventDefault();
            const n = wsName.trim();
            if (!n) return;
            setWsErr(null);
            try {
              const created = await createWs.mutateAsync(n);
              setWsName("");
              setCreating(false);
              window.location.assign(`/w/${created.slug}/projects`);
            } catch (ex) {
              setWsErr(adminError(ex, "만들지 못했어요."));
            }
          }}
        >
          <input
            className="field"
            autoFocus
            maxLength={40}
            placeholder="새 팀 워크스페이스 이름"
            value={wsName}
            onChange={(e) => setWsName(e.target.value)}
            aria-label="새 워크스페이스 이름"
          />
          {wsErr ? <span className="error-text" role="alert">{wsErr}</span> : null}
          <div className="accord-ws-create-actions">
            <Button type="button" variant="ghost" size="sm" label="취소" onClick={() => { setCreating(false); setWsErr(null); }} />
            <Button type="submit" variant="primary" size="sm" isLoading={createWs.isPending} isDisabled={!wsName.trim()} label="만들기" />
          </div>
        </form>
      ) : (
        <button type="button" className="accord-ws-row" onClick={() => setCreating(true)}>
          + 새 워크스페이스 만들기
        </button>
      )}
      <Divider variant="subtle" />
      <div className="accord-ws-theme-row">
        <span className="hint">테마</span>
        <div className="accord-ws-theme-btns">
          <Button
            type="button"
            variant={themeSlug === "neutral" ? "primary" : "ghost"}
            size="sm"
            label="Neutral"
            onClick={() => setAstryxThemeSlug("neutral")}
          />
          <Button
            type="button"
            variant={themeSlug === "stone" ? "primary" : "ghost"}
            size="sm"
            label="Stone"
            onClick={() => setAstryxThemeSlug("stone")}
          />
        </div>
      </div>
      <div className="accord-ws-theme-row">
        <span className="hint">언어</span>
        <div className="accord-ws-theme-btns">
          <Button
            type="button"
            variant={lang === "ko" ? "primary" : "ghost"}
            size="sm"
            label="한국어"
            onClick={() => setLang("ko")}
          />
          <Button
            type="button"
            variant={lang === "en" ? "primary" : "ghost"}
            size="sm"
            label="EN"
            onClick={() => setLang("en")}
          />
        </div>
      </div>
      <Divider variant="subtle" />
      {me.data ? <div className="accord-ws-who" title={me.data.email}>{me.data.email}</div> : null}
      <button type="button" className="accord-ws-row" onClick={() => void logout().catch(() => setLogoutFailed(true))}>
        로그아웃
      </button>
      {logoutFailed ? <span className="error-text" role="alert">로그아웃에 실패했어요.</span> : null}
    </div>
  );

  return (
    <SideNav
      collapsible={{
        isCollapsed: collapsed,
        onCollapsedChange: onToggle,
        hasButton: true,
        buttonLabel: collapsed ? "사이드바 펼치기" : "사이드바 접기",
      }}
      header={
        <SideNavHeading
          heading="Accord"
          subheading={here?.name ?? ws}
          icon={<LogoMark size={20} />}
          menu={workspaceMenu}
          headerEndContent={
            <IconButton
              size="sm"
              variant="ghost"
              label={mode === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환"}
              icon={<Icon name={mode === "dark" ? "sun" : "moon"} size={15} />}
              onClick={() => setTheme(mode === "dark" ? "light" : "dark")}
            />
          }
        />
      }
      footer={
        <SideNavSection title="설정" isHeaderHidden>
          {renderItem({ key: "settings", label: "설정", icon: "settings", to: "/w/$ws/settings" })}
        </SideNavSection>
      }
    >
      <SideNavSection title="핵심" isHeaderHidden>
        {renderItem({ key: "planner", label: "플래너", icon: "planner", to: "/w/$ws/day" })}
        {renderItem({ key: "projects", label: "프로젝트", icon: "project", to: "/w/$ws/projects" })}
        {renderItem({ key: "wiki", label: "위키", icon: "wiki", to: "/w/$ws/wiki", count: pendingApprovals || undefined })}
      </SideNavSection>
    </SideNav>
  );
}

async function logout() {
  try { await api("/auth/logout", { method: "POST" }); }
  catch (error) { if (!(error instanceof ApiError && error.status === 401)) throw error; }
  announceSessionChange();
  window.location.replace("/login");
}

function sameSection(slug: string): string {
  const [, , , section = "day", second] = window.location.pathname.split("/");
  const dated = ["day", "week", "month", "compass"].includes(section);
  const path = `/w/${slug}/${section === "tasks" ? "projects" : section}${dated && second ? `/${second}` : section === "records" && second === "inbox" ? "/inbox" : ""}`;
  const keep = new URLSearchParams();
  const now = new URLSearchParams(window.location.search);
  for (const k of ["tab", "week", "mode", "section", "view"]) {
    const v = now.get(k);
    if (v) keep.set(k, v);
  }
  if (section === "projects" && second) return `/w/${slug}/projects`;
  const q = keep.toString();
  return q ? `${path}?${q}` : path;
}
