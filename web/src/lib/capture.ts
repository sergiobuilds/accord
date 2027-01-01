/** ⌘J 적기: 한 줄에 하나씩. 빈 줄과 앞뒤 공백은 버리고, 줄 앞의 목록 표시(-, *, •, 1.)도 뗀다. */
export function captureLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, "").trim())
    .filter((l) => l.length > 0);
}
