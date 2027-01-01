// 한국어 조사 고르기. 마지막 글자의 받침으로 정하고, 한글이 아니면 영어 발음을 대강 따른다.
type Pair = "을" | "이" | "와" | "으로" | "은";
const PAIRS: Record<Pair, [string, string]> = { 을: ["을", "를"], 이: ["이", "가"], 와: ["과", "와"], 으로: ["으로", "로"], 은: ["은", "는"] };

/** 받침 있음: true, 없음: false, ㄹ 받침: "ㄹ" */
function batchim(word: string): boolean | "ㄹ" {
  const w = word.replace(/[\s"'“”‘’「」()[\].,!?]+$/u, "");
  const c = w.charCodeAt(w.length - 1);
  if (c >= 0xac00 && c <= 0xd7a3) {
    const j = (c - 0xac00) % 28;
    return j === 8 ? "ㄹ" : j !== 0;
  }
  if (/[0-9]$/.test(w)) return /[013678]$/.test(w) ? (/[178]$/.test(w) ? "ㄹ" : true) : false;
  if (/l$/i.test(w)) return "ㄹ";
  return /[mnbkptg]$/i.test(w);
}

/** josa("예린님", "을") → "을", josa("미팅", "으로") → "으로", josa("메일", "으로") → "로" */
export function josa(word: string, pair: Pair): string {
  const b = batchim(word);
  const [withB, without] = PAIRS[pair];
  if (pair === "으로") return b === true ? withB : without;
  return b ? withB : without;
}
