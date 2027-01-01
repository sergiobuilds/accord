export interface VersionQueueHooks<T> {
  onSaved?: (saved: T, remaining: number) => void;
  onFailed?: (remaining: number) => void;
}

export interface VersionQueue {
  enqueue<T extends { version: number }>(
    key: string,
    inputVersion: number,
    run: (effectiveVersion: number) => Promise<T>,
    hooks?: VersionQueueHooks<T>,
  ): Promise<T>;
  reset(): void;
}

export function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k as keyof T] = v as T[keyof T];
    }
  }
  return out;
}

/**
 * 같은 항목의 연속 수정 요청을 한 줄로 세워, 앞 저장이 돌려준 version으로 다음 요청을 보낸다.
 * 다른 탭에서 먼저 고친 실제 409 충돌은 그대로 보존된다.
 */
export function createVersionQueue(): VersionQueue {
  const queues = new Map<string, Promise<unknown>>();
  const pending = new Map<string, number>();
  const confirmedVersions = new Map<string, number>();

  const decPending = (key: string): number => {
    const next = (pending.get(key) ?? 1) - 1;
    if (next <= 0) {
      pending.delete(key);
      return 0;
    }
    pending.set(key, next);
    return next;
  };

  const enqueue = <T extends { version: number }>(
    key: string,
    inputVersion: number,
    run: (effectiveVersion: number) => Promise<T>,
    hooks?: VersionQueueHooks<T>,
  ): Promise<T> => {
    pending.set(key, (pending.get(key) ?? 0) + 1);
    const prev = (queues.get(key) ?? Promise.resolve()).catch(() => undefined);

    const next = prev.then(async () => {
      const effectiveVersion = Math.max(inputVersion, confirmedVersions.get(key) ?? 0);
      try {
        const saved = await run(effectiveVersion);
        if (confirmedVersions.size > 500) {
          for (const k of confirmedVersions.keys()) {
            if (!pending.has(k)) confirmedVersions.delete(k);
          }
        }
        confirmedVersions.set(key, saved.version);
        const remaining = decPending(key);
        hooks?.onSaved?.(saved, remaining);
        return saved;
      } catch (err) {
        confirmedVersions.delete(key);
        const remaining = decPending(key);
        hooks?.onFailed?.(remaining);
        throw err;
      }
    });

    queues.set(key, next);
    const cleanup = () => {
      if (queues.get(key) === next) queues.delete(key);
    };
    next.then(cleanup, cleanup);
    return next;
  };

  const reset = () => {
    queues.clear();
    pending.clear();
    confirmedVersions.clear();
  };

  return { enqueue, reset };
}
