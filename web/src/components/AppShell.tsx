import { Outlet, useLocation, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell as AstryxAppShell } from "@astryxdesign/core/AppShell";
import { Button } from "@astryxdesign/core/Button";
import { Drawer } from "@astryxdesign/core/Drawer";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { addDays, isDate, todayKst, weekStart } from "../lib/dates";
import { LS_SIDEBAR, useSettings, useShellPref } from "../lib/q-settings";
import { useMe, useWorkspaces } from "../lib/queries";
import { useLockWorkspace } from "../lib/q-workspace-admin";
import { getTheme, setTheme } from "../lib/theme";
import { lastWorkspaceKey } from "../lib/types";
import { useNarrow } from "../lib/useNarrow";
import { CompassSide } from "../pages/Compass";
import { CommandSearch } from "./CommandSearch";
import { OfflineNote } from "./OfflineNote";
import { PlannerTabs, type PlannerTab } from "./PlannerTabs";
import { QuickCapture } from "./QuickCapture";
import { SharedWriteNotice } from "./SharedWriteNotice";
import { Sidebar, type Section } from "./Sidebar";
import { Unreachable } from "./Unreachable";

const PLANNER: PlannerTab[] = ["day", "week", "month", "compass", "major", "goals", "mission", "records"];
const LS_COMPASS_BOOKMARK = "accord.compassBookmark";

function readCompassBookmark(): boolean {
  if (typeof window !== "undefined" && window.innerWidth < 1100) return false;
  try {
    return localStorage.getItem(LS_COMPASS_BOOKMARK) === "1";
  } catch {
    return false;
  }
}

/** Meta Astryx 공식 AppShell + SideNav + MobileNav 공통 틀. */
export function AppShell() {
  const { ws } = useParams({ from: "/w/$ws" });
  const { pathname } = useLocation();
  const me = useMe();
  const workspaces = useWorkspaces();
  const lockWs = useLockWorkspace(ws);
  const [collapsed, setCollapsed] = useShellPref("sidebarCollapsed", LS_SIDEBAR);
  const settings = useSettings();
  const [capture, setCapture] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const narrowCompass = useNarrow("(max-width: 1100px)");
  const [compassOpen, setCompassOpen] = useState<boolean>(readCompassBookmark);
  const [compassWeekOverride, setCompassWeekOverride] = useState<string | null>(null);

  useEffect(() => { setCapture(false); setSearchOpen(false); }, [pathname]);

  const segs = pathname.split("/");
  const seg = segs[3] ?? "day";
  const tab = PLANNER.includes(seg as PlannerTab) ? (seg as PlannerTab) : null;
  const isCalendarTab = tab === "day" || tab === "week" || tab === "month";
  const routeDate = segs[4] && isDate(segs[4]) ? segs[4] : todayKst();
  const baseCompassStart = weekStart(routeDate, 0);
  const compassStart = compassWeekOverride ?? baseCompassStart;

  useEffect(() => { setCompassWeekOverride(null); }, [baseCompassStart]);

  const toggleCompass = () => {
    setCompassOpen((prev) => {
      const next = !prev;
      if (!narrowCompass) {
        try { localStorage.setItem(LS_COMPASS_BOOKMARK, next ? "1" : "0"); } catch { /* ignore */ }
      }
      return next;
    });
  };

  const thisWeek = weekStart(todayKst(), 0);
  const compassRel = compassStart === thisWeek
    ? "이번 주"
    : compassStart === addDays(thisWeek, -7)
      ? "지난주"
      : compassStart === addDays(thisWeek, 7)
        ? "다음 주"
        : "";

  const section: Section = tab ? "planner" : (seg as Section);
  const current = workspaces.data?.find((w) => w.slug === ws);
  const openSlug = current && !current.locked ? current.slug : null;

  useEffect(() => {
    if (openSlug && me.data) {
      try { localStorage.setItem(lastWorkspaceKey(me.data.id), openSlug); } catch { /* ignore */ }
    }
  }, [openSlug, me.data]);

  const savedTheme = settings.data && settings.data.version > 0 ? settings.data.theme : null;
  useEffect(() => {
    if (savedTheme && savedTheme !== getTheme()) setTheme(savedTheme);
  }, [savedTheme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") { e.preventDefault(); setSearchOpen(false); setCapture(true); }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setCapture(false); setSearchOpen((o) => !o); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (workspaces.error) return <Unreachable onRetry={() => void workspaces.refetch()} />;
  if (workspaces.isPending) return <div className="accord-shell-loading" aria-busy="true" />;

  let body = <Outlet />;
  if (!current) {
    body = (
      <div style={{ padding: "64px 24px" }}>
        <EmptyState isCompact title="이 워크스페이스는 없거나 열 수 없어요" />
      </div>
    );
  } else if (current.locked) {
    body = (
      <div style={{ padding: "64px 24px" }}>
        <EmptyState
          isCompact
          title={`${current.name} 워크스페이스는 잠겨 있어요`}
          description="잠금이 풀리면 이 공간의 자료를 열 수 있어요."
          actions={
            current.role === "owner" ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                isLoading={lockWs.isPending}
                label={lockWs.isPending ? "푸는 중…" : "잠금 풀기"}
                onClick={() => lockWs.mutate(false)}
              />
            ) : undefined
          }
        />
      </div>
    );
  }

  const showCompassBookmark = isCalendarTab && !!current && !current.locked;
  const compassNode = showCompassBookmark ? (
    <CompassSide
      ws={ws}
      start={compassStart}
      rel={compassRel}
      mode="plan"
      embedded
      onClose={() => {
        setCompassOpen(false);
        if (!narrowCompass) {
          try { localStorage.setItem(LS_COMPASS_BOOKMARK, "0"); } catch { /* ignore */ }
        }
      }}
      onWeek={(d) => setCompassWeekOverride(weekStart(d, 0))}
    />
  ) : null;

  return (
    <>
      <AstryxAppShell
        height="fill"
        variant="elevated"
        contentPadding={0}
        sideNav={
          <Sidebar
            ws={ws}
            active={section}
            collapsed={collapsed}
            onToggle={setCollapsed}
          />
        }
      >
        <div className="accord-main-frame shell">
          <div className="panel accord-main-panel">
            {tab && current && !current.locked ? (
              <PlannerTabs
                ws={ws}
                active={tab}
                compassOpen={compassOpen}
                onToggleCompass={showCompassBookmark ? toggleCompass : undefined}
              />
            ) : null}
            {tab && openSlug ? <SharedWriteNotice ws={ws} content="플래너·일정·기록을" /> : null}
            <div className="accord-planner-body">
              {showCompassBookmark && compassOpen && !narrowCompass ? (
                <aside className="accord-compass-dock" aria-label="주간 기준 책갈피">
                  {compassNode}
                </aside>
              ) : null}
              <div className="panel-scroll">{body}</div>
            </div>
          </div>
        </div>
      </AstryxAppShell>
      {showCompassBookmark && narrowCompass ? (
        <Drawer
          isOpen={compassOpen}
          onOpenChange={setCompassOpen}
          side="start"
          width={280}
          padding={0}
          label="주간 기준"
        >
          <div className="accord-compass-drawer">{compassNode}</div>
        </Drawer>
      ) : null}
      {current && !current.locked ? <QuickCapture ws={ws} open={capture} onClose={() => setCapture(false)} /> : null}
      {current && !current.locked ? <CommandSearch ws={ws} open={searchOpen} onClose={() => setSearchOpen(false)} /> : null}
      <OfflineNote />
    </>
  );
}
