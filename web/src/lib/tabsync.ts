/**
 * 같은 브라우저의 다른 탭에 「바뀌었어요」를 알린다(BroadcastChannel). 받은 탭은 보고 있는 목록을 다시 불러온다.
 * 한 탭에서 작업을 더해도 다른 탭은 새로 고칠 때까지 몰랐던 것. 실시간 동기화가 아니라 같은 브라우저 안 탭끼리만이다.
 */
const channel: BroadcastChannel | null = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("accord-changes");

export function announceChange() {
  channel?.postMessage("changed");
}

export function onOtherTabChange(fn: () => void): () => void {
  if (!channel) return () => {};
  let t: ReturnType<typeof setTimeout> | undefined;
  const h = () => { clearTimeout(t); t = setTimeout(fn, 300); };
  channel.addEventListener("message", h);
  return () => { clearTimeout(t); channel.removeEventListener("message", h); };
}
