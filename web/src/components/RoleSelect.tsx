import { useState, type CSSProperties } from "react";
import { useWsCall } from "../lib/queries";
import { ROLE_PALETTE } from "../lib/roles";
import type { LifeRole } from "../lib/types";

interface Props {
  ws: string;
  roles?: LifeRole[];
  value: string;
  onChange: (roleId: string) => void;
  style?: CSSProperties;
  className?: string;
  ariaLabel?: string;
}

/** 역할 선택 드롭다운. 목록 맨 아래 「+ 역할 만들기…」로 그 자리에서 바로 새 역할을 만든다. */
export function RoleSelect({ ws, roles, value, onChange, style, className, ariaLabel = "역할" }: Props) {
  const call = useWsCall(ws);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [err, setErr] = useState(false);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed || call.isPending) return;
    setErr(false);
    try {
      const color = ROLE_PALETTE[(roles?.length ?? 0) % ROLE_PALETTE.length]!;
      const created = (await call.mutateAsync({ method: "POST", path: "/roles", body: { name: trimmed, color } })) as LifeRole;
      setName("");
      setAdding(false);
      onChange(created.id);
    } catch {
      setErr(true);
    }
  };

  if (adding) {
    return (
      <span className="role-quick-add" style={style}>
        <input
          className="field"
          autoFocus
          maxLength={40}
          placeholder={err ? "저장 실패 · 다시 입력" : "새 역할 이름"}
          aria-label="새 역할 이름"
          value={name}
          onChange={(e) => { setName(e.target.value); if (err) setErr(false); }}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); void submit(); }
            if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setAdding(false); setErr(false); }
          }}
        />
        <button type="button" className="btn btn-primary" disabled={!name.trim() || call.isPending} onClick={() => void submit()}>추가</button>
        <button type="button" className="btn btn-ghost" onClick={() => { setAdding(false); setErr(false); }}>취소</button>
      </span>
    );
  }

  return (
    <select
      className={className ?? "field"}
      style={style}
      value={value}
      aria-label={ariaLabel}
      onChange={(e) => {
        if (e.target.value === "__new__") {
          setName("");
          setErr(false);
          setAdding(true);
        } else {
          onChange(e.target.value);
        }
      }}
    >
      <option value="">역할 없음</option>
      {roles?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
      <option value="__new__">+ 역할 만들기…</option>
    </select>
  );
}
