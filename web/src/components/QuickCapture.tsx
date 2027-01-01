import { SharedWriteNotice } from "./SharedWriteNotice";
import { useEffect, useRef, useState } from "react";
import { useCapture } from "../lib/queries";
import { captureLines } from "../lib/capture";
import { useFocusTrap } from "../lib/focusTrap";

/** 받은함 한 항목의 글자 수 상한(서버와 같다). */
const CAPTURE_MAX = 4000;

/** ⌘J 적기. 정리는 나중에, 일단 미결함에 넣는다. */
export function QuickCapture({ ws, open, onClose }: { ws: string; open: boolean; onClose: () => void }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const capture = useCapture(ws);
  const ref = useRef<HTMLTextAreaElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // 닫으면 열기 전에 있던 곳으로 초점을 돌려준다.
  useFocusTrap(box, open);
  // 다른 워크스페이스로 옮기면 그쪽 미결함에 잘못 들어가지 않게 비운다.
  useEffect(() => setText(""), [ws]);
  useEffect(() => {
    // 닫았다 다시 열면 저장하지 않은 글이 그대로 있다(Esc로 닫아도 잃지 않게). 저장하면 비운다.
    if (open) {
      if (!inFlight.current) capture.reset();
      setTimeout(() => ref.current?.focus(), 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  if (!open) return null;
  const lines = captureLines(text);
  const tooLong = lines.some((l) => l.length > CAPTURE_MAX);
  const canSave = lines.length > 0 && !tooLong && !saving;
  const save = async () => {
    // 버튼이 비활성화되기 전에 Enter와 클릭이 겹쳐도 한 묶음만 보낸다.
    if (!canSave || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    let saved = 0;
    try {
      for (const line of lines) {
        await capture.mutateAsync(line);
        saved++;
      }
    } catch {
      setText(lines.slice(saved).join("\n"));
      return;
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
    setText("");
    onClose();
  };
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} className="dialog" role="dialog" aria-modal="true" aria-label="적기">
        <h2>떠오르는 대로 적기</h2>
        <SharedWriteNotice ws={ws} content="미결함 내용을" />
        <textarea ref={ref} className="field" rows={3} value={text} readOnly={saving} placeholder="한 줄에 하나씩 적어요. 정리는 나중에 미결함에서 해요."
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void save(); }
          }} />
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span className="hint">Enter 저장 · Shift+Enter 줄바꿈 · Esc 닫기</span>
          {tooLong ? <span className="error-text" role="alert">한 줄이 너무 길어요. {CAPTURE_MAX.toLocaleString()}자까지 적을 수 있어요.</span> : capture.isError ? <span className="error-text">저장하지 못했어요. 다시 시도해 주세요.</span> : null}
          <button className="btn btn-primary" style={{ marginLeft: "auto" }} onClick={() => void save()} disabled={!canSave}>{lines.length > 1 ? `${lines.length}개 미결함에 넣기` : "미결함에 넣기"}</button>
        </div>
      </div>
    </div>
  );
}
