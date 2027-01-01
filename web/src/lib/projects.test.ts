import { describe, expect, it } from "vitest";
import {
  afterIdFor, afterIdForStep, changeText, collectDescendantProjectIds, dotDate, dueTone, extractMentions, findNode, firstActiveProjectId, flattenTree, ganttBar, groupBy, hm, inlineParts,
  layoutWeek, mdBlocks, mentionQuery, monthWeeks, parseQuickAdd, shiftDates, sortDoneTasks, splitActiveAndDoneNodes, suggestKey, summaryParts, treeKeys, windowLabel, type TreeNode, type TreeWorkspace,
} from "./projects";

const node = (id: string, over: Partial<TreeNode> = {}): TreeNode => ({
  id, kind: "project", key: id.toUpperCase(), name: id, summary: "", status: "active", roleId: null, roleColor: null, goalId: null,
  dueOn: null, position: 0, progress: null, openTasks: 0, nextDueOn: null, children: [], ...over,
});
const ws = (over: Partial<TreeWorkspace>): TreeWorkspace => ({ id: "w1", slug: "personal", name: "개인", locked: false, roles: [], nodes: [], ...over });

describe("표기", () => {
  it("날짜와 시간", () => {
    expect(dotDate("2026-12-08")).toBe("12.8");
    expect(hm(125)).toBe("2h 05m");
    expect(dueTone("2026-12-05", "2026-12-06")).toBe("over");
    expect(dueTone("2026-12-08", "2026-12-06")).toBe("soon");
    expect(dueTone("2026-12-20", "2026-12-06")).toBe("normal");
    expect(dueTone("2026-12-05", "2026-12-06", true)).toBe("normal");
    expect(dueTone(null, "2026-12-06")).toBe("none");
  });
  it("기간 창 이름", () => {
    expect(windowLabel("2026-11-29", "2026-12-12")).toBe("12월 1주–2주");
    expect(windowLabel("2026-11-22", "2026-12-05")).toBe("11월 4주–12월 1주");
  });
  it("key 후보", () => {
    expect(suggestKey("Accord 출시")).toBe("ACCO");
    expect(suggestKey("운동")).toBe("");
    expect(suggestKey("UX 개선", new Set(["UX", "UX2"]))).toBe("UX3");
    expect(treeKeys([node("a", { children: [node("b")] })])).toEqual(new Set(["A", "B"]));
  });
});

describe("트리", () => {
  const data = [
    ws({
      roles: [{ id: "r1", name: "설계자", color: "#7c5cbf", position: 0 }],
      nodes: [
        node("ops", { kind: "group", roleId: "r1", children: [node("los", { name: "Accord" }), node("wiki", { name: "LLM 위키", position: 1 })] }),
        node("note", { name: "독서 노트" }),
      ],
    }),
    ws({ id: "w2", slug: "studio", name: "바람", locked: true }),
  ];
  it("역할 › 묶음 › 프로젝트, 잠긴 곳, 일반", () => {
    const rows = flattenTree(data, new Set());
    expect(rows.map((r) => [r.kind, r.name, r.depth])).toEqual([
      ["role", "설계자", 0], ["group", "ops", 1], ["project", "Accord", 2], ["project", "LLM 위키", 2],
      ["locked", "바람", 0], ["base", "일반", 0], ["project", "독서 노트", 1],
    ]);
  });
  it("접으면 자식이 빠진다", () => {
    const rows = flattenTree(data, new Set(["n:ops"]));
    expect(rows.map((r) => r.name)).toEqual(["설계자", "ops", "바람", "일반", "독서 노트"]);
    expect(rows[1]!.expanded).toBe(false);
  });
  it("찾기는 맞는 노드와 조상만, 접힘 무시", () => {
    const rows = flattenTree(data, new Set(["n:ops"]), "위키");
    expect(rows.map((r) => r.name)).toEqual(["설계자", "ops", "LLM 위키"]);
    expect(flattenTree(data, new Set(), "WIKI").map((r) => r.name)).toContain("LLM 위키");
  });
  it("노드 찾기", () => {
    const hit = findNode(data, "wiki");
    expect(hit?.path.map((n) => n.id)).toEqual(["ops"]);
    expect(hit?.ws.slug).toBe("personal");
  });
});

describe("달력·간트", () => {
  it("달을 덮는 주", () => {
    expect(monthWeeks("2026-12-15")).toEqual(["2026-11-29", "2026-12-06", "2026-12-13", "2026-12-20", "2026-12-27"]);
    expect(monthWeeks("2026-08-01")).toHaveLength(6);
  });
  it("한 주 막대 배치", () => {
    const bars = [
      { taskId: "a", startOn: "2026-12-03", dueOn: "2026-12-10" },
      { taskId: "b", startOn: null, dueOn: "2026-12-04" },
      { taskId: "c", startOn: "2026-12-01", dueOn: "2026-12-02" },
      { taskId: "d", startOn: "2026-12-20", dueOn: "2026-12-21" },
    ];
    const placed = layoutWeek(bars, "2026-11-29");
    const by = Object.fromEntries(placed.map((p) => [p.bar.taskId, p]));
    expect(Object.keys(by).sort()).toEqual(["a", "b", "c"]);
    expect(by.c).toMatchObject({ col: 2, span: 1 + 1, lane: 0 });
    expect(by.a).toMatchObject({ col: 4, span: 3, lane: 0, clipRight: true });
    expect(by.b).toMatchObject({ col: 5, span: 1, lane: 1 });
  });
  it("간트 막대 위치", () => {
    expect(ganttBar("2026-12-04", "2026-12-10", "2026-12-01", 28)).toEqual({ left: 3, width: 7, clipLeft: false, clipRight: false });
    expect(ganttBar("2026-11-28", "2026-12-02", "2026-12-01", 28)).toMatchObject({ left: 0, width: 2, clipLeft: true });
    expect(ganttBar(null, "2026-12-20", "2026-12-01", 28)).toMatchObject({ left: 19, width: 1 });
    expect(ganttBar("2027-01-05", "2027-01-06", "2026-12-01", 28)).toBeNull();
  });
  it("막대 끌기", () => {
    expect(shiftDates("2026-12-04", "2026-12-10", "move", 2)).toEqual({ startOn: "2026-12-06", dueOn: "2026-12-12" });
    expect(shiftDates("2026-12-04", "2026-12-10", "due", -10)).toEqual({ startOn: "2026-12-04", dueOn: "2026-12-04" });
    expect(shiftDates("2026-12-04", "2026-12-10", "start", 3)).toEqual({ startOn: "2026-12-07", dueOn: "2026-12-10" });
    expect(shiftDates(null, "2026-12-10", "start", -2)).toEqual({ startOn: "2026-12-08", dueOn: "2026-12-10" });
  });
});

describe("보드 이동", () => {
  it("놓은 자리 → afterTaskId", () => {
    expect(afterIdFor(["a", "b", "c"], "x", "a")).toBeNull();
    expect(afterIdFor(["a", "b", "c"], "x", "c")).toBe("b");
    expect(afterIdFor(["a", "b", "c"], "x", null)).toBe("c");
    expect(afterIdFor(["a", "b", "c"], "c", null)).toBe("b");
    expect(afterIdFor(["a", "b", "c"], "a", "c")).toBe("b");
    expect(afterIdFor([], "x", null)).toBeNull();
  });
  it("한 칸 위·아래", () => {
    expect(afterIdForStep(["a", "b", "c"], "b", 1)).toBe("c");
    expect(afterIdForStep(["a", "b", "c"], "b", -1)).toBeNull();
    expect(afterIdForStep(["a", "b", "c"], "c", -1)).toBe("a");
    expect(afterIdForStep(["a", "b", "c"], "a", -1)).toBeUndefined();
  });
});

describe("빠른 추가·멘션·문구", () => {
  it("슬래시 명령", () => {
    expect(parseQuickAdd("결제 문구 /우선 높음 /담당 나 /라벨 디자인 /라벨 문구")).toEqual({ title: "결제 문구", urgency: 2, assignee: "나", labels: ["디자인", "문구"] });
    expect(parseQuickAdd("그냥 제목")).toEqual({ title: "그냥 제목", labels: [] });
    expect(parseQuickAdd("a/b 경로 /모름 x").title).toBe("a/b 경로 /모름 x");
  });
  it("멘션", () => {
    const members = [{ userId: "u1", displayName: "데모" }, { userId: "u2", displayName: "박서준" }];
    expect(extractMentions("첨부는 @데모 확인", members)).toEqual({ userIds: ["u1"] });
    expect(extractMentions("메일 a@b.com", members)).toEqual({ userIds: [] });
    expect(mentionQuery("안녕 @박", 5)).toEqual({ start: 3, q: "박" });
    expect(mentionQuery("a@b", 3)).toBeNull();
  });
  it("변경 문구", () => {
    expect(changeText({ field: "stage", from: "검토", to: "진행" })).toBe("단계를 검토 → 진행으로 바꿈");
    expect(changeText({ field: "status", from: "open", to: "done" })).toBe("상태를 할 일 → 완료로 바꿈");
    expect(changeText({ field: "dueOn", from: null, to: "2026-12-10" })).toBe("마감일을 12월 10일로 정함");
    expect(changeText({ field: "archived", from: null, to: "보관" })).toBe("보관함");
  });
  it("설명 블록", () => {
    expect(mdBlocks("첫 **굵게**\n둘\n\n- 하나\n- 둘\n```\ncode\n```")).toEqual([
      { kind: "p", text: "첫 **굵게**\n둘" }, { kind: "ul", items: ["하나", "둘"] }, { kind: "pre", text: "code" },
    ]);
    expect(inlineParts("a **b** `c`")).toEqual([{ kind: "t", text: "a " }, { kind: "b", text: "b" }, { kind: "t", text: " " }, { kind: "code", text: "c" }]);
  });
  it("묶기", () => {
    expect(groupBy([1, 2, 3, 4], (n) => (n % 2 ? "odd" : "even"), ["odd", "even", "none"])).toEqual([{ key: "odd", items: [1, 3] }, { key: "even", items: [2, 4] }]);
  });
});

describe("요약 칸 링크", () => {
  it("링크 줄은 버튼으로, 나머지는 글로", () => {
    const r = summaryParts("PARA: Project · Active\nGitHub example/x: https://github.com/example/x\n로컬 ~/workspace/x: vscode://file/workspace/x\nWiki Docs/X: https://example.com/wiki/X");
    expect(r.text).toEqual(["PARA: Project · Active"]);
    expect(r.links.map((l) => l.kind)).toEqual(["GitHub", "로컬", "Wiki"]);
    expect(r.links[0]).toEqual({ kind: "GitHub", name: "example/x", url: "https://github.com/example/x" });
  });
  it("허용하지 않은 주소는 버튼으로 만들지 않는다", () => {
    expect(summaryParts("GitHub x: javascript://alert(1)").links).toEqual([]);
  });
});

describe("프로젝트 작업대 도우미", () => {
  const sample = [
    node("g1", {
      kind: "group",
      children: [
        node("p1", { status: "done", name: "끝난 일" }),
        node("g2", { kind: "group", children: [node("p2", { name: "진행 중" })] }),
      ],
    }),
    node("p3", { name: "단독" }),
  ];

  it("자손 프로젝트 id만 모은다", () => {
    expect([...collectDescendantProjectIds(sample, "g1")].sort()).toEqual(["p1", "p2"]);
    expect([...collectDescendantProjectIds(sample, "g2")]).toEqual(["p2"]);
  });

  it("완료 노드를 분리하고 첫 활성 프로젝트를 찾는다", () => {
    const { active, done } = splitActiveAndDoneNodes(sample);
    expect(done.map((n) => n.id)).toEqual(["p1"]);
    expect(active[0]!.children.map((n) => n.id)).toEqual(["g2"]);
    expect(firstActiveProjectId(ws({ nodes: sample }))).toBe("p2");
  });

  it("완료 작업은 최근 완료·마감·번호 내림차순", () => {
    const items = [
      { id: "a", completedAt: null, dueOn: "2026-12-01", number: 1, position: 0 },
      { id: "b", completedAt: "2026-12-10T00:00:00Z", dueOn: null, number: 2, position: 1 },
      { id: "c", completedAt: null, dueOn: "2026-12-01", number: 5, position: 2 },
    ];
    expect(sortDoneTasks(items).map((x) => x.id)).toEqual(["b", "c", "a"]);
  });
});
