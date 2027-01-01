# easy-llm-wiki Specification

## Purpose

Accord의 3번 기둥인 초보자용 LLM Wiki는 서버 내장 LLM 없이도 1분 AI 대화 부트스트랩과 외부 에이전트·MCP 기반의 `L3 -> L2 -> L1` 정리 제안으로 개인·팀 지식 위키를 운영한다.

## Requirements

### Requirement: One-Minute AI Chat Bootstrap
The system SHALL provide a copyable extraction prompt for external AI chat tools and an endpoint (`POST /api/w/{ws}/bootstrap/parse`) that archives the pasted response verbatim in an immutable `L3` note and creates a single pending approval proposal using deterministic parsing (requiring no built-in server LLM).

#### Scenario: Bootstrapping roles, goals, projects, and wiki from pasted chat summary
- **WHEN** a user pastes a structured Markdown or JSON summary from ChatGPT, Claude, or Gemini into the bootstrap modal
- **THEN** the server saves the verbatim text to `30-Chronicle/bootstrap-*.md` (`layer: l3`, `immutable: true`)
- **AND** generates a pending proposal containing roles, goals, projects, tasks, people pages, and `L1` briefings for human review

### Requirement: Agent-Assisted Three-Layer Chronicle Protection (L1 / L2 / L3)
The system SHALL separate wiki notes into `l1` briefings (`12,000`-character soft budget), `l2` compiled project/person/guide/persona pages (`Current`, cited `History`, `Open Questions`), and `l3` append-only immutable raw logs, with `L3 -> L2 -> L1` distillation driven by external agents via MCP (`accord_propose_dream`) or optional external workflow templates rather than an embedded server LLM.

#### Scenario: Protecting immutable L3 raw logs
- **WHEN** any client attempts to overwrite or delete an `immutable` `l3` note via `PATCH`, `DELETE`, or MCP `wiki_write`
- **THEN** the server rejects the request with HTTP `403` and requires appending via `POST /episodes` or MCP `accord_log_episode`
