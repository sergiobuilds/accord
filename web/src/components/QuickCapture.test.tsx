import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { keys } from "../lib/queries";
import { QuickCapture } from "./QuickCapture";

const clients: QueryClient[] = [];
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function show(ws: string, respond: (body: string) => Promise<Response>) {
  const client = new QueryClient();
  clients.push(client);
  client.setQueryData(keys.workspaces, []);
  const posts: string[] = [];
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
    expect(url).toBe(`/api/w/${ws}/inbox`);
    expect(init.method).toBe("POST");
    const { body } = JSON.parse(String(init.body));
    posts.push(body);
    return respond(body);
  });
  const close = vi.fn();
  const dialog = (open: boolean) => (
    <QueryClientProvider client={client}>
      <QuickCapture ws={ws} open={open} onClose={close} />
    </QueryClientProvider>
  );
  const view = render(dialog(true));
  return { posts, close, setOpen: (open: boolean) => view.rerender(dialog(open)) };
}

const created = () => new Response("{}", { status: 201 });

it("빈 입력과 긴 줄, 줄바꿈과 한글 조합 중 Enter는 저장하지 않는다", async () => {
  const { posts, close } = show("editing", async () => created());
  const input = screen.getByRole("textbox");
  const button = screen.getByRole<HTMLButtonElement>("button");
  expect(button.disabled).toBe(true);
  fireEvent.keyDown(input, { key: "Enter" });
  fireEvent.change(input, { target: { value: "가".repeat(4001) } });
  expect(button.disabled).toBe(true);
  fireEvent.keyDown(input, { key: "Enter" });
  fireEvent.change(input, { target: { value: "초안" } });
  expect(button.disabled).toBe(false);
  await act(async () => {
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
  });
  expect(posts).toEqual([]);
  expect(close).not.toHaveBeenCalled();
});

it("Enter와 버튼 입력이 한 번의 렌더 안에서 겹쳐도 저장을 한 번만 마친다", async () => {
  const { posts, close } = show("fast", async () => created());
  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value: "메모" } });
  await act(async () => {
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.click(screen.getByRole("button"));
  });
  expect(posts).toEqual(["메모"]);
  expect(close).toHaveBeenCalledTimes(1);
});

it("두 번째 줄을 저장하는 동안 Enter를 다시 눌러도 첫 줄을 중복 전송하지 않는다", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  let finish!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => { finish = resolve; });
  const { posts, close } = show("slow", async (body) => body === "둘" ? pending : created());
  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value: "하나\n둘" } });
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() => expect(posts).toEqual(["하나", "둘"]));

  // 첫 POST의 1초 중복 방지 시간이 지나도 둘째 줄은 아직 저장 중이다.
  vi.setSystemTime(Date.now() + 1500);
  await act(async () => { fireEvent.keyDown(input, { key: "Enter" }); });
  await act(async () => { finish(created()); });

  expect(posts).toEqual(["하나", "둘"]);
  expect(close).toHaveBeenCalledTimes(1);
});

it("저장 중 다시 열어도 재전송을 막고, 실패 후에는 남은 줄만 다시 저장한다", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  let fail!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => { fail = resolve; });
  let attempt = 0;
  const { posts, close, setOpen } = show("retry", async (body) =>
    body === "둘" && ++attempt === 1 ? pending : created());
  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value: "하나\n둘\n셋" } });
  fireEvent.keyDown(input, { key: "Enter" });
  await waitFor(() => expect(posts).toEqual(["하나", "둘"]));
  setOpen(false);
  setOpen(true);
  const button = screen.getByRole<HTMLButtonElement>("button");
  const reopened = screen.getByRole<HTMLTextAreaElement>("textbox");
  const disabledDuringSave = button.disabled;
  const readOnlyDuringSave = reopened.readOnly;
  await act(async () => { fail(new Response("{}", { status: 500 })); });
  expect(disabledDuringSave).toBe(true);
  expect(readOnlyDuringSave).toBe(true);
  expect(close).not.toHaveBeenCalled();
  expect(reopened.value).toBe("둘\n셋");
  expect(await screen.findByText(/저장하지 못했어요/)).toBeTruthy();
  expect(button.disabled).toBe(false);
  expect(reopened.readOnly).toBe(false);

  vi.setSystemTime(Date.now() + 1500);
  fireEvent.click(button);
  await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
  expect(posts).toEqual(["하나", "둘", "둘", "셋"]);
  expect(screen.getByRole<HTMLTextAreaElement>("textbox").value).toBe("");
});
