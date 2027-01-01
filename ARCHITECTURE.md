# Architecture Overview

Accord is a self-hosted web application combining a value-centered Human Harness planner, a shared project ledger, and a 3-layer Markdown wiki.

## 1. Runtime Topology

1.1 **Backend (`server/`)**: Blood-native (`v0.0.30`, with AWS-LC and reference Argon2 C FFI via `crypto.awslc`) Linux `x86_64` executable (`accord-server`, `3.2 MiB` / `3,353,088 B`, `~3.9 MiB` anonymous heap / `~7.3 MiB` total idle RSS, `~23 MiB` Argon2id login peak) providing REST APIs, Argon2id authentication, scoped Bearer tokens (`read`/`write`), static React 19 SPA hosting, lossless `.md` ZIP archives, and a 9-tool MCP JSON-RPC 2.0 endpoint (`/api/mcp`). TLS terminates at a reverse proxy (`ACCORD_INSECURE_HTTP=0`, `ACCORD_PUBLIC_URL=https://...`).

1.2 **Frontend (`web/`, `@accord/web`)**: React 19 + TanStack Router + TanStack Query + Vite, styled strictly through **Meta Astryx Neutral** (`@astryxdesign/core`) and semantic CSS variables in `design/tokens.css`, with a **2-pane + collapsible inspector** Markdown wiki and Board/List/Wiki/Activity project views.

1.3 **Database (`migrations/`)**: PostgreSQL 16+ initialized from 3 clean SQL migrations (`0001`–`0003`, 38 active tables) serving as the single canonical ledger (`users`, `sessions`, `workspaces`, `workspace_members`, `sync_tokens`, `life_roles`, `core_values`, `mission_versions`, `goals`, `compass_weeks`, `compass_goals`, `projects`, `tasks`, `wiki_notes`, `wiki_revisions`, `dream_proposals`, `agent_sessions`).

1.4 **Agent & Workflow Integration**:

1.4.1 MCP clients (Claude Code, Codex, Antigravity) connect to `/api/mcp` with scoped tokens; MCP `wiki_write` and `accord_propose_dream` stage proposals in `dream_proposals`, while human sessions can also edit directly. Approved bundles apply and revert transactionally.

1.4.2 `scripts/accord-hook.sh` streams CLI session summaries and decisions to `POST /api/w/{ws}/episodes` (`L3` immutable log).

1.4.3 `workflows/accord-dreaming.n8n.json` is an optional n8n `3.7.9` schedule template designed to connect an external LLM distillation node; Accord has no built-in server LLM, and all proposals pause at human approval.

## 2. Visual Architecture Models (D2 `v0.12.1`)

2.1 System Context & Containers: [01-system-architecture.d2](docs/architecture/01-system-architecture.d2)

2.2 Data Schema ERD: [02-data-erd.d2](docs/architecture/02-data-erd.d2)

2.3 Human–AI Approval & Revert Sequence: [03-pipeline-sequence.d2](docs/architecture/03-pipeline-sequence.d2)
