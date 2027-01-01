<p align="right">
  <strong>English</strong> | <a href="./README.ko.md">한국어</a>
</p>

# Accord

<p align="center">
  <strong>Agents have harnesses. Now humans need one.</strong>
  <br />
  <sub><strong>Blood-Native Backend</strong> (<code>v0.0.30</code> · 3.2 MiB Linux x86_64 binary · ~3.9 MiB anon / ~7.3 MiB total idle RSS · zero Node/Python/Go/Rust server runtime) + <strong>Meta Astryx Neutral UI</strong><br />Human Harness Planner · Multi-Agent &amp; Team Project <code>ledger</code> · Bilingual (EN/KO) Team Markdown Wiki</sub>
</p>

<p align="center">
  <a href="https://github.com/anomalyco/blood"><img src="https://img.shields.io/badge/Backend-Blood%20v0.0.30-000000.svg" alt="Backend: Blood v0.0.30"></a>
  <a href="https://github.com/sergiobuilds/accord/releases"><img src="https://img.shields.io/badge/Binary-3.2%20MiB%20Linux%20x86__64-111111.svg" alt="Binary: 3.2 MiB Linux x86_64"></a>
  <a href="#blood-native-backend"><img src="https://img.shields.io/badge/Idle%20RAM-~7.3%20MiB%20RSS-222222.svg" alt="Idle RAM: ~7.3 MiB RSS"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache--2.0-444444.svg" alt="License: Apache-2.0"></a>
  <a href="https://github.com/sergiobuilds/accord/actions/workflows/checks.yml"><img src="https://img.shields.io/github/actions/workflow/status/sergiobuilds/accord/checks.yml?branch=main&label=checks" alt="CI Checks"></a>
</p>

<p align="center">
  <a href="#blood-native-backend">Blood-Native Backend</a> ·
  <a href="#why-accord">Why Accord</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#connect-your-agents">MCP &amp; CLI</a> ·
  <a href="./README.ko.md">한국어</a>
</p>

<p align="center">
  <img src="./docs/images/day-planner.png" width="900" alt="Accord Day Planner — Today's Priorities, 10-minute Plan | Do Timebox, and Daily Records in Meta Astryx Neutral UI">
</p>

---

## Blood-Native Backend

Ten days after the OpenCode team (Anomaly) open-sourced [**Blood**](https://github.com/anomalyco/blood) — an AI-first systems programming language — most demos stopped at Doom ports, games, and microbenchmarks. **Accord is a daily-driver multi-user web app powered by a Blood-native backend (`v0.0.30`, with AWS-LC/Argon2 C FFI via `crypto.awslc`), paired with a static React 19 SPA and PostgreSQL 16+.**

| Metric | Accord Blood-Native Server (`server/`) |
|---|---|
| **Backend Language** | **Blood `v0.0.30`** with AWS-LC / reference Argon2 C FFI via `crypto.awslc` (zero Node, Python, Go, or Rust runtime on the server) |
| **Compiled Native Binary** | **3.2 MiB** (`3,353,088 B`) Linux `x86_64` executable (dynamically linked to system `libc.so.6`, Ubuntu 24.04 / glibc `>= 2.36`), serving static React 19 SPA (`web/dist`) + PostgreSQL 16+ |
| **Idle Memory** | **~3.9 MiB** anonymous heap (`RssAnon`) / **~7.3 MiB** total idle `VmRSS` (~23 MiB transient peak during Argon2id login hashing) |
| **Built-In Server Stack** | HTTP router, PostgreSQL 16+ pool, Argon2id auth (`crypto.awslc`), static React 19 SPA host, lossless `.md` ZIP archiver, and **9 native MCP tools** (`/api/mcp`) |
| **Frontend & i18n** | React 19 + **Meta Astryx Neutral** (`@astryxdesign/core`) monochrome UI, auto-detected **English / Korean (`EN / 한국어`)** switcher, installable PWA |

> **Measurement & Pre-Alpha Note**: Memory was measured on an idle `./accord-server` process via `ps -o rss= -p $(pgrep accord-server)` and `/proc/$(pgrep accord-server)/smaps_rollup` (excludes PostgreSQL 16+ process memory). Blood `v0.0.30` and `crypto.awslc` are pre-alpha; terminate TLS at a reverse proxy (`ACCORD_INSECURE_HTTP=0`, `ACCORD_PUBLIC_URL=https://...`).

---

## Why Accord

In one year, AI tooling jumped from better prompts to meta-prompts, context engineering, agent harnesses, verification loops, sub-agent teams, and hierarchical orchestrators. Yet the faster your agents grow, the easier it becomes for the human in the CEO chair to lose sight of their own priorities and what each agent actually decided.

Accord flips the frame with a **Human Harness** — equally complete for **people who never touch AI** and **teams running multiple agents** — built on four pillars:

### 1. Human Harness — Hold Your Own Line, Even with Zero AI

No company runs without a system of record, and no human steering multiple agents stays coherent without one either. Accord gives you a calm, value-centered spine so you steer your work instead of reacting to agent output.

- **One connected spine**: 10 Core Values → Principles & Roles → SMART Goals → Foldable Weekly Focus → ABC Daily Priorities (`✓•‖◎→✕`) → 10-Min `Plan | Do` Timeboxing → Daily Records.
- **AI never ranks your life for you**: No algorithmic "top 3 for today," no hidden demotion of unfinished work. You consciously carry, reschedule, or drop deferred tasks.
- **100% complete without AI**: AI connections are off by default and require zero server API keys. Use Accord purely by hand forever — or connect agents whenever you are ready.

### 2. One `ledger` for You, Your Agents, Your Teammates, and Their Agents

Nobody uses just one AI anymore. You bounce between ChatGPT, Claude, Codex, and local models — while your teammates run their own agents too. Within days, nobody knows who told which agent what, or what decision was made where.

- **Project-scoped canonical `ledger`**: Repos, tasks, board/list/wiki/activity views, CLI activity, and conversation logs live together per project across Web UI, REST API, CLI hooks, and **9 MCP tools** (`/api/mcp`).
- **Approval Queue + One-Click Revert**: MCP tools (`wiki_write`, `accord_propose_dream`) and agent sync tokens stage proposed changes in the Approval Queue with Before/After CodeDiff and per-item checkboxes — human sessions can also edit directly when needed. Approved bundles apply transactionally and can be reverted in one click.

<p align="center">
  <img src="./docs/images/projects-board.png" width="900" alt="Accord Projects Board — shared multi-agent and team project ledger">
</p>

<p align="center">
  <img src="./docs/images/approval-queue.png" width="900" alt="Accord Approval Queue — before/after CodeDiff with checkboxes and one-click revert">
</p>

### 3. Zero-Maintenance LLM Wiki You Won't Quit After 3 Days

Most LLM wikis collapse in a week because designing folder trees and maintaining schemas takes more energy than the real work.

- **1-Minute AI Chat Bootstrap**: Paste the built-in extraction prompt (*"Based on all our conversations so far..."*) into ChatGPT, Claude, or Gemini, drop the reply into Accord, and draft your goals, roles, projects, and people pages in 60 seconds — nothing is saved until you check and approve.
- **Agent-Assisted 3-Layer Flow (`L3 → L2 → L1`)**: Accord has **no built-in server LLM**. Immutable raw logs (`L3`) accumulate safely without overwriting; your connected agents (via MCP `accord_propose_dream` or CLI hooks) distill them into clean project/person/guide pages (`L2`) and a concise core briefing (`L1`, `12,000`-char soft budget), pausing at the Approval Queue before anything lands.

### 4. Fixing Broken Markdown, Heavy Desktop Apps, and Missing Team Sharing

Plain Markdown breaks across viewers; desktop-only note apps require heavy installs on every device, feel clunky on mobile, and cannot share selected projects with teammates by permission.

- **Browser-native 2-pane + collapsible inspector Markdown wiki & PWA (Meta Astryx Neutral UI)**: Clean `[[wikilinks]]`, backlinks, interactive knowledge graph, `⌘K` search, revision restore, and lossless `.md` drag-and-drop import / ZIP export. Installable today as a lightweight PWA; a native Tauri desktop wrapper for direct local-folder `.md` vaults is on the `v0.2` roadmap.
- **Granular team & agent permissions**: Share workspaces and individual projects with teammates by role, and issue scoped `read` or `write` tokens for external agents.

<p align="center">
  <img src="./docs/images/wiki-workspace.png" width="900" alt="Accord Browser Markdown Wiki — clean monochrome Meta Astryx Neutral editorial workspace">
</p>

---

## Quick Start

### Option 1: Docker Compose

```bash
cp .env.example .env
docker compose up -d
```

Open `http://localhost:8787` and create your first account on `/login`.

### Option 2: Prebuilt Linux `x86_64` Binary

> **Platform caveat**: The prebuilt `accord-server` binary on [GitHub Releases](https://github.com/sergiobuilds/accord/releases/latest) targets **Linux `x86_64` on Ubuntu 24.04 (`glibc >= 2.36`)** only (Ubuntu 22.04 with glibc 2.35 is not supported). Prebuilt macOS and Windows binaries are not yet available — use Option 1 (Docker Compose) or Option 3 (Build from Source).

```bash
# 1. Create PostgreSQL 16+ database and apply migrations (idempotent)
createdb -h 127.0.0.1 -U postgres accord
DATABASE_URL="postgres://postgres:accord@127.0.0.1:5432/accord" ./scripts/migrate.sh

# 2. Build static React 19 SPA (requires Node 24 + pnpm 10)
pnpm install --frozen-lockfile && pnpm build:web

# 3. Make downloaded Linux x86_64 binary executable and run from repo root
chmod +x ./accord-server
DATABASE_URL="postgres://postgres:accord@127.0.0.1:5432/accord" \
ACCORD_WEB_DIR="./web/dist" \
ACCORD_INSECURE_HTTP=1 \
./accord-server
```

### Option 3: Build from Source

Prerequisites: PostgreSQL 16+ (`createdb`, `psql`), Node 24 + `pnpm 10`, `clang-18`, `lld-18`, and [Blood `v0.0.30`](https://github.com/anomalyco/blood/releases).

```bash
# 1. Create database & run migrations
createdb -h 127.0.0.1 -U postgres accord
DATABASE_URL="postgres://postgres:accord@127.0.0.1:5432/accord" ./scripts/migrate.sh

# 2. Build frontend
pnpm install --frozen-lockfile && pnpm build:web

# 3. Build Blood-native server (v0.0.30 + clang-18/lld-18)
cd server
BLOOD_CC=clang-18 blood check && BLOOD_CC=clang-18 blood test && BLOOD_CC=clang-18 blood build -o accord-server
cd ..

# 4. Run from repo root
DATABASE_URL="postgres://postgres:accord@127.0.0.1:5432/accord" \
ACCORD_WEB_DIR="./web/dist" \
ACCORD_INSECURE_HTTP=1 \
./server/accord-server
```

### Production HTTPS (Caddy Reverse Proxy)

Terminate TLS in front of Accord and set `ACCORD_INSECURE_HTTP=0` with `ACCORD_PUBLIC_URL=https://accord.example.com`:

```caddyfile
accord.example.com {
  reverse_proxy 127.0.0.1:8787
}
```

---

## Connect Your Agents

Issue a scoped `read` or `write` token in **Settings → Agents · CLI / MCP**:

```bash
claude mcp add --transport http accord http://localhost:8787/api/mcp \
  --header "Authorization: Bearer acc_sync_..."
```

- **9 MCP tools**: `accord_briefing`, `accord_log_episode`, `accord_propose_dream`, `accord_ledger_tree`, `wiki_list`, `wiki_read`, `wiki_write`, `wiki_search`, `tasks_list`.
- **CLI hook** ([`scripts/accord-hook.sh`](scripts/accord-hook.sh), requires `bash`, `curl`, `python3`): appends session decisions and summaries directly to your `L3` workspace logs and project activity.
- **Optional n8n schedule template** ([`workflows/accord-dreaming.n8n.json`](workflows/accord-dreaming.n8n.json)): thin HTTP schedule skeleton meant to connect your own external LLM distillation node; always stops at human approval.

---

## Documentation & Architecture

- Vision & Design Principles: [`intent.md`](intent.md) · [`ARCHITECTURE.md`](ARCHITECTURE.md)
- Specs (OpenSpec `2.4.1`): [`openspec/specs/`](openspec/specs/)
- System, ERD & Pipeline Diagrams (D2 `v0.12.1`): [`docs/architecture/`](docs/architecture/)
- Contributing, Conduct & Security: [`CONTRIBUTING.md`](CONTRIBUTING.md) · [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) · [`SECURITY.md`](SECURITY.md) · [`CHANGELOG.md`](CHANGELOG.md)
- Agent-Readable Entry Point: [`llms.txt`](llms.txt)

## License

Licensed under [Apache-2.0](LICENSE). See [NOTICE](NOTICE), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), and [TRADEMARK.md](TRADEMARK.md).
