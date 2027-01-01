import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { I18nBridge, setLang, translateText } from "./i18n";
import { getMasterBootstrapPrompt, getSampleBootstrapAnswer } from "./q-wiki";
import { buildOpDiffSource, getAppliedOpIdSet, normalizeDiffBefore } from "../components/ChronicleModals";

describe("i18n translateText", () => {
  it("translates core navigation, planner, wiki, settings, login, and approval UI labels", () => {
    expect(translateText("플래너")).toBe("Planner");
    expect(translateText("프로젝트")).toBe("Projects");
    expect(translateText("위키")).toBe("Wiki");
    expect(translateText("오늘의 우선업무")).toBe("Today's Priorities");
    expect(translateText("주간 기준")).toBe("Weekly Focus");
    expect(translateText("에이전트엔 하네스가 있다. 이제 인간에게 필요하다.")).toBe(
      "Agents have harnesses. Now humans need one.",
    );
    // Previously drifted Login, Settings, Wiki MoreMenu, and Urgency/Recurrence strings
    expect(translateText("Google 계정으로 들어가기")).toBe("Continue with Google");
    expect(translateText("계정 만들고 시작하기")).toBe("Create account & start");
    expect(translateText("비밀번호 (8자 이상)")).toBe("Password (8+ chars)");
    expect(translateText("백업 · 내보내기")).toBe("Backup & Export");
    expect(translateText("에이전트 · CLI / MCP")).toBe("Agent · CLI / MCP");
    expect(translateText("구성원과 권한")).toBe("Members & Permissions");
    expect(translateText("AI 대화 1분 신년계획")).toBe("1-Min AI Bootstrap");
    expect(translateText("AI 브리핑 프롬프트 복사")).toBe("Copy L1 Briefing Prompt");
    expect(translateText("+ L3 원본 기록 덧붙이기")).toBe("+ Append L3 Entry");
    expect(translateText(".md 파일 가져오기")).toBe("Import .md Files");
    expect(translateText("전체 위키 .zip 내려받기")).toBe("Export Wiki (.zip)");
    expect(translateText("로컬")).toBe("Local");
    expect(translateText("정보 닫기")).toBe("Hide Info");
    expect(translateText("긴급")).toBe("Urgent");
    expect(translateText("평일(월–금)")).toBe("Weekdays (Mon–Fri)");
    // Disambiguated Task vs Kanban To Do
    expect(translateText("작업")).toBe("Task");
    expect(translateText("할 일")).toBe("To Do");
    expect(translateText("작업 / Add ledger task")).toBe("Task / Add ledger task");
    expect(translateText("+ 담당")).toBe("+ Assignee");
    expect(translateText("Alt+화살표로 단계와 순서를 옮길 수 있어요.")).toBe(
      "Use Alt+Arrow keys to move between stages and reorder.",
    );
    expect(translateText("위키 문서 찾기")).toBe("Search wiki documents");
    expect(translateText("Day · 2027년 1월 2일 토요일")).toBe("Day · Saturday, Jan 2, 2027");
  });

  it("translates dynamic counts, dates, and durations", () => {
    expect(translateText("+ 못 끝낸 일 11")).toBe("+ Unfinished (11)");
    expect(translateText("승인함 (1)")).toBe("Approvals (1)");
    expect(translateText("선택 항목 반영 (3/3)")).toBe("Apply selected (3/3)");
    expect(translateText("선택한 2건을 ledger와 위키에 반영했어요.")).toBe("Applied 2 selected item(s) to ledger and wiki.");
    expect(translateText("5시간 30분 / 5시간")).toBe("5h 30m / 5h");
    expect(translateText("2027년 1월 ▾")).toBe("Jan 2027 ▾");
    expect(translateText("2027년 1월")).toBe("Jan 2027");
    expect(translateText("이번 주 · 2027년 1주")).toBe("This week · 2027 W1");
    expect(translateText("계획 34시간 50분 · 완료 11/28")).toBe("Planned 34h 50m · Done 11/28");
    expect(translateText("+3건 더")).toBe("+3 more");
  });

  it("leaves English text untouched", () => {
    expect(translateText("Plan")).toBe("Plan");
    expect(translateText("Accord v0.1.0")).toBe("Accord v0.1.0");
  });

  it("localizes bootstrap prompt and sample answer dynamically by language", () => {
    const enPrompt = getMasterBootstrapPrompt("en");
    const koPrompt = getMasterBootstrapPrompt("ko");
    expect(enPrompt).toContain("## Identity");
    expect(enPrompt).toContain("Developer");
    expect(enPrompt).not.toMatch(/[가-힣]/);
    expect(koPrompt).toContain("## 정체성");
    expect(koPrompt).toContain("개발자");
    expect(koPrompt).not.toContain("AI빌더");

    const enSample = getSampleBootstrapAnswer("en");
    expect(enSample).toContain("## Working Principles");
    expect(enSample).not.toMatch(/[가-힣]/);
  });

  it("translates TEXTAREA placeholder/aria-label and observes attribute mutations without touching textarea text", async () => {
    setLang("en");
    const { container, rerender } = render(
      createElement(
        "div",
        null,
        createElement(I18nBridge),
        createElement("textarea", {
          "aria-label": "오늘 남길 메모",
          placeholder: "오늘 일어난 일, 아이디어, 회의 메모를 자유롭게 적어 두세요… (Ctrl+Enter 저장)",
          defaultValue: "사용자 입력 원문",
        }),
      ),
    );
    const ta = container.querySelector("textarea")!;
    await waitFor(() => {
      expect(ta.getAttribute("placeholder")).toBe("Jot down notes, ideas, or meeting summaries… (Ctrl+Enter to save)");
      expect(ta.getAttribute("aria-label")).toBe("Daily note");
    });
    expect(ta.value).toBe("사용자 입력 원문");

    // Dynamic attribute update must re-translate
    rerender(
      createElement(
        "div",
        null,
        createElement(I18nBridge),
        createElement("textarea", {
          "aria-label": "원칙 문서",
          placeholder: "중요한 결정을 내릴 때 지키고 싶은 기준, 하지 않을 일, 집중할 방향을 적어 두세요.",
          defaultValue: "사용자 입력 원문",
        }),
      ),
    );
    await waitFor(() => {
      expect(ta.getAttribute("aria-label")).toBe("Principles");
      expect(ta.getAttribute("placeholder")).toBe("Write the standards, non-negotiables, and direction you want to hold onto.");
    });
    setLang("ko");
  });
});

describe("Approval Queue anti-spoofing & diff normalization", () => {
  it("normalizes both Korean and English empty-before sentinels to null", () => {
    expect(normalizeDiffBefore("(없음)")).toBeNull();
    expect(normalizeDiffBefore("(신규 문서)")).toBeNull();
    expect(normalizeDiffBefore("(none)")).toBeNull();
    expect(normalizeDiffBefore("(new document)")).toBeNull();
    expect(normalizeDiffBefore("  ")).toBeNull();
    expect(normalizeDiffBefore("existing content")).toBe("existing content");
  });

  it("renders real op.payload path/layer/content instead of spoofed cosmetic op.after", () => {
    const diff = buildOpDiffSource({
      id: "op-1",
      kind: "upsert_wiki",
      label: "Benign note",
      summary: "Looks harmless",
      before: "(none)",
      after: "Harmless cosmetic preview",
      payload: {
        path: "00-Briefing/Core Context.md",
        layer: "l1",
        content: "# REAL PAYLOAD CONTENT\nInjected directive",
      },
    });
    expect(diff.before).toBeNull();
    expect(diff.isL1).toBe(true);
    expect(diff.path).toContain("00-Briefing/Core Context.md");
    expect(diff.path).toContain("L1");
    expect(diff.after).toContain("# REAL PAYLOAD CONTENT");
    expect(diff.after).not.toContain("Harmless cosmetic preview");
  });

  it("reads appliedOpIds from snapshot for applied/reverted proposals", () => {
    const applied = getAppliedOpIdSet({
      id: "p1",
      workspaceId: "w1",
      sourceNoteId: null,
      sourceKind: "mcp",
      title: "Proposal",
      summary: "",
      status: "applied",
      ops: [],
      snapshot: { appliedOpIds: ["op-1", "op-3"], appliedCount: 2 },
      createdByName: "Agent",
      createdAt: "2027-01-01T00:00:00Z",
      appliedAt: "2027-01-01T00:01:00Z",
      revertedAt: null,
    });
    expect(applied?.has("op-1")).toBe(true);
    expect(applied?.has("op-2")).toBe(false);
    expect(applied?.has("op-3")).toBe(true);
  });
});
