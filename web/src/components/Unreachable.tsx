/** 서버에 닿지 못해 첫 자료(내 정보·워크스페이스)를 못 받았을 때. 빈 화면 대신 까닭과 다시 시도를 보인다. */
export function Unreachable({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="empty" role="alert" style={{ margin: "20vh auto 0", maxWidth: 360 }}>
      <b style={{ color: "var(--text-primary)" }}>ACCORD 서버에 닿지 못했어요.</b>
      <p>인터넷 연결을 확인하고 잠시 뒤 다시 해 주세요. 적어 둔 내용은 서버에 남아 있어요.</p>
      <button className="btn" onClick={onRetry}>다시 시도</button>
    </div>
  );
}
