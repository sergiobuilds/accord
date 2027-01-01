import "./index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { Theme } from "@astryxdesign/core/theme";
import { themes } from "./astryx-themes";
import { router } from "./router";
import { finishOAuthReturn, watchSessionChange } from "./lib/privacy";
import { applyTheme, useAstryxThemeSlug, useResolvedTheme } from "./lib/theme";
import { I18nBridge } from "./lib/i18n";
import { ApiError } from "./lib/api";
import { announceChange, onOtherTabChange } from "./lib/tabsync";

watchSessionChange();
applyTheme();
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => applyTheme());
// 새로 배포하면 예전 화면이 찾는 장 파일이 없어진다. 그때는 한 번 새로 고쳐 새 파일을 받는다(Vite 권장 방식).
window.addEventListener("vite:preloadError", (e) => {
  const KEY = "accord.reloadedForDeploy";
  if (sessionStorage.getItem(KEY) === location.pathname) return;
  sessionStorage.setItem(KEY, location.pathname);
  e.preventDefault();
  location.reload();
});

// 바꾸기(mutation)가 성공했을 때만 다른 탭에 알린다. 미리보기처럼 POST로 읽는 query까지 알리면 두 탭이 서로 다시 불러오기를 주고받는다.
const queryClient = new QueryClient({ mutationCache: new MutationCache({ onSuccess: () => announceChange() }), defaultOptions: { queries: { refetchOnWindowFocus: true, retry: (n, e) => n < 1 && !(e instanceof ApiError && e.status >= 400 && e.status < 500) } } });

// 다른 탭에서 무언가 바꾸면 이 탭이 보고 있는 것을 다시 불러온다.
onOtherTabChange(() => void queryClient.invalidateQueries());

function AccordApp() {
  const mode = useResolvedTheme();
  const slug = useAstryxThemeSlug();
  return (
    <Theme theme={themes[slug]} mode={mode}>
      <QueryClientProvider client={queryClient}>
        <I18nBridge />
        <RouterProvider router={router} />
      </QueryClientProvider>
    </Theme>
  );
}

const returnTo = finishOAuthReturn();
if (returnTo) window.location.replace(returnTo);
else createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AccordApp />
  </StrictMode>,
);
