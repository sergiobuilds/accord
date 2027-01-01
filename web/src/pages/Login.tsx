import { useSearch } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { Divider } from "@astryxdesign/core/Divider";
import { VStack } from "@astryxdesign/core/Layout";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Heading, Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { api, ApiError } from "../lib/api";
import { announceSessionChange, loginDestination, markOAuthStart } from "../lib/privacy";
import { authOptions } from "../lib/authOptions";
import { Logo } from "../components/Logo";
import { setLang, useLang } from "../lib/i18n";

const GOOGLE_ERRORS: Record<string, string> = {
  "not-allowed": "허용된 Google 계정이 아니에요.",
  google: "Google 로그인을 마치지 못했어요. 다시 해 주세요.",
};

export function LoginPage() {
  const lang = useLang();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(() => GOOGLE_ERRORS[new URLSearchParams(window.location.search).get("error") ?? ""] ?? null);
  const opts = useQuery({ queryKey: ["auth-options"], queryFn: () => api<unknown>("/auth/options") });
  const o = authOptions(opts.isSuccess ? opts.data : undefined);
  const [busy, setBusy] = useState(false);
  const { next } = useSearch({ from: "/login" });
  const destination = loginDestination(next);
  // 이미 들어와 있으면 로그인 칸 대신 가려던 곳(없으면 첫 화면)으로 보낸다.
  const signedIn = useQuery({ queryKey: ["login-me"], queryFn: () => api("/me"), retry: false, staleTime: 0 });
  useEffect(() => {
    if (signedIn.isSuccess && signedIn.isFetchedAfterMount) window.location.replace(destination);
  }, [signedIn.isSuccess, signedIn.isFetchedAfterMount, destination]);

  const submit = async (e: React.FormEvent, dev = false) => {
    e.preventDefault();
    if (dev ? !o.dev : mode === "register" ? !o.register : !o.password) return;
    setBusy(true);
    setError(null);
    try {
      if (dev) await api("/auth/dev-login", { method: "POST", body: JSON.stringify({ email }) });
      else if (mode === "register") await api("/auth/register", { method: "POST", body: JSON.stringify({ email, password, displayName }) });
      else await api("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      announceSessionChange();
      window.location.replace(destination);
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) setError("로그인 시도가 많아요. 잠시 뒤 다시 시도해 주세요.");
      else if (err instanceof ApiError && err.status === 409) setError("이미 가입된 이메일이에요. 로그인으로 들어가 주세요.");
      else if (err instanceof ApiError && err.status === 422) setError(err.message || "입력값을 다시 확인해 주세요.");
      else if (err instanceof ApiError && err.status === 401) setError("이메일과 비밀번호를 확인해 주세요.");
      else setError(mode === "register" ? "계정을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요." : "로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Center axis="both" padding={6} className="login-screen">
      <div className="login-col">
        <VStack gap={4} hAlign="center">
          <div style={{ alignSelf: "flex-end" }}>
            <SegmentedControl
              size="sm"
              label="Language"
              value={lang}
              onChange={(v) => setLang(v === "en" ? "en" : "ko")}
            >
              <SegmentedControlItem value="ko" label="한국어" />
              <SegmentedControlItem value="en" label="EN" />
            </SegmentedControl>
          </div>
          <VStack gap={1.5} hAlign="center">
            <Logo size={28} />
            <Text type="body" color="secondary" size="sm" justify="center">
              에이전트엔 하네스가 있다. 이제 인간에게 필요하다.
            </Text>
          </VStack>

          <Card padding={6} elevation="low" width="100%">
            <form onSubmit={submit}>
              <VStack gap={4} hAlign="stretch">
                <div className="login-head-row">
                  <Heading level={2} accessibilityLevel={1}>
                    {mode === "register" ? "새 계정" : "로그인"}
                  </Heading>
                  {o.register ? (
                    <SegmentedControl
                      size="sm"
                      label="인증 방식"
                      value={mode}
                      onChange={(v) => { setMode(v === "register" ? "register" : "login"); setError(null); }}
                    >
                      <SegmentedControlItem value="login" label="로그인" />
                      <SegmentedControlItem value="register" label="새 계정" />
                    </SegmentedControl>
                  ) : null}
                </div>

                {error ? <Banner status="error" title={error} container="card" /> : null}

                {o.google && mode === "login" ? (
                  <VStack gap={2} hAlign="stretch">
                    <a className="btn btn-primary login-google-btn" href="/api/auth/google/start" onClick={() => markOAuthStart(destination)}>
                      Google 계정으로 들어가기
                    </a>
                    <Text type="supporting" color="secondary">
                      초대를 받았다면 7일 안에 초대받은 주소로 Google에 로그인해 주세요.
                    </Text>
                  </VStack>
                ) : null}

                {mode === "register" ? (
                  <TextInput
                    label="이름"
                    type="text"
                    size="md"
                    width="100%"
                    value={displayName}
                    onChange={setDisplayName}
                    placeholder="홍길동"
                  />
                ) : null}

                {o.password || o.dev || o.register ? (
                  <TextInput
                    label="이메일"
                    type="email"
                    size="md"
                    width="100%"
                    value={email}
                    onChange={setEmail}
                    placeholder="name@example.com"
                    hasAutoFocus={!o.google}
                  />
                ) : null}

                {o.password || mode === "register" ? (
                  <TextInput
                    label={mode === "register" ? "비밀번호 (8자 이상)" : "비밀번호"}
                    type="password"
                    size="md"
                    width="100%"
                    value={password}
                    onChange={setPassword}
                    placeholder="비밀번호를 입력해 주세요"
                  />
                ) : null}

                {o.password || mode === "register" ? (
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    width="100%"
                    isLoading={busy}
                    label={mode === "register" ? "계정 만들고 시작하기" : "비밀번호로 로그인"}
                  />
                ) : null}

                {o.dev && mode === "login" ? (
                  <>
                    <Divider variant="subtle" label="또는" />
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      width="100%"
                      isDisabled={busy}
                      label="비밀번호 없이 개발용으로 들어가기"
                      onClick={(e) => void submit(e as unknown as React.FormEvent, true)}
                    />
                  </>
                ) : null}

                {opts.isPending ? (
                  <Text type="supporting" color="secondary" justify="center">로그인 방법을 확인하고 있어요.</Text>
                ) : opts.isError ? (
                  <Button type="button" variant="secondary" size="sm" width="100%" label="로그인 방법 다시 불러오기" onClick={() => void opts.refetch()} />
                ) : !o.google && !o.password && !o.dev && !o.register ? (
                  <Banner status="warning" title="이 주소에서는 아직 로그인할 방법이 없어요." container="card" />
                ) : null}
              </VStack>
            </form>
          </Card>

          <Text type="supporting" color="secondary" justify="center">
            <a href="/about.html" className="login-foot-link">소개</a>
            {" · "}
            <a href="/privacy.html" className="login-foot-link">개인정보처리방침</a>
            {" · "}
            <a href="/terms.html" className="login-foot-link">서비스 약관</a>
          </Text>
        </VStack>
      </div>
    </Center>
  );
}
