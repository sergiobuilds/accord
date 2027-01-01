import { useLayoutEffect } from "react";
import { loginDestination, privateScopeChanged } from "./lib/privacy";
import { createRootRoute, createRoute, createRouter, lazyRouteComponent, Navigate, Outlet, redirect, useLocation, useParams } from "@tanstack/react-router";
import { AppShell } from "./components/AppShell";
import { isDate, todayKst } from "./lib/dates";
import { useSettings } from "./lib/q-settings";
import { useMe, useWorkspaces } from "./lib/queries";
import { ApiError } from "./lib/api";
import { Unreachable } from "./components/Unreachable";
import { lastWorkspaceKey, pickHomeWorkspace } from "./lib/types";
import { DayPage } from "./pages/Day";
import { LoginPage } from "./pages/Login";
import { WeekPage } from "./pages/Week";
// DAY·WEEK는 첫 화면이라 바로 싣고, 나머지 플래너 장은 열 때 불러온다.

let documentOwner: string | undefined;
let documentWorkspace: string | undefined;

function RootPage() {
  const pathname = useLocation({ select: (l) => l.pathname });
  return /^\/login\/?$/.test(pathname) ? <Outlet /> : <PrivatePage pathname={pathname} />;
}

function PrivatePage({ pathname }: { pathname: string }) {
  const me = useMe();
  const owner = me.data?.id;
  const workspace = /^\/w\/([^/]+)/.exec(pathname)?.[1];
  const changed = privateScopeChanged(documentOwner, owner, documentWorkspace, workspace);
  useLayoutEffect(() => {
    if (changed) window.location.reload();
    else if (owner) {
      documentOwner = owner;
      if (workspace) documentWorkspace = workspace;
    }
  }, [owner, workspace, changed]);
  if (changed) return null;
  if (me.error instanceof ApiError && me.error.status === 401) {
    const next = loginDestination(location.pathname + location.search + location.hash);
    return <Navigate to="/login" search={next === "/" ? {} : { next }} replace />;
  }
  if (me.error) return <Unreachable onRetry={() => void me.refetch()} />;
  return owner ? <Outlet /> : <div className="shell" aria-busy="true" />;
}

const rootRoute = createRootRoute({ component: RootPage });

/** 첫 화면: 마지막으로 연 워크스페이스(없으면 개인 워크스페이스)의 오늘. 로그인 전이면 AppShell이 로그인으로 보낸다. */
function Home() {
  const owner = useMe().data?.id;
  const settings = useSettings();
  const { data, error, refetch } = useWorkspaces();
  if (error instanceof ApiError && error.status === 401) return <Navigate to="/login" search={{}} />;
  if (error) return <Unreachable onRetry={() => void refetch()} />;
  if (!data || !owner) return null;
  let last: string | null = null;
  try { last = localStorage.getItem(lastWorkspaceKey(owner)); } catch { /* 저장소를 못 쓰면 기본 순서를 따른다 */ }
  const ws = pickHomeWorkspace(data, last);
  if (!ws) return <div className="empty">열 수 있는 워크스페이스가 없어요.</div>;
  const sp = settings.data?.startPage ?? "day";
  const today = todayKst();
  if (sp === "week") return <Navigate to="/w/$ws/week/$date" params={{ ws: ws.slug, date: today }} />;
  if (sp === "month") return <Navigate to="/w/$ws/month/$date" params={{ ws: ws.slug, date: today }} />;
  if (sp === "compass") return <Navigate to="/w/$ws/compass/$date" params={{ ws: ws.slug, date: today }} />;
  if (sp === "major") return <Navigate to="/w/$ws/major" params={{ ws: ws.slug }} />;
  if (sp === "goals") return <Navigate to="/w/$ws/goals" params={{ ws: ws.slug }} />;
  if (sp === "mission") return <Navigate to="/w/$ws/mission" params={{ ws: ws.slug }} />;
  if (sp === "records") return <Navigate to="/w/$ws/records" params={{ ws: ws.slug }} />;
  if (sp === "projects") return <Navigate to="/w/$ws/projects" params={{ ws: ws.slug }} />;
  if (sp === "wiki") return <Navigate to="/w/$ws/wiki" params={{ ws: ws.slug }} search={{}} />;
  return <Navigate to="/w/$ws/day/$date" params={{ ws: ws.slug, date: today }} />;
}

const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/", component: Home });
const loginRoute = createRoute({
  getParentRoute: () => rootRoute, path: "/login", component: LoginPage,
  validateSearch: (s: Record<string, unknown>): { next?: string } => ({ next: typeof s.next === "string" ? s.next : undefined }),
});
const wsRoute = createRoute({ getParentRoute: () => rootRoute, path: "/w/$ws", component: AppShell });

const dayIndex = createRoute({
  getParentRoute: () => wsRoute, path: "/day",
  beforeLoad: ({ params }) => { throw redirect({ to: "/w/$ws/day/$date", params: { ws: params.ws, date: todayKst() } }); },
});
const dayRoute = createRoute({
  getParentRoute: () => wsRoute, path: "/day/$date",
  beforeLoad: ({ params }) => { if (!isDate(params.date)) throw redirect({ to: "/w/$ws/day/$date", params: { ws: params.ws, date: todayKst() } }); },
  component: DayPage,
});
const weekIndex = createRoute({
  getParentRoute: () => wsRoute, path: "/week",
  beforeLoad: ({ params }) => { throw redirect({ to: "/w/$ws/week/$date", params: { ws: params.ws, date: todayKst() } }); },
});
const weekRoute = createRoute({
  getParentRoute: () => wsRoute, path: "/week/$date",
  beforeLoad: ({ params }) => { if (!isDate(params.date)) throw redirect({ to: "/w/$ws/week/$date", params: { ws: params.ws, date: todayKst() } }); },
  component: WeekPage,
});
const monthIndex = createRoute({
  getParentRoute: () => wsRoute, path: "/month",
  beforeLoad: ({ params }) => { throw redirect({ to: "/w/$ws/month/$date", params: { ws: params.ws, date: todayKst() } }); },
});
const monthRoute = createRoute({
  getParentRoute: () => wsRoute, path: "/month/$date",
  beforeLoad: ({ params }) => { if (!isDate(params.date)) throw redirect({ to: "/w/$ws/month/$date", params: { ws: params.ws, date: todayKst() } }); },
  component: lazyRouteComponent(() => import("./pages/Month"), "MonthPage"),
});
const str = (v: unknown) => (typeof v === "string" ? v : undefined);
const missionRoute = createRoute({
  getParentRoute: () => wsRoute, path: "/mission", component: lazyRouteComponent(() => import("./pages/Mission"), "MissionPage"),
  validateSearch: (s: Record<string, unknown>): { tab?: "mission" | "values" | "roles" | "notes" } => {
    const t = str(s.tab);
    return { tab: t === "values" || t === "roles" || t === "notes" || t === "mission" ? t : undefined };
  },
});
const goalsRoute = createRoute({
  getParentRoute: () => wsRoute, path: "/goals", component: lazyRouteComponent(() => import("./pages/Goals"), "GoalsPage"),
  validateSearch: (s: Record<string, unknown>): { status?: string; id?: string } => ({ status: str(s.status), id: str(s.id) }),
});
const majorRoute = createRoute({
  getParentRoute: () => wsRoute, path: "/major", component: lazyRouteComponent(() => import("./pages/Major"), "MajorPage"),
  validateSearch: (s: Record<string, unknown>): { tab?: string; week?: string } => ({ tab: str(s.tab), week: isDate(str(s.week)) ? str(s.week) : undefined }),
});
/** 주간 계획 주소를 고쳐 보낼 때 계획·돌아보기 선택은 남긴다. */
const modeOf = (s: unknown): { mode?: "plan" | "review" } => {
  const m = (s as { mode?: unknown } | undefined)?.mode;
  return m === "review" || m === "plan" ? { mode: m } : {};
};
const compassIndex = createRoute({
  getParentRoute: () => wsRoute, path: "/compass",
  beforeLoad: ({ params, search }) => { throw redirect({ to: "/w/$ws/compass/$date", params: { ws: params.ws, date: todayKst() }, search: modeOf(search) }); },
});
const compassRoute = createRoute({
  getParentRoute: () => wsRoute, path: "/compass/$date", component: lazyRouteComponent(() => import("./pages/Compass"), "CompassPage"),
  beforeLoad: ({ params, search }) => { if (!isDate(params.date)) throw redirect({ to: "/w/$ws/compass/$date", params: { ws: params.ws, date: todayKst() }, search: modeOf(search) }); },
  validateSearch: (s: Record<string, unknown>): { mode?: "plan" | "review" } => ({ mode: s.mode === "review" ? "review" : s.mode === "plan" ? "plan" : undefined }),
});
const recordsRoute = createRoute({
  getParentRoute: () => wsRoute, path: "/records", component: lazyRouteComponent(() => import("./pages/Records"), "RecordsPage"),
  validateSearch: (s: Record<string, unknown>): { group?: string; date?: string; id?: string; q?: string } => ({
    group: typeof s.group === "string" ? s.group : undefined,
    q: typeof s.q === "string" && s.q.trim() ? s.q : undefined,
    date: typeof s.date === "string" && isDate(s.date) ? s.date : undefined,
    id: typeof s.id === "string" ? s.id : undefined,
  }),
});
const inboxRoute = createRoute({ getParentRoute: () => wsRoute, path: "/records/inbox", component: lazyRouteComponent(() => import("./pages/BrainDump"), "BrainDumpPage") });

type Sp = Record<string, unknown>;
const projectsRoute = createRoute({
  getParentRoute: () => wsRoute, path: "/projects", component: lazyRouteComponent(() => import("./pages/work/ProjectTree"), "ProjectTreePage"),
  validateSearch: (s: Sp): { id?: string; q?: string } => ({ id: str(s.id), q: str(s.q) }),
});
export type ProjectView = "board" | "list" | "backlog" | "calendar" | "gantt" | "wiki" | "activity" | "settings";
const VIEWS: ProjectView[] = ["board", "list", "backlog", "calendar", "gantt", "wiki", "activity", "settings"];
const projectRoute = createRoute({
  getParentRoute: () => wsRoute, path: "/projects/$id", component: lazyRouteComponent(() => import("./pages/work/Project"), "ProjectPage"),
  validateSearch: (s: Sp): { view?: ProjectView; task?: string; from?: string } => ({
    view: VIEWS.includes(s.view as ProjectView) ? (s.view as ProjectView) : undefined, task: str(s.task), from: isDate(str(s.from)) ? str(s.from) : undefined,
  }),
});
const taskRoute = createRoute({ getParentRoute: () => wsRoute, path: "/tasks/$id", component: lazyRouteComponent(() => import("./pages/work/TaskPage"), "TaskPage") });
const settingsRoute = createRoute({
  getParentRoute: () => wsRoute, path: "/settings", component: lazyRouteComponent(() => import("./pages/work/Settings"), "SettingsPage"),
  validateSearch: (s: Sp): { section?: string } => ({ section: str(s.section) }),
});
const wikiRoute = createRoute({
  getParentRoute: () => wsRoute, path: "/wiki", component: lazyRouteComponent(() => import("./pages/Wiki"), "WikiPage"),
  validateSearch: (s: Sp): { note?: string; find?: string } => ({ note: str(s.note), find: str(s.find) }),
});
const workRoutes = [projectsRoute, projectRoute, taskRoute, wikiRoute, settingsRoute];

const wsIndex = createRoute({
  getParentRoute: () => wsRoute, path: "/",
  component: function WsIndex() {
    const { ws } = useParams({ from: "/w/$ws/" });
    return <Navigate to="/w/$ws/day/$date" params={{ ws, date: todayKst() }} />;
  },
});

function NotFound() {
  return (
    <div className="empty" role="alert" style={{ margin: "48px auto", maxWidth: 420, display: "flex", flexDirection: "column", gap: 12, alignItems: "center" }}>
      <b>찾는 화면이 없어요.</b>
      <span>주소가 바뀌었거나 지운 항목일 수 있어요.</span>
      <a className="btn" href="/">오늘로 가기</a>
    </div>
  );
}

export const router = createRouter({
  // 링크에 마우스를 올리면 그 장의 코드를 미리 불러, 늦게 싣는 장도 누르자마자 열린다.
  defaultPreload: "intent",
  defaultNotFoundComponent: NotFound,
  routeTree: rootRoute.addChildren([
    indexRoute,
    loginRoute,
    wsRoute.addChildren([wsIndex, dayIndex, dayRoute, weekIndex, weekRoute, monthIndex, monthRoute, missionRoute, goalsRoute, majorRoute, compassIndex, compassRoute, recordsRoute, inboxRoute, ...workRoutes]),
  ]),
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
