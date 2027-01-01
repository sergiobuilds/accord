// AI 대화 1분 신년계획 부트스트랩, 승인함(CodeDiff 전→후 비교 & 원클릭 되돌리기), L3 원본 기록 모달.
// Meta Astryx (@astryxdesign/core) Dialog · DialogHeader · CodeDiff · CheckboxInput · SegmentedControl · Button · Badge · EmptyState · StatusDot 기반.
import { useEffect, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { CodeDiff } from "@astryxdesign/core/CodeDiff";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Divider } from "@astryxdesign/core/Divider";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { Section } from "@astryxdesign/core/Section";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { HStack, VStack } from "@astryxdesign/core/Stack";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import {
  getMasterBootstrapPrompt,
  getSampleBootstrapAnswer,
  type DreamOp,
  type DreamProposal,
} from "../lib/q-wiki";
import { useLang } from "../lib/i18n";

const OP_KIND_LABEL: Record<DreamOp["kind"], string> = {
  create_role: "역할",
  create_goal: "신년 목표",
  create_project: "프로젝트",
  create_task: "작업",
  upsert_wiki: "위키 문서",
};

const EMPTY_BEFORE_SENTINELS = new Set([
  "",
  "(없음)",
  "(신규 문서)",
  "(none)",
  "(new document)",
]);

export function normalizeDiffBefore(before: string | null | undefined): string | null {
  const trimmed = (before ?? "").trim();
  if (!trimmed || EMPTY_BEFORE_SENTINELS.has(trimmed.toLowerCase())) return null;
  return before ?? null;
}

function payloadStr(payload: Record<string, unknown> | undefined, key: string): string {
  const v = payload?.[key];
  return typeof v === "string" ? v.trim() : "";
}

/**
 * Anti-spoofing diff formatter: always derives the visible target path and after-content
 * from the real executable `op.payload` rather than caller-supplied cosmetic `op.after`.
 */
export function buildOpDiffSource(op: DreamOp): { path: string; before: string | null; after: string; isL1: boolean } {
  const payload = op.payload ?? {};
  const kindLabel = OP_KIND_LABEL[op.kind] ?? op.kind;
  const before = normalizeDiffBefore(op.before);

  if (op.kind === "upsert_wiki") {
    const targetPath = payloadStr(payload, "path") || op.label;
    const layer = (payloadStr(payload, "layer") || "l2").toLowerCase();
    const entityKind = payloadStr(payload, "entityKind");
    const projectId = payloadStr(payload, "projectId");
    const title = payloadStr(payload, "title");
    const rawContent = typeof payload.content === "string" ? payload.content : null;
    const metaParts = [layer.toUpperCase()];
    if (entityKind) metaParts.push(entityKind);
    if (projectId) metaParts.push(`project:${projectId}`);
    const after = rawContent !== null
      ? (title && !rawContent.trimStart().startsWith("#") ? `# ${title}\n\n${rawContent}` : rawContent)
      : (op.after || "");
    return {
      path: `${kindLabel} / ${targetPath} [${metaParts.join(" · ")}]`,
      before,
      after,
      isL1: layer === "l1",
    };
  }

  if (op.kind === "create_task") {
    const title = payloadStr(payload, "title");
    const lines: string[] = [];
    if (title) lines.push(`title: ${title}`);
    const projectId = payloadStr(payload, "projectId") || payloadStr(payload, "projectKey");
    if (projectId) lines.push(`project: ${projectId}`);
    const plannedOn = payloadStr(payload, "plannedOn");
    if (plannedOn) lines.push(`plannedOn: ${plannedOn}`);
    const dueOn = payloadStr(payload, "dueOn");
    if (dueOn) lines.push(`dueOn: ${dueOn}`);
    const desc = payloadStr(payload, "description");
    if (desc) lines.push(`description: ${desc}`);
    return {
      path: `${kindLabel} / ${title || op.label}`,
      before,
      after: lines.length ? lines.join("\n") : (op.after || ""),
      isL1: false,
    };
  }

  if (op.kind === "create_project") {
    const name = payloadStr(payload, "name");
    const key = payloadStr(payload, "key");
    const summary = payloadStr(payload, "summary");
    const lines: string[] = [];
    if (key) lines.push(`key: ${key}`);
    if (name) lines.push(`name: ${name}`);
    if (summary) lines.push(`summary: ${summary}`);
    return {
      path: `${kindLabel} / ${key ? `${key} · ${name || op.label}` : (name || op.label)}`,
      before,
      after: lines.length ? lines.join("\n") : (op.after || ""),
      isL1: false,
    };
  }

  if (op.kind === "create_goal") {
    const title = payloadStr(payload, "title");
    const statement = payloadStr(payload, "statement");
    const dueOn = payloadStr(payload, "dueOn");
    const lines: string[] = [];
    if (title) lines.push(`title: ${title}`);
    if (statement) lines.push(`statement: ${statement}`);
    if (dueOn) lines.push(`dueOn: ${dueOn}`);
    return {
      path: `${kindLabel} / ${title || op.label}`,
      before,
      after: lines.length ? lines.join("\n") : (op.after || ""),
      isL1: false,
    };
  }

  if (op.kind === "create_role") {
    const name = payloadStr(payload, "name");
    const statement = payloadStr(payload, "statement");
    const lines: string[] = [];
    if (name) lines.push(`name: ${name}`);
    if (statement) lines.push(`statement: ${statement}`);
    return {
      path: `${kindLabel} / ${name || op.label}`,
      before,
      after: lines.length ? lines.join("\n") : (op.after || ""),
      isL1: false,
    };
  }

  return {
    path: `${kindLabel} / ${op.label}`,
    before,
    after: Object.keys(payload).length ? JSON.stringify(payload, null, 2) : (op.after || ""),
    isL1: false,
  };
}

export function getAppliedOpIdSet(proposal: DreamProposal): Set<string> | null {
  const raw = proposal.snapshot?.appliedOpIds;
  if (!Array.isArray(raw)) return null;
  return new Set(raw.map((id) => String(id)));
}

const OP_KIND_DOT: Record<DreamOp["kind"], "neutral"> = {
  create_role: "neutral",
  create_goal: "neutral",
  create_project: "neutral",
  create_task: "neutral",
  upsert_wiki: "neutral",
};

const STATUS_LABEL: Record<DreamProposal["status"], string> = {
  pending: "승인 대기",
  applied: "반영 완료",
  reverted: "되돌림 완료",
  rejected: "거절됨",
};

const STATUS_VARIANT: Record<DreamProposal["status"], "neutral" | "error"> = {
  pending: "neutral",
  applied: "neutral",
  reverted: "neutral",
  rejected: "error",
};

export function BootstrapModal({
  open,
  pending,
  onClose,
  onSubmit,
  onToast,
}: {
  open: boolean;
  pending: boolean;
  onClose: () => void;
  onSubmit: (rawText: string, sourcePlatform: string) => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const lang = useLang();
  const bootstrapPrompt = getMasterBootstrapPrompt(lang);
  const sampleAnswer = getSampleBootstrapAnswer(lang);
  const [platform, setPlatform] = useState("ChatGPT");
  const [rawText, setRawText] = useState("");
  const [promptOpen, setPromptOpen] = useState(true);

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(bootstrapPrompt);
      onToast("추출 프롬프트를 복사했어요. ChatGPT·Claude·Gemini에 붙여넣어 보세요.");
    } catch {
      onToast("프롬프트 복사에 실패했어요.");
    }
  };

  return (
    <Dialog
      isOpen={open}
      onOpenChange={(next) => { if (!next) onClose(); }}
      width={760}
      maxHeight="86dvh"
      padding={4}
      purpose="form"
    >
      <form
        style={{ display: "contents" }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!rawText.trim()) return;
          void onSubmit(rawText, platform);
        }}
      >
        <Layout
          height="fill"
          header={
            <DialogHeader
              title="AI 대화로 1분 만에 위키 + 신년 계획 세팅"
              subtitle="기존 AI 대화를 L3 원본 기록에 보관하고, L1 브리핑 · ledger · L2 위키 정리 제안을 승인함에 올립니다."
              onOpenChange={(next) => { if (!next) onClose(); }}
              hasDivider
            />
          }
          footer={
            <LayoutFooter hasDivider>
              <div className="wk-dialog-foot">
                <Text type="supporting" color="secondary">
                  바로 덮어쓰지 않아요. 승인함에서 체크한 항목만 반영됩니다.
                </Text>
                <HStack gap={2}>
                  <Button type="button" variant="ghost" size="sm" label="취소" onClick={onClose} />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={pending}
                    isDisabled={!rawText.trim()}
                    label={pending ? "정리 분석 중…" : "L3 저장 및 제안 미리보기"}
                  />
                </HStack>
              </div>
            </LayoutFooter>
          }
        >
          <LayoutContent isScrollable>
            <VStack gap={4}>
              <Section variant="muted" padding={3}>
                <VStack gap={2}>
                  <div className="wk-boot-step-head">
                    <Text type="body" weight="semibold">1단계 · 추출 프롬프트 복사</Text>
                    <HStack gap={1.5}>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        label={promptOpen ? "접기" : "프롬프트 보기"}
                        onClick={() => setPromptOpen((v) => !v)}
                      />
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        label="프롬프트 복사"
                        onClick={() => void copyPrompt()}
                      />
                    </HStack>
                  </div>
                  {promptOpen ? <pre className="wk-boot-prompt">{bootstrapPrompt}</pre> : null}
                </VStack>
              </Section>

              <VStack gap={2}>
                <div className="wk-boot-step-head">
                  <Text type="body" weight="semibold">2단계 · AI 답변 붙여넣기 (L3 원본 저장 → 승인함 미리보기)</Text>
                  <HStack gap={1.5} vAlign="center">
                    <select className="field" aria-label="AI 플랫폼" value={platform} onChange={(e) => setPlatform(e.target.value)}>
                      <option value="ChatGPT">ChatGPT</option>
                      <option value="Claude">Claude</option>
                      <option value="Gemini">Gemini</option>
                      <option value="Grok">Grok</option>
                    </select>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      label="예시 채우기"
                      onClick={() => {
                        setRawText(sampleAnswer);
                        onToast("예시 답변을 채웠어요. 바로 분석해 볼 수 있어요.");
                      }}
                    />
                  </HStack>
                </div>
                <TextArea
                  label="AI 답변 원문"
                  isLabelHidden
                  width="100%"
                  rows={7}
                  placeholder="AI가 정리해 준 Markdown 또는 JSON 답변을 여기에 그대로 붙여넣으세요…"
                  value={rawText}
                  onChange={setRawText}
                />
              </VStack>
            </VStack>
          </LayoutContent>
        </Layout>
      </form>
    </Dialog>
  );
}

export function DreamApprovalModal({
  open,
  proposals,
  busy,
  onClose,
  onApply,
  onRevert,
  onReject,
}: {
  open: boolean;
  proposals: DreamProposal[];
  busy: boolean;
  onClose: () => void;
  onApply: (id: string, selectedOpIds: string[]) => Promise<void>;
  onRevert: (id: string) => Promise<void>;
  onReject: (id: string) => Promise<void>;
}) {
  const [checkedMap, setCheckedMap] = useState<Record<string, Record<string, boolean>>>({});
  const [diffMode, setDiffMode] = useState<"unified" | "split">("unified");

  useEffect(() => {
    setCheckedMap((prev) => {
      const next = { ...prev };
      for (const p of proposals) {
        const appliedSet = (p.status === "applied" || p.status === "reverted") ? getAppliedOpIdSet(p) : null;
        if (appliedSet) {
          const opsObj: Record<string, boolean> = {};
          for (const op of p.ops) opsObj[op.id] = appliedSet.has(op.id);
          next[p.id] = opsObj;
        } else if (!next[p.id]) {
          const opsObj: Record<string, boolean> = {};
          for (const op of p.ops) opsObj[op.id] = true;
          next[p.id] = opsObj;
        }
      }
      return next;
    });
  }, [proposals]);

  const toggleOp = (pid: string, oid: string, checked: boolean) => {
    setCheckedMap((prev) => ({
      ...prev,
      [pid]: { ...(prev[pid] ?? {}), [oid]: checked },
    }));
  };

  return (
    <Dialog
      isOpen={open}
      onOpenChange={(next) => { if (!next) onClose(); }}
      width={860}
      maxHeight="88dvh"
      padding={4}
      purpose="info"
    >
      <Layout
        height="fill"
        header={
          <DialogHeader
            title="승인함"
            subtitle="체크해 승인한 항목만 ledger와 위키에 반영됩니다. 반영 후에도 버튼 한 번으로 되돌릴 수 있어요."
            onOpenChange={(next) => { if (!next) onClose(); }}
            hasDivider
            endContent={
              <SegmentedControl
                size="sm"
                label="비교 보기 방식"
                value={diffMode}
                onChange={(v) => setDiffMode(v === "split" ? "split" : "unified")}
              >
                <SegmentedControlItem value="unified" label="통합" />
                <SegmentedControlItem value="split" label="분할" />
              </SegmentedControl>
            }
          />
        }
      >
        <LayoutContent isScrollable>
          {proposals.length === 0 ? (
            <EmptyState
              isCompact
              title="도착한 변경 제안이 없어요"
              description="AI 신년계획 부트스트랩이나 MCP accord_propose_dream으로 제안을 올려 보세요."
            />
          ) : (
            <VStack gap={4}>
              {proposals.map((p) => {
                const opChecks = checkedMap[p.id] ?? {};
                const selectedIds = p.ops.filter((op) => opChecks[op.id] !== false).map((op) => op.id);
                return (
                  <div key={p.id} className={`wk-dream-card status-${p.status}`}>
                    <div className="wk-dream-card-head">
                      <VStack gap={0.5}>
                        <HStack gap={2} vAlign="center">
                          <Badge variant={STATUS_VARIANT[p.status]} label={STATUS_LABEL[p.status]} />
                          <Text type="body" weight="semibold">{p.title}</Text>
                        </HStack>
                        <Text type="supporting" color="secondary">
                          {p.createdByName} · {p.sourceKind} · {p.createdAt.slice(0, 16).replace("T", " ")}
                        </Text>
                      </VStack>
                      <HStack gap={1.5} vAlign="center">
                        {p.status === "pending" ? (
                          <>
                            <Button type="button" variant="ghost" size="sm" isDisabled={busy} label="거절" onClick={() => void onReject(p.id)} />
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              isLoading={busy}
                              isDisabled={selectedIds.length === 0}
                              label={`선택 항목 반영 (${selectedIds.length}/${p.ops.length})`}
                              onClick={() => void onApply(p.id, selectedIds)}
                            />
                          </>
                        ) : null}
                        {p.status === "applied" ? (
                          <Button type="button" variant="secondary" size="sm" isDisabled={busy} label="원클릭 되돌리기" onClick={() => void onRevert(p.id)} />
                        ) : null}
                      </HStack>
                    </div>

                    {p.summary ? <Text type="body" color="secondary" size="sm">{p.summary}</Text> : null}
                    <Divider variant="subtle" />

                    <VStack gap={3}>
                      {p.ops.map((op, idx) => {
                        const appliedSet = (p.status === "applied" || p.status === "reverted") ? getAppliedOpIdSet(p) : null;
                        const checked = appliedSet ? appliedSet.has(op.id) : opChecks[op.id] !== false;
                        const diff = buildOpDiffSource(op);
                        return (
                          <div key={`${op.id || "op"}-${idx}`} className="wk-diff-card">
                            <div className="wk-diff-head-row">
                              <CheckboxInput
                                size="sm"
                                label={op.label}
                                description={op.summary || undefined}
                                value={checked}
                                isDisabled={p.status !== "pending"}
                                onChange={(next) => toggleOp(p.id, op.id, next)}
                              />
                              <span className="wk-diff-kind">
                                {diff.isL1 ? <Badge variant="error" label="L1" /> : null}
                                <StatusDot variant={OP_KIND_DOT[op.kind] ?? "neutral"} label={OP_KIND_LABEL[op.kind] ?? op.kind} />
                                <span>{OP_KIND_LABEL[op.kind] ?? op.kind}</span>
                              </span>
                            </div>
                            <CodeDiff
                              viewMode={diffMode}
                              hasLineNumbers={false}
                              isWrapped
                              collapsible={false}
                              source={{
                                path: diff.path,
                                before: diff.before,
                                after: diff.after,
                              }}
                            />
                          </div>
                        );
                      })}
                    </VStack>
                  </div>
                );
              })}
            </VStack>
          )}
        </LayoutContent>
      </Layout>
    </Dialog>
  );
}

export function QuickEpisodeModal({
  open,
  projects,
  pending,
  onClose,
  onSubmit,
}: {
  open: boolean;
  projects: { id: string; key: string; name: string }[];
  pending: boolean;
  onClose: () => void;
  onSubmit: (data: { kind: string; title: string; content: string; projectId: string | null }) => Promise<void>;
}) {
  const [kind, setKind] = useState("decision");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [projectId, setProjectId] = useState("");

  return (
    <Dialog
      isOpen={open}
      onOpenChange={(next) => { if (!next) onClose(); }}
      width={520}
      padding={4}
      purpose="form"
    >
      <form
        style={{ display: "contents" }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim() || !content.trim()) return;
          void onSubmit({ kind, title: title.trim(), content: content.trim(), projectId: projectId || null }).then(() => {
            setTitle("");
            setContent("");
          });
        }}
      >
        <Layout
          height="auto"
          header={
            <DialogHeader
              title="L3 일일 원본 기록 덧붙이기"
              subtitle="오늘 날짜의 불변 원본 기록(30-Chronicle/YYYY-MM-DD.md) 끝에 시간순으로 추가합니다."
              onOpenChange={(next) => { if (!next) onClose(); }}
              hasDivider
            />
          }
          footer={
            <LayoutFooter hasDivider>
              <div className="wk-dialog-foot" style={{ justifyContent: "flex-end" }}>
                <HStack gap={2}>
                  <Button type="button" variant="ghost" size="sm" label="취소" onClick={onClose} />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={pending}
                    isDisabled={!title.trim() || !content.trim()}
                    label={pending ? "기록 중…" : "L3 원본에 추가"}
                  />
                </HStack>
              </div>
            </LayoutFooter>
          }
        >
          <LayoutContent>
            <VStack gap={3}>
              <HStack gap={2}>
                <select className="field" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="기록 유형">
                  <option value="decision">decision (결정)</option>
                  <option value="correction">correction (교정·교훈)</option>
                  <option value="frustration">frustration (막힘·주의)</option>
                  <option value="observation">observation (관찰)</option>
                  <option value="session_summary">session_summary (세션 요약)</option>
                </select>
                <select className="field" style={{ flex: 1 }} value={projectId} onChange={(e) => setProjectId(e.target.value)} aria-label="연결 프로젝트">
                  <option value="">프로젝트 선택 (선택)</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.key} · {p.name}</option>)}
                </select>
              </HStack>
              <TextInput
                label="제목"
                width="100%"
                hasAutoFocus
                placeholder="한 줄 제목 (예: Pure Blood 단일 바이너리 전환 확정)"
                value={title}
                onChange={setTitle}
              />
              <TextArea
                label="사실과 근거"
                width="100%"
                rows={4}
                placeholder="사실과 근거를 적어 주세요…"
                value={content}
                onChange={setContent}
              />
            </VStack>
          </LayoutContent>
        </Layout>
      </form>
    </Dialog>
  );
}
