import type { LifeRole } from "./types";

export interface RoleTone {
  id: string;
  label: string;
  token: string;
}

// Meta Astryx Neutral 무채색 톤 팔레트 (DB hex 제약 ^#[0-9a-f]{6}$와 호환).
export const ROLE_TONES: readonly RoleTone[] = [
  { id: "#1b1b1b", label: "먹색 (Ink)", token: "var(--role-founder)" },
  { id: "#333333", label: "차콜 (Charcoal)", token: "var(--role-student)" },
  { id: "#474747", label: "흑연 (Graphite)", token: "var(--role-accountant)" },
  { id: "#595959", label: "철회색 (Iron)", token: "var(--role-extra-pink)" },
  { id: "#6e6e6e", label: "슬레이트 (Slate)", token: "var(--role-ai-builder)" },
  { id: "#858585", label: "애쉬 (Ash)", token: "var(--role-extra-gray)" },
  { id: "#919191", label: "실버 (Silver)", token: "var(--role-health)" },
];

// 기존 DB에 저장된 레거시 hex 값과 신규 무채색 값 모두 Astryx 무채색 CSS 토큰으로 매핑한다.
const ROLE_TOKEN: Record<string, string> = {
  "#1b1b1b": "var(--role-founder)",
  "#333333": "var(--role-student)",
  "#474747": "var(--role-accountant)",
  "#595959": "var(--role-extra-pink)",
  "#6e6e6e": "var(--role-ai-builder)",
  "#858585": "var(--role-extra-gray)",
  "#919191": "var(--role-health)",
  "#2aa7b8": "var(--role-founder)",
  "#3b82c4": "var(--role-accountant)",
  "#7c5cbf": "var(--role-ai-builder)",
  "#4ea35a": "var(--role-health)",
  "#c27a2a": "var(--role-student)",
  "#b8577a": "var(--role-extra-pink)",
  "#6b6961": "var(--role-extra-gray)",
};

export const ROLE_PALETTE = ROLE_TONES.map((t) => t.id);

export function roleColor(role: Pick<LifeRole, "color"> | undefined | null): string {
  if (!role) return "var(--border-checkbox)";
  return ROLE_TOKEN[role.color.toLowerCase()] ?? "var(--text-muted)";
}

export function roleMap(roles: LifeRole[] | undefined): Map<string, LifeRole> {
  return new Map((roles ?? []).map((r) => [r.id, r]));
}
