# web-markdown-workspace Specification

## Purpose

Accord의 4번 기둥인 웹 마크다운 워크스페이스는 깨지는 마크다운, 무거운 데스크톱 앱 설치, 팀 공유 불가 문제를 Meta Astryx Neutral 기반 2-pane + 접이식 인스펙터 위키와 Blood 네이티브 백엔드(`v0.0.30`) 웹앱으로 해결한다.

## Requirements

### Requirement: Browser-Native 2-Pane Markdown Workspace with Team Permissions
The system SHALL render a responsive **2-pane + collapsible inspector** Markdown editor and reader styled with **Meta Astryx Neutral** semantic tokens (`design/tokens.css`), featuring `[[wikilinks]]`, backlinks, interactive knowledge graph, `⌘K` search, revision history with one-click restore, lossless `.md` ZIP export/import, and workspace/project-level sharing permissions.

#### Scenario: Restoring an older wiki revision
- **WHEN** a workspace member clicks Restore on an earlier revision of a mutable wiki note
- **THEN** the server preserves the previous state as a new revision and restores the chosen revision cleanly

### Requirement: Blood-Native Runtime with Static SPA and PostgreSQL
The system SHALL serve all HTTP APIs, Argon2id authentication (via AWS-LC/Argon2 C FFI in `crypto.awslc`), static React 19 web assets (`web/dist`), ZIP archive generation, and 9 MCP JSON-RPC 2.0 tools (`/api/mcp`) from one compiled Blood (`v0.0.30`) Linux `x86_64` binary backed by PostgreSQL 16+, with zero Node/Python/Go/Rust server runtime.

#### Scenario: Serving web app and API from the native Blood binary
- **WHEN** `accord-server` starts with `DATABASE_URL` and `ACCORD_WEB_DIR`
- **THEN** the compiled Blood binary serves both `/api/*` and the static React 19 SPA directly against PostgreSQL 16+
