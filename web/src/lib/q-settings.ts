// 사용자 설정·구성원·사이드바 배지. 기준: openspec/specs/human-harness/spec.md.
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, ApiError } from "./api";
import { getTheme } from "./theme";
import type { Member } from "./work";

export const LS_SIDEBAR = "accord.sidebar.collapsed";

function localFlag(key: string) {
  try { return localStorage.getItem(key) === "1"; }
  catch { return false; }
}

export type StartPage = "day" | "week" | "month" | "compass" | "major" | "goals" | "mission" | "records" | "projects" | "wiki";

export interface UserSettings {
  theme: "light" | "dark" | "system";
  sidebarCollapsed: boolean;
  workHours: { days: number[]; start: string; end: string };
  triageTimes: string[];
  monthToggles: { tasks: boolean; events: boolean; records: boolean };
  startPage?: StartPage;
  weekStartsOn?: 0 | 1;
  wikiUrl?: string;
  version: number;
}
export type SettingsPatch = Partial<Omit<UserSettings, "version">>;

export const SETTINGS_KEY = ["x", "settings"] as const;

/** 없는 경로(404)는 null: 설정 서버가 아직 없으면 화면은 로컬 값만 쓴다. */
async function orNull<T>(p: Promise<T>): Promise<T | null> {
  try { return await p; } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 405)) return null;
    throw e;
  }
}

export function useSettings() {
  return useQuery({ queryKey: SETTINGS_KEY, queryFn: () => orNull(api<UserSettings>("/me/settings")), staleTime: 60_000, retry: false });
}

function isSettings(x: unknown): x is UserSettings {
  return !!x && typeof x === "object" && typeof (x as UserSettings).version === "number" && typeof (x as UserSettings).theme === "string";
}

// 저장은 한 줄로 세운다. 연달아 바꿔도 앞 저장이 돌려준 version으로 다음 저장을 보낸다.
let chain: Promise<unknown> = Promise.resolve();

async function put(qc: QueryClient, patch: SettingsPatch): Promise<UserSettings> {
  let cur = qc.getQueryData<UserSettings | null>(SETTINGS_KEY);
  if (cur === undefined) cur = await qc.fetchQuery({ queryKey: SETTINGS_KEY, queryFn: () => orNull(api<UserSettings>("/me/settings")) });
  if (!cur) throw new ApiError(404, "not_found", "settings route missing");
  // 처음 만들 때(version 0)는 이 기기에서 쓰던 값(테마·사이드바)을 함께 올려, 저장한 순간 화면이 바뀌지 않게 한다.
  const seed: SettingsPatch = cur.version === 0
    ? { theme: getTheme(), sidebarCollapsed: localFlag(LS_SIDEBAR) }
    : {};
  const res = await api<unknown>("/me/settings", { method: "PUT", body: JSON.stringify({ version: cur.version, ...seed, ...patch }) });
  if (isSettings(res)) {
    qc.setQueryData(SETTINGS_KEY, res);
    return res;
  }
  const fresh = await qc.fetchQuery({ queryKey: SETTINGS_KEY, queryFn: () => orNull(api<UserSettings>("/me/settings")), staleTime: 0 });
  if (!fresh) throw new ApiError(404, "not_found", "settings route missing");
  return fresh;
}

/** 설정 저장. 화면에는 바로 반영하고(낙관), 실패하면 다시 읽는다. 409면 다시 읽은 뒤 오류를 돌려준다. */
export function useSaveSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: SettingsPatch) => {
      const cur = qc.getQueryData<UserSettings | null>(SETTINGS_KEY);
      if (cur) qc.setQueryData(SETTINGS_KEY, { ...cur, ...patch });
      const run = chain.catch(() => undefined).then(() => put(qc, patch));
      chain = run;
      return run;
    },
    onError: () => { void qc.invalidateQueries({ queryKey: SETTINGS_KEY }); },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["x"] }); void qc.invalidateQueries({ queryKey: ["w"] }); },
  });
}

/**
 * 껍데기 선호(사이드바 접힘). 서버에 행이 있으면(version > 0) 서버 값,
 * 없거나 경로가 없으면 localStorage 값을 쓴다. 바꾸면 둘 다에 적는다.
 */
export function useShellPref(field: "sidebarCollapsed", lsKey: string): [boolean, (v: boolean) => void] {
  const settings = useSettings();
  const save = useSaveSettings();
  const [local, setLocal] = useState(() => localFlag(lsKey));
  const s = settings.data;
  const value = s && s.version > 0 ? s[field] : local;
  const set = (v: boolean) => {
    setLocal(v);
    try { localStorage.setItem(lsKey, v ? "1" : "0"); } catch { /* Keep the in-memory and signed-in preferences. */ }
    if (s) save.mutate({ [field]: v });
  };
  return [value, set];
}

export function useMembers(ws: string) {
  return useQuery({ queryKey: ["w", ws, "members"], queryFn: () => orNull(api<Member[]>(`/w/${ws}/members`)), staleTime: 60_000, retry: false });
}

export interface Features { engine: string; vaultConfigured: boolean }

export function useFeatures() {
  return useQuery({
    queryKey: ["x", "features"],
    queryFn: async () => (await orNull(api<Features>("/features"))) ?? { engine: "blood", vaultConfigured: false },
    staleTime: 60_000,
    retry: false,
  });
}
