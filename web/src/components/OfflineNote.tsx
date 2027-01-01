import { onlineManager, useMutationState } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

/** 인터넷이 끊기면 바꾼 것은 기다렸다가 다시 연결될 때 저장된다(react-query가 멈춰 둔다).
 *  그동안 아무 표시가 없으면 적은 것이 사라진 것처럼 보여서(새 세션 6차), 끊긴 동안 아래에 알린다. */
export function OfflineNote() {
  const online = useSyncExternalStore((cb) => onlineManager.subscribe(cb), () => onlineManager.isOnline());
  const waiting = useMutationState({ filters: { status: "pending" }, select: (m) => m.state.isPaused }).filter(Boolean).length;
  if (online) return null;
  return (
    <div className="offline-note" role="status">
      인터넷이 끊겼어요. {waiting ? `바꾼 것 ${waiting}개는 다시 연결되면 저장해요.` : "다시 연결되면 바꾼 것을 저장해요."} 이 창을 닫지 말아 주세요.
    </div>
  );
}
