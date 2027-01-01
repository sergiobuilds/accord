import { describe, expect, it } from "vitest";
import { josa } from "./josa";

describe("josa", () => {
  it("picks by final consonant", () => {
    expect(josa("우선업무", "으로")).toBe("로");
    expect(josa("미결함", "으로")).toBe("으로");
    expect(josa("메일", "으로")).toBe("로");
    expect(josa("최유나", "이")).toBe("가");
    expect(josa("QA 테스트", "을")).toBe("를");
    expect(josa("“예린님 미팅”", "을")).toBe("을");
    expect(josa("김하늘", "와")).toBe("과");
  });
});
