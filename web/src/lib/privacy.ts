import type { Workspace } from "./types";

/** The browser origin is shared by all accounts. Legacy unowned drafts cannot be attributed safely. */
export function privateStorageKey(kind: "mission", userId: string, workspace: string, ...parts: string[]): string {
  return "accord.private." + JSON.stringify([kind, userId, workspace, ...parts]);
}

export function privateScopeChanged(previousOwner?: string, owner?: string, previousWorkspace?: string, workspace?: string) {
  return Boolean(previousOwner && owner && previousOwner !== owner)
    || Boolean(previousWorkspace && workspace && previousWorkspace !== workspace);
}

const SESSION_CHANGE = "accord.sessionChange";

export function announceSessionChange() {
  try { localStorage.setItem(SESSION_CHANGE, JSON.stringify([Date.now(), Math.random()])); }
  catch { /* Storage can be disabled. Identity is also rechecked on window focus. */ }
}

const OAUTH_PENDING = "accord.oauthPending";

/** Accept only product routes after the browser has normalized the path. */
export function loginDestination(next?: string | null): string {
  if (!next?.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/";
  try {
    const url = new URL(next, location.origin);
    if (url.origin === location.origin && /^\/w\/[^/]+(?:\/|$)/.test(url.pathname)) {
      return url.pathname + url.search + url.hash;
    }
  } catch { /* Malformed route; open the home page. */ }
  return "/";
}

export function markOAuthStart(next: string) {
  try { sessionStorage.setItem(OAUTH_PENDING, loginDestination(next)); }
  catch { /* OAuth still returns to the home page. */ }
}

/** The server returns to / on success and /login?error=... on failure. */
export function finishOAuthReturn(): string | null {
  let saved: string | null;
  try {
    saved = sessionStorage.getItem(OAUTH_PENDING);
    sessionStorage.removeItem(OAUTH_PENDING);
  } catch { return null; }
  if (saved === null) return null;
  const next = loginDestination(saved);
  if (location.pathname === "/") {
    announceSessionChange();
    return next === "/" ? null : next;
  }
  const params = new URLSearchParams(location.search);
  if (location.pathname === "/login" && params.has("error") && next !== "/") {
    params.set("next", next);
    return "/login?" + params;
  }
  return null;
}

export function watchSessionChange() {
  window.addEventListener("storage", (event) => {
    if (event.key === SESSION_CHANGE) location.reload();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) location.reload();
  });
}

export function sharedWriteAudience(space: Pick<Workspace, "name" | "kind" | "locked"> | undefined, content: string) {
  if (!space || space.locked || space.kind !== "team") return null;
  return `「${space.name}」의 모든 구성원이 여기에 저장한 ${content} 볼 수 있어요.`;
}
