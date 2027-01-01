import { describe, expect, it } from "vitest";
import { captureLines } from "./capture";

describe("captureLines", () => {
  it("한 줄에 하나씩 나눈다", () => {
    expect(captureLines("우유 사기\n  보고서 초안 \n\n전화 돌리기")).toEqual(["우유 사기", "보고서 초안", "전화 돌리기"]);
  });
  it("목록 표시를 떼고 빈 입력은 비운다", () => {
    expect(captureLines("- 하나\n* 둘\n• 셋\n1. 넷\n2) 다섯")).toEqual(["하나", "둘", "셋", "넷", "다섯"]);
    expect(captureLines("  \n \n")).toEqual([]);
  });
  it("문장 속 하이픈은 그대로 둔다", () => {
    expect(captureLines("A-1 검토")).toEqual(["A-1 검토"]);
  });
});
