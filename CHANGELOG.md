# Changelog

All notable changes to Accord are documented in this file.

## [0.1.0] - 2027-01-01

### Added

- **Human Harness Planner**: 10 Core Values, Principles & Roles, SMART Goals, foldable Weekly Focus bookmark, Daily Execution (`DAY`, `WEEK`, `MONTH` with ABC priorities `✓•‖◎→✕` and 10-minute `Plan | Do` timeboxing), Backlog, and Records — 100% usable with zero AI.
- **Shared Multi-Agent & Team Project Ledger**: Workspace & per-project visibility (`workspace` / `members`), Board/List/Wiki/Activity views, scoped `read` / `write` sync tokens, CLI hook (`scripts/accord-hook.sh`), and 9 MCP tools (`/api/mcp`).
- **Approval Queue & One-Click Revert**: Human-in-the-loop review for MCP (`wiki_write`, `accord_propose_dream`) and agent sync-token proposals with before/after CodeDiff, per-item checkboxes, transactional apply, and one-click revert (human sessions can also edit directly).
- **Browser Markdown Wiki**: 2-pane + collapsible inspector workspace, 1-minute AI chat bootstrap, immutable `L3` raw logs, agent-assisted / MCP-driven `L2` compiled pages and `L1` core briefing (`12,000`-char soft budget, no built-in server LLM), `[[wikilinks]]`, backlinks, force-directed knowledge graph, revision history restore, `.md` drag-and-drop import, and ZIP export.
- **Blood-Native Backend (`v0.0.30`)**: `3.2 MiB` (`3,353,088 B`) Linux `x86_64` native binary (with AWS-LC and reference Argon2 C FFI via `crypto.awslc`; `~3.9 MiB` anon heap / `~7.3 MiB` total idle RSS, `~23 MiB` Argon2id login peak) serving REST API, PostgreSQL 16+ pool (3 clean SQL migrations `0001`–`0003`), Argon2id auth, static React 19 SPA, ZIP archiving, and 9 MCP tools with zero Node/Python/Go/Rust server runtime.
- **Meta Astryx Neutral UI & Bilingual EN/KO**: Monochrome React 19 interface built on Meta Astryx (`@astryxdesign/core` + `@astryxdesign/theme-neutral`), automatic browser language detection with 1-click `한국어 / EN` switching, PWA support, and automated design guard tests (`web/tests/design-guard.test.ts`).
