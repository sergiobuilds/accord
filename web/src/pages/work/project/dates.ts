// 달력·간트 막대를 옮길 때 작업 version을 찾아 PATCH한다(막대 응답에는 version이 없다).
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../../../lib/api";
import { useCall, type Board } from "../../../lib/q-projects";

export function useDatePatch(ws: string, projectId: string) {
  const qc = useQueryClient();
  const call = useCall(ws);
  return async (taskId: string, dates: { startOn?: string | null; dueOn?: string | null }) => {
    let version: number | undefined;
    for (const [, b] of qc.getQueriesData<Board>({ queryKey: ["w", ws, "project", projectId, "board"] })) {
      const t = b?.stages.flatMap((s) => s.tasks).find((x) => x.id === taskId);
      if (t) { version = t.version; break; }
    }
    if (version === undefined) {
      try { version = (await api<{ version: number }>(`/w/${ws}/tasks/${taskId}`)).version; } catch { /* 아래 PATCH가 오류를 알린다 */ }
    }
    try { await call.mutateAsync({ method: "PATCH", path: `/tasks/${taskId}`, body: { version, ...dates } }); } catch { /* 알림은 useCall */ }
  };
}
