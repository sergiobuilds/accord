// 워크스페이스 이름 바꾸기·초대·구성원. 서버: server/auth_ws.blood
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./api";

export interface Invite { id: string; email: string; role: "owner" | "member"; createdAt: string }

/** 서버 오류 문구가 한국어면 그대로, 아니면 대신 쓸 말. */
export function adminError(e: unknown, fallback: string): string {
  if (e instanceof ApiError && /[가-힣]/.test(e.message)) return e.message;
  return fallback;
}

import type { Me, Workspace } from "./types";

export function useRenameWorkspace(ws: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api<Workspace>(`/w/${ws}`, { method: "PATCH", body: JSON.stringify({ name }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["workspaces"] }),
  });
}

export function useLockWorkspace(ws: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (locked: boolean) => api<Workspace>(`/w/${ws}`, { method: "PATCH", body: JSON.stringify({ locked }) }),
    onSuccess: (_data, locked) => {
      if (locked) qc.removeQueries({ queryKey: ["w", ws] });
      void qc.invalidateQueries({ queryKey: ["workspaces"] });
      if (!locked) void qc.invalidateQueries({ queryKey: ["w", ws] });
    },
  });
}

export function useCreateWorkspace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api<Workspace>("/workspaces", { method: "POST", body: JSON.stringify({ name }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["workspaces"] }),
  });
}

export function useUpdateMe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (displayName: string) => api<Me>("/me", { method: "PATCH", body: JSON.stringify({ displayName }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["me"] }),
  });
}

export function useChangePassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { currentPassword?: string; newPassword: string }) =>
      api<void>("/auth/password", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["me"] }),
  });
}

export function useInvites(ws: string, enabled: boolean) {
  return useQuery({ queryKey: ["w", ws, "invites"], queryFn: () => api<Invite[]>(`/w/${ws}/invites`), enabled });
}

function useRefreshMembers(ws: string) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["w", ws, "invites"] });
    void qc.invalidateQueries({ queryKey: ["w", ws, "members"] });
  };
}

export function useInvite(ws: string) {
  const refresh = useRefreshMembers(ws);
  return useMutation({
    mutationFn: (v: { email: string; role: "owner" | "member" }) =>
      api<{ status: "invited" | "added" | "already" }>(`/w/${ws}/invites`, { method: "POST", body: JSON.stringify(v) }),
    onSuccess: refresh,
  });
}

export function useRevokeInvite(ws: string) {
  const refresh = useRefreshMembers(ws);
  return useMutation({ mutationFn: (id: string) => api(`/w/${ws}/invites/${id}`, { method: "DELETE" }), onSuccess: refresh });
}

export function useSetRole(ws: string) {
  const refresh = useRefreshMembers(ws);
  return useMutation({
    mutationFn: (v: { userId: string; role: "owner" | "member" }) =>
      api(`/w/${ws}/members/${v.userId}`, { method: "PATCH", body: JSON.stringify({ role: v.role }) }),
    onSuccess: refresh,
  });
}

export function useRemoveMember(ws: string) {
  const qc = useQueryClient();
  const refresh = useRefreshMembers(ws);
  return useMutation({
    mutationFn: (userId: string) => api(`/w/${ws}/members/${userId}`, { method: "DELETE" }),
    onSuccess: () => { refresh(); void qc.invalidateQueries({ queryKey: ["workspaces"] }); },
  });
}
