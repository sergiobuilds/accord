/** 서버 API 호출. 실패하면 서버가 보낸 오류 코드를 담아 던진다. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/**
 * 같은 내용의 만들기 요청(POST, 같은 주소·같은 본문)이 아직 도는 중이거나 1초 안에 끝났으면 다시 보내지 않고 그 결과를 같이 쓴다.
 * 단추를 두 번 누르거나 Enter를 빨리 두 번 쳐서 같은 사람·기록·작업이 둘 생기던 것을 한곳에서 막는다. 실패한 요청은 다시 보낼 수 있게 지운다.
 */
const recentPosts = new Map<string, { p: Promise<unknown>; doneAt: number | null }>();
const SAME_POST_MS = 1000;

export function api<T>(path: string, init?: RequestInit): Promise<T> {
  if (path.startsWith("/auth/") || (init?.method ?? "GET").toUpperCase() !== "POST" || typeof init?.body !== "string") return send<T>(path, init);
  const key = `${path}\n${init.body}`;
  const now = Date.now();
  for (const [k, v] of recentPosts) if (v.doneAt !== null && now - v.doneAt > SAME_POST_MS) recentPosts.delete(k);
  const hit = recentPosts.get(key);
  if (hit) return hit.p as Promise<T>;
  const entry: { p: Promise<unknown>; doneAt: number | null } = { p: Promise.resolve(), doneAt: null };
  entry.p = send<T>(path, init).then(
    (v) => { entry.doneAt = Date.now(); return v; },
    (e: unknown) => { recentPosts.delete(key); throw e; },
  );
  recentPosts.set(key, entry);
  return entry.p as Promise<T>;
}

async function send<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { code: string; message: string } } | null;
    throw new ApiError(res.status, body?.error?.code ?? "http", body?.error?.message ?? res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
