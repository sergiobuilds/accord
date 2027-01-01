# shared-ledger Specification

## Purpose

Accord의 2번 기둥인 공유 `ledger`는 3-기둥 UI(플래너 · 프로젝트 · 위키)의 프로젝트 축에서 나, 내 에이전트, 팀원, 그리고 팀원의 에이전트가 여러 AI 도구에 흩어진 대화와 작업을 프로젝트 단위(Board / List / Wiki / Activity)로 통합 관리하고 사람 합의로만 에이전트 제안을 반영하도록 보장한다.

## Requirements

### Requirement: Project-Scoped Shared Ledger with Scoped Access
The system SHALL maintain one canonical PostgreSQL 16+ project `ledger` (3 clean SQL migrations `0001`–`0003`) shared across web UI (Board, List, Wiki, Activity), REST API, CLI hooks, and 9 MCP tools (`/api/mcp`), enforcing workspace isolation, project visibility (`workspace` / `members`), and `read`/`write` token scopes.

#### Scenario: Read-only agent token attempts mutation or cross-workspace access
- **WHEN** an agent sends a mutation request or accesses another workspace with a `read`-scoped Bearer token
- **THEN** the server rejects the request with HTTP `403` (mutation) or `404` (cross-workspace)

#### Scenario: Agent write token routes wiki edits through proposals while human sessions can edit directly
- **WHEN** an agent calls MCP `wiki_write` or `accord_propose_dream` with a `write`-scoped sync token
- **THEN** the server stages the change in `dream_proposals` rather than overwriting wiki notes directly, while direct REST wiki mutations and destructive workspace/project deletes require an authenticated human session

### Requirement: Human-Approved Change Proposals with Transactional Apply and Revert
The system SHALL store every AI-proposed ledger or wiki change in `dream_proposals` as `pending` validated Before/After diffs, apply only operations explicitly checked by a human inside a SQL transaction (`BEGIN` / `SELECT ... FOR UPDATE` / `COMMIT`), persist `appliedOpIds` and a before-snapshot, and support transactional one-click revert.

#### Scenario: Selective transactional approval and one-click revert
- **WHEN** a user selects a subset of operations in a pending proposal and approves
- **THEN** the server locks the proposal row, applies only the selected operations inside one SQL transaction, stores the before-snapshot and `appliedOpIds`, and marks the proposal `applied`
- **AND** when the user triggers Revert, the server transactionally restores the before-snapshot and marks the proposal `reverted`
