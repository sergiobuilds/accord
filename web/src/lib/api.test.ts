import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "./api";

function mockFetch() {
  let n = 0;
  const f = vi.fn(async () => { n += 1; return new Response(JSON.stringify({ id: n }), { status: 200, headers: { "content-type": "application/json" } }); });
  vi.stubGlobal("fetch", f);
  return f;
}

describe("api: 같은 만들기 요청 한 번만", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it("두 번 눌러 같은 본문이 겹치면 한 번만 보내고 같은 결과", async () => {
    const f = mockFetch();
    const body = JSON.stringify({ name: "김철수" });
    const [a, b] = await Promise.all([api("/w/x/people", { method: "POST", body }), api("/w/x/people", { method: "POST", body })]);
    expect(f).toHaveBeenCalledTimes(1);
    expect(a).toEqual(b);
  });

  it("끝난 직후(1초 안) 같은 요청도 다시 보내지 않음", async () => {
    const f = mockFetch();
    const body = JSON.stringify({ title: "작업" });
    await api("/w/x/tasks", { method: "POST", body });
    await api("/w/x/tasks", { method: "POST", body });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("본문이 다르거나 1초가 지나면 보냄, GET·PATCH는 그대로", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const f = mockFetch();
    await api("/w/x/records", { method: "POST", body: JSON.stringify({ t: 1 }) });
    await api("/w/x/records", { method: "POST", body: JSON.stringify({ t: 2 }) });
    vi.setSystemTime(Date.now() + 1500);
    await api("/w/x/records", { method: "POST", body: JSON.stringify({ t: 1 }) });
    await api("/w/x/a"); await api("/w/x/a");
    await api("/w/x/b", { method: "PATCH", body: "{}" }); await api("/w/x/b", { method: "PATCH", body: "{}" });
    expect(f).toHaveBeenCalledTimes(7);
  });

  it("실패한 요청은 바로 다시 보낼 수 있음", async () => {
    const f = vi.fn(async () => new Response("{}", { status: 500 }));
    vi.stubGlobal("fetch", f);
    const body = JSON.stringify({ x: 1 });
    await expect(api("/w/x/fail", { method: "POST", body })).rejects.toThrow();
    await expect(api("/w/x/fail", { method: "POST", body })).rejects.toThrow();
    expect(f).toHaveBeenCalledTimes(2);
  });
});
