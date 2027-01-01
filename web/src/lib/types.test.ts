import { describe, expect, it } from "vitest";
import { pickHomeWorkspace, type Workspace } from "./types";

const w = (slug: string, kind: Workspace["kind"], locked = false): Workspace => ({ id: slug, slug, name: slug, locked, role: "owner", kind });

describe("pickHomeWorkspace", () => {
  const list = [w("team-a", "team"), w("me", "personal"), w("team-b", "team", true)];
  it("마지막으로 연 곳을 먼저 고른다", () => expect(pickHomeWorkspace(list, "team-a")?.slug).toBe("team-a"));
  it("마지막 곳이 잠겼거나 없으면 개인 워크스페이스", () => {
    expect(pickHomeWorkspace(list, "team-b")?.slug).toBe("me");
    expect(pickHomeWorkspace(list, null)?.slug).toBe("me");
    expect(pickHomeWorkspace(list, "gone")?.slug).toBe("me");
  });
  it("개인이 없으면 잠기지 않은 첫 곳, 모두 잠겼으면 첫 곳", () => {
    expect(pickHomeWorkspace([w("t1", "team", true), w("t2", "team")], null)?.slug).toBe("t2");
    expect(pickHomeWorkspace([w("t1", "team", true)], null)?.slug).toBe("t1");
    expect(pickHomeWorkspace([], null)).toBeUndefined();
  });
});
