<p align="right">
  <a href="./README.md">English</a> | <strong>한국어</strong>
</p>

# Accord

<p align="center">
  <strong>에이전트엔 하네스가 있다. 이제 인간에게 필요하다.</strong>
  <br />
  <sub><strong>Blood 네이티브 백엔드</strong> (<code>v0.0.30</code> · Linux x86_64 3.2 MiB 바이너리 · 유휴 ~3.9 MiB 익명 힙 / ~7.3 MiB 전체 RSS · Node/Python/Go/Rust 런타임 0) + <strong>Meta Astryx Neutral UI</strong><br />인간 하네스 플래너 · 멀티 에이전트/팀 프로젝트 <code>ledger</code> · 한/영 팀 마크다운 위키</sub>
</p>

<p align="center">
  <a href="https://github.com/anomalyco/blood"><img src="https://img.shields.io/badge/Backend-Blood%20v0.0.30-000000.svg" alt="Backend: Blood v0.0.30"></a>
  <a href="https://github.com/sergiobuilds/accord/releases"><img src="https://img.shields.io/badge/Binary-3.2%20MiB%20Linux%20x86__64-111111.svg" alt="Binary: 3.2 MiB Linux x86_64"></a>
  <a href="#blood-네이티브-백엔드"><img src="https://img.shields.io/badge/Idle%20RAM-~7.3%20MiB%20RSS-222222.svg" alt="Idle RAM: ~7.3 MiB RSS"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache--2.0-444444.svg" alt="License: Apache-2.0"></a>
  <a href="https://github.com/sergiobuilds/accord/actions/workflows/checks.yml"><img src="https://img.shields.io/github/actions/workflow/status/sergiobuilds/accord/checks.yml?branch=main&label=checks" alt="CI Checks"></a>
</p>

<p align="center">
  <a href="#blood-네이티브-백엔드">Blood 네이티브 백엔드</a> ·
  <a href="#왜-accord인가">왜 Accord인가</a> ·
  <a href="#빠른-시작">빠른 시작</a> ·
  <a href="#에이전트-연결-mcp--cli">MCP · CLI</a> ·
  <a href="./README.md">English</a>
</p>

<p align="center">
  <img src="./docs/images/day-planner.png" width="900" alt="Accord 하루 플래너 — 우선업무, 10분 Plan | Do 타임박싱, 일일 기록">
</p>

---

## Blood 네이티브 백엔드

OpenCode 팀(Anomaly)이 AI 에이전트 전용 시스템 언어 [**Blood**](https://github.com/anomalyco/blood)를 공개한 지 10일 만에, 장난감 게임·벤치마크를 넘어 **실제로 매일 쓸 수 있는 멀티유저 웹앱 백엔드를 Blood 네이티브(`v0.0.30`, `crypto.awslc` 경유 AWS-LC/Argon2 C FFI 포함)로 컴파일**하고 정적 React 19 SPA와 PostgreSQL 16+를 결합했습니다.

| 항목 | Accord Blood 네이티브 서버 (`server/`) |
|---|---|
| **백엔드 언어** | **Blood `v0.0.30`** + `crypto.awslc` 경유 AWS-LC/레퍼런스 Argon2 C FFI (서버에 Node · Python · Go · Rust 런타임 없음) |
| **네이티브 바이너리** | **3.2 MiB** (`3,353,088 B`) Linux `x86_64` 실행 파일 (시스템 `libc.so.6` 동적 링크, Ubuntu 24.04 / glibc `>= 2.36`), 정적 React 19 SPA(`web/dist`) + PostgreSQL 16+ 구성 |
| **유휴 메모리** | **~3.9 MiB** 익명 힙(`RssAnon`) / **~7.3 MiB** 전체 유휴 `VmRSS` (Argon2id 로그인 해싱 시 일시 피크 ~23 MiB) |
| **내장 서버 스택** | HTTP 라우터, PostgreSQL 16+ 풀, Argon2id 인증(`crypto.awslc`), React 19 SPA 서빙, `.md` ZIP 백업, **네이티브 MCP 도구 9종** (`/api/mcp`) |
| **프론트엔드 · 다국어** | React 19 + **Meta Astryx Neutral** (`@astryxdesign/core`) 무채색 UI, **한국어 / English 원클릭 전환**, PWA 설치 지원 |

> **측정 기준 및 프리알파 안내**: 유휴 `./accord-server` 프로세스를 `ps -o rss= -p $(pgrep accord-server)` 및 `/proc/$(pgrep accord-server)/smaps_rollup`으로 측정한 값입니다(PostgreSQL 16+ 메모리 별도). Blood `v0.0.30`과 `crypto.awslc`는 프리알파 버전이므로 운영 환경에서는 앞단 리버스 프록시에서 TLS를 종료(`ACCORD_INSECURE_HTTP=0`, `ACCORD_PUBLIC_URL=https://...`)하세요.

---

## 왜 Accord인가

1년 사이에 AI 활용은 프롬프트에서 메타 프롬프트, 컨텍스트 엔지니어링, 에이전트 하네스, 검증 루프, 분업·오케스트레이션까지 커졌습니다. 정작 AI 직원 수십 명을 거느린 회사까지 차려 놨는데, 제일 먼저 흔들리는 건 CEO 자리에 앉은 **인간 자신**입니다.

Accord는 **AI 없이 손으로만 쓰는 사람**에게는 가장 단정한 가치 중심 플래너이자 팀 마크다운 위키이고, **여러 AI를 함께 굴리는 사람과 팀**에게는 에이전트가 아무리 빨라져도 내 기준을 붙잡아 주는 **인간 하네스**입니다.

### 1. 인간 하네스 (Human Harness) — AI 없이도 100% 완성

- **하나의 뼈대**: 10 Core Values → 원칙·역할 → SMART 목표 → 접고 펼치는 주간 기준(Weekly Focus) → ABC 우선업무(`✓•‖◎→✕`) · 10분 단위 `Plan | Do` 타임박싱 · 일일 기록.
- **시스템이 내 하루를 대신 재단하지 않습니다**: AI가 오늘 할 일 순위를 임의로 정하지 않고, 못 끝낸 일도 조용히 묻지 않습니다.
- **AI 없이도 100% 완결**: AI 기능은 기본 꺼짐이며 서버 API 키가 필요 없습니다. 손으로 쓰는 가치 중심 플래너로만 써도 완전합니다.

### 2. 나, 내 AI, 팀원, 팀원의 AI가 함께 쓰는 하나의 `ledger` (합의)

ChatGPT·Claude·Codex를 번갈아 쓰고 팀원도 각자 에이전트를 돌리면, 어디서 무슨 결정을 내렸는지 다 흩어집니다.

- **프로젝트 단위 단일 `ledger`**: 저장소·할 일·보드/목록/위키/활동·CLI 기록·대화 로그를 프로젝트 단위로 한곳에 모읍니다(웹 · REST · MCP 9종 · CLI 훅).
- **승인함(전→후 비교) + 원클릭 되돌리기**: MCP 도구(`wiki_write`, `accord_propose_dream`)와 에이전트 동기화 토큰이 올리는 변경 제안은 승인함에 전→후 CodeDiff와 체크박스로 대기합니다(사람 세션은 필요할 때 직접 편집도 가능). 승인된 묶음은 트랜잭션으로 반영되며 버튼 한 번으로 되돌릴 수 있습니다.

<p align="center">
  <img src="./docs/images/projects-board.png" width="900" alt="Accord 프로젝트 보드 — 멀티 에이전트와 팀 공용 프로젝트 ledger">
</p>

<p align="center">
  <img src="./docs/images/approval-queue.png" width="900" alt="Accord 승인함 — 전후 CodeDiff 체크 및 원클릭 되돌리기">
</p>

### 3. 폴더 설계 고민 없이 시작하는 1분 AI 위키

- **1분 AI 대화 세팅**: *"지금까지 나와 나눈 대화를 바탕으로 나를 정리해 줘"* 답변을 한 번만 붙여넣으면, **1분 만에 목표·역할·프로젝트·사람별 위키 초안**이 만들어집니다(승인 전에는 반영되지 않음).
- **에이전트 보조·MCP 기반 3계층 흐름 (`L3 → L2 → L1`)**: Accord 서버에는 **내장 LLM이 없습니다**. 매일의 메모와 AI 작업 기록은 불변 원본 기록(`L3`)에 안전하게 쌓이고, 연결된 외부 에이전트가 MCP(`accord_propose_dream`)나 CLI 훅으로 프로젝트·사람·가이드 문서(`L2`)와 핵심 브리핑(`L1`, `12,000`자 소프트 예산) 정리 제안을 올리면 항상 사람 승인 단계에서 멈춥니다.

### 4. 깨지는 마크다운, 무거운 데스크톱 앱, 팀 공유 불가 해결

- **설치 없는 PC·모바일 2-pane + 접이식 인스펙터 마크다운 위키 & PWA**: `[[링크]]`, 백링크, 지식 그래프, `⌘K` 검색, 버전 이력·원클릭 복원, `.md` 드래그앤드롭 가져오기·ZIP 내보내기 지원. 로컬 폴더를 직접 여는 Tauri 데스크톱 앱은 `v0.2` 로드맵입니다.
- **팀원 프로젝트별 공유 & 에이전트 토큰 분리**: 워크스페이스와 프로젝트 단위로 팀원 권한을 나누고, 에이전트에게 `read` / `write` 범위 토큰을 따로 발급합니다.

<p align="center">
  <img src="./docs/images/wiki-workspace.png" width="900" alt="Accord 브라우저 팀 마크다운 위키 — Meta Astryx Neutral 무채색 편집기">
</p>

---

## 빠른 시작

### 방법 1: Docker Compose

```bash
cp .env.example .env
docker compose up -d
```

브라우저에서 `http://localhost:8787`을 열고 `/login`에서 첫 계정을 만들면 바로 시작됩니다.

### 방법 2: 사전 빌드 Linux `x86_64` 바이너리 실행

> **플랫폼 안내**: [GitHub Releases](https://github.com/sergiobuilds/accord/releases/latest)의 사전 빌드 `accord-server` 바이너리는 **Linux `x86_64` (Ubuntu 24.04 / glibc `>= 2.36`)** 전용입니다(glibc 2.35인 Ubuntu 22.04 미지원). macOS·Windows용 사전 빌드 바이너리는 아직 제공하지 않으므로 방법 1(Docker Compose) 또는 방법 3(소스 빌드)을 사용해 주세요.

```bash
# 1. PostgreSQL 16+ 데이터베이스 생성 및 스키마 초기화 (멱등)
createdb -h 127.0.0.1 -U postgres accord
DATABASE_URL="postgres://postgres:accord@127.0.0.1:5432/accord" ./scripts/migrate.sh

# 2. 정적 React 19 SPA 빌드 (Node 24 + pnpm 10 필요)
pnpm install --frozen-lockfile && pnpm build:web

# 3. 내려받은 Linux x86_64 바이너리에 실행 권한 부여 후 저장소 루트에서 실행
chmod +x ./accord-server
DATABASE_URL="postgres://postgres:accord@127.0.0.1:5432/accord" \
ACCORD_WEB_DIR="./web/dist" \
ACCORD_INSECURE_HTTP=1 \
./accord-server
```

### 방법 3: 소스에서 직접 빌드

사전 요구 사항: PostgreSQL 16+ (`createdb`, `psql`), Node 24 + `pnpm 10`, `clang-18`, `lld-18`, [Blood `v0.0.30`](https://github.com/anomalyco/blood/releases).

```bash
# 1. DB 생성 및 마이그레이션 적용
createdb -h 127.0.0.1 -U postgres accord
DATABASE_URL="postgres://postgres:accord@127.0.0.1:5432/accord" ./scripts/migrate.sh

# 2. 웹 프론트엔드 빌드
pnpm install --frozen-lockfile && pnpm build:web

# 3. Blood 네이티브 서버 빌드 (v0.0.30 + clang-18/lld-18)
cd server
BLOOD_CC=clang-18 blood check && BLOOD_CC=clang-18 blood test && BLOOD_CC=clang-18 blood build -o accord-server
cd ..

# 4. 저장소 루트에서 실행
DATABASE_URL="postgres://postgres:accord@127.0.0.1:5432/accord" \
ACCORD_WEB_DIR="./web/dist" \
ACCORD_INSECURE_HTTP=1 \
./server/accord-server
```

### 운영 HTTPS 설정 (Caddy 리버스 프록시 예시)

앞단 리버스 프록시에서 TLS를 종료하고 `.env`에 `ACCORD_INSECURE_HTTP=0`과 `ACCORD_PUBLIC_URL=https://accord.example.com`을 설정하세요.

```caddyfile
accord.example.com {
  reverse_proxy 127.0.0.1:8787
}
```

---

## 에이전트 연결 (MCP / CLI)

**설정 → 에이전트 · CLI / MCP**에서 `read` 또는 `write` 토큰을 발급합니다.

```bash
claude mcp add --transport http accord http://localhost:8787/api/mcp \
  --header "Authorization: Bearer acc_sync_..."
```

- **MCP 도구 9종**: `accord_briefing`, `accord_log_episode`, `accord_propose_dream`, `accord_ledger_tree`, `wiki_list`, `wiki_read`, `wiki_write`, `wiki_search`, `tasks_list`.
- **CLI 훅** ([`scripts/accord-hook.sh`](scripts/accord-hook.sh), `bash`·`curl`·`python3` 필요): 에이전트 세션 요약과 결정을 `L3` 원본 기록과 프로젝트 활동에 자동 누적합니다.
- **n8n 스케줄 템플릿 (선택)** ([`workflows/accord-dreaming.n8n.json`](workflows/accord-dreaming.n8n.json)): 외부 LLM 증류 노드를 연결해 쓰는 얇은 HTTP 스케줄 템플릿이며 항상 사람 승인 단계에서 멈춥니다.

---

## 설계 문서 및 라이선스

- 철학·설계 원칙: [`intent.md`](intent.md) · [`ARCHITECTURE.md`](ARCHITECTURE.md)
- 기능 명세 (OpenSpec `2.4.1`): [`openspec/specs/`](openspec/specs/)
- 시스템·ERD·파이프라인 구조도 (D2 `v0.12.1`): [`docs/architecture/`](docs/architecture/)
- 기여·행동강령·보안·변경이력: [`CONTRIBUTING.md`](CONTRIBUTING.md) · [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) · [`SECURITY.md`](SECURITY.md) · [`CHANGELOG.md`](CHANGELOG.md)
- AI 에이전트 진입점: [`llms.txt`](llms.txt)
- 라이선스: [Apache-2.0](LICENSE) · [NOTICE](NOTICE) · [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) · [TRADEMARK.md](TRADEMARK.md)
