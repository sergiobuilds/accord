import { describe, expect, it } from "vitest";
import { ApiError } from "./api";
import { errText, keepMineTarget } from "./q-projects";

describe("errText", () => {
  const nf = "찾을 수 없어요. 지워졌거나 열 수 없는 항목이에요.";
  it("없는 항목", () => expect(errText(new ApiError(404, "not_found", "x"), "작업을 불러오지")).toBe(nf));
  it("주소 번호 형식이 틀린 불러오기도 없는 항목", () => expect(errText(new ApiError(400, "http", "Bad Request"), "작업을 불러오지")).toBe(nf));
  it("저장의 400은 그대로 실패", () => expect(errText(new ApiError(400, "http", "Bad Request"))).toBe("저장하지 못했어요."));
});

describe("keepMineTarget", () => {
  const stale = new ApiError(409, "conflict", "version mismatch");
  const v = { method: "PATCH", path: "/tasks/abc", body: { version: 3, title: "새 이름" } };
  it("작업 수정의 버전 충돌이면 다시 저장을 준다", () => expect(keepMineTarget(stale, v)).toBe("/tasks/abc"));
  it("다른 409는 주지 않는다", () => expect(keepMineTarget(new ApiError(409, "conflict", "duplicate"), v)).toBeNull());
  it("프로젝트 수정도 준다", () => expect(keepMineTarget(stale, { ...v, path: "/projects/abc" })).toBe("/projects/abc"));
  it("단계·라벨은 주지 않는다", () => expect(keepMineTarget(stale, { ...v, path: "/stages/abc" })).toBeNull());
  it("하위 경로(댓글 등)는 주지 않는다", () => expect(keepMineTarget(stale, { ...v, path: "/tasks/abc/comments" })).toBeNull());
  it("버전 없는 본문은 주지 않는다", () => expect(keepMineTarget(stale, { ...v, body: { title: "x" } })).toBeNull());
});
