import { describe, expect, it } from "vitest";
import { carryCutoff } from "./queries";

describe("carryCutoff", () => {
  it("지난 날은 그날 전까지", () => expect(carryCutoff("2026-12-05", "2026-12-08")).toBe("2026-12-05"));
  it("오늘은 어제까지", () => expect(carryCutoff("2026-12-08", "2026-12-08")).toBe("2026-12-08"));
  it("내일은 오늘까지(밤에 내일 짜기)", () => expect(carryCutoff("2026-12-09", "2026-12-08")).toBe("2026-12-09"));
  it("모레 이후도 오늘까지만 — 내일·모레에 잡아 둔 일은 넣지 않음", () => expect(carryCutoff("2026-12-14", "2026-12-08")).toBe("2026-12-09"));
});
