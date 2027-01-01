import { describe, expect, it, vi } from "vitest";
import { createVersionQueue, stripUndefined } from "./task-queue";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("stripUndefined", () => {
  it("drops undefined keys while preserving null and falsy values", () => {
    const out = stripUndefined({
      title: "할 일",
      roleId: null,
      priorityLetter: null,
      priorityNumber: 0,
      major: false,
      description: undefined,
    });
    expect(out).toEqual({
      title: "할 일",
      roleId: null,
      priorityLetter: null,
      priorityNumber: 0,
      major: false,
    });
    expect("description" in out).toBe(false);
  });
});

describe("createVersionQueue", () => {
  it("serializes rapid updates on the same key and advances versions", async () => {
    const q = createVersionQueue();
    const seenVersions: number[] = [];
    const remainingCounts: number[] = [];
    const active = { count: 0, max: 0 };
    const gates = [deferred<{ version: number }>(), deferred<{ version: number }>(), deferred<{ version: number }>()];

    const run = (idx: number) => (effectiveVersion: number) => {
      seenVersions.push(effectiveVersion);
      active.count += 1;
      active.max = Math.max(active.max, active.count);
      return gates[idx]!.promise.finally(() => {
        active.count -= 1;
      });
    };

    const onSaved = (_saved: { version: number }, remaining: number) => {
      remainingCounts.push(remaining);
    };

    const p1 = q.enqueue("personal:t1", 1, run(0), { onSaved });
    const p2 = q.enqueue("personal:t1", 1, run(1), { onSaved });
    const p3 = q.enqueue("personal:t1", 1, run(2), { onSaved });

    const flush = async () => {
      await Promise.resolve();
      await Promise.resolve();
    };

    await flush();
    expect(seenVersions).toEqual([1]);

    gates[0]!.resolve({ version: 2 });
    await p1;
    await flush();
    expect(seenVersions).toEqual([1, 2]);

    gates[1]!.resolve({ version: 3 });
    await p2;
    await flush();
    expect(seenVersions).toEqual([1, 2, 3]);

    gates[2]!.resolve({ version: 4 });
    await p3;

    expect(active.max).toBe(1);
    expect(remainingCounts).toEqual([2, 1, 0]);
  });

  it("runs updates for different keys concurrently", async () => {
    const q = createVersionQueue();
    const started: string[] = [];
    const g1 = deferred<{ version: number }>();
    const g2 = deferred<{ version: number }>();

    const p1 = q.enqueue("personal:t1", 1, () => {
      started.push("t1");
      return g1.promise;
    });
    const p2 = q.enqueue("personal:t2", 5, () => {
      started.push("t2");
      return g2.promise;
    });

    await Promise.resolve();
    await Promise.resolve();
    expect(started).toEqual(["t1", "t2"]);

    g1.resolve({ version: 2 });
    g2.resolve({ version: 6 });
    await Promise.all([p1, p2]);
  });

  it("clears confirmed version, calls onFailed, and propagates errors", async () => {
    const q = createVersionQueue();
    const onFailed = vi.fn();

    await q.enqueue("personal:t1", 1, async () => ({ version: 5 }));

    const conflict = new Error("version is 6");
    await expect(
      q.enqueue(
        "personal:t1",
        5,
        async (v) => {
          expect(v).toBe(5);
          throw conflict;
        },
        { onFailed },
      ),
    ).rejects.toThrow("version is 6");

    expect(onFailed).toHaveBeenCalledTimes(1);
    expect(onFailed).toHaveBeenCalledWith(0);

    const seenAfterReset: number[] = [];
    await q.enqueue("personal:t1", 2, async (v) => {
      seenAfterReset.push(v);
      return { version: 3 };
    });
    expect(seenAfterReset).toEqual([2]);
  });
});
