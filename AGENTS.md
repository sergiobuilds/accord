# AGENTS.md

이 저장소(`accord`)에서 일하는 모든 에이전트의 공통 규칙이다. `CLAUDE.md`는 이 파일의 심볼릭 링크이므로 이 파일만 고친다.

## 0. 정본 지도 (4층 표준)

이 저장소의 유일한 정본은 아래 4층뿐이다. 외부 옛 저장소나 임시 문서를 정본으로 삼지 않는다.

| 층 | 역할 | 정본 자리 | 기준 원본 |
|---|---|---|---|
| 1층 규칙·의도·개요 | 상시 규칙·철학·구조 개요 | `AGENTS.md`, `intent.md`, `ARCHITECTURE.md` | DeepSeek Harness |
| 2층 기능 명세 | 살아있는 기능 명세·변경 | `openspec/specs/`, `openspec/changes/` | OpenSpec `2.4.1` |
| 3층 시각 구조·워크플로 | 구조도·ERD·시퀀스·실행 래퍼 | `docs/architecture/*.d2`, `workflows/*.n8n.json` | D2 `v0.12.1` · n8n `3.7.9` |
| 4층 자동 검증 | 위치·문서·코드·스펙·D2·시험 CI | `scripts/`, `web/`, `server/`, `.github/workflows/checks.yml` | DeepSeek Harness + OpenSpec |

```text
accord/
├── AGENTS.md                     # [1층] 규칙·명령·정본 지도 (CLAUDE.md 심볼릭 링크)
├── intent.md                     # [1층] 비전·기초 원칙·설계 원칙·범위 정본
├── ARCHITECTURE.md               # [1층] 시스템 전체 구조 개요
├── README.md · README.ko.md      # [1층] 제품 소개 (영문·한국어)
├── openspec/                     # [2층] OpenSpec 2.4.1 기능 명세 정본
│   ├── config.yaml
│   ├── specs/                    #       4대 기둥 기능 명세 정본
│   └── changes/                  #       진행 중 변경 제안·태스크
├── docs/
│   └── architecture/*.d2         # [3층] D2 v0.12.1 구조도·ERD·시퀀스 (경고 0건)
├── workflows/*.n8n.json          # [3층] n8n 3.7.9 선택형 스케줄 템플릿 (외부 LLM 연동, 로직 금지)
├── server/                       # Blood v0.0.30 네이티브 서버 (crypto.awslc C FFI 포함)
├── web/                          # React 19 웹앱 (@accord/web)
├── design/                       # Meta Astryx Neutral 시맨틱 디자인 토큰 (tokens.css)
├── migrations/                   # PostgreSQL 16+ 스키마 (0001~0003)
├── scripts/                      # accord-hook.sh · migrate.sh · 4층 검사기
└── .github/workflows/checks.yml  # [4층] PR CI 게이트
```

## 1. 명령

| 하는 일 | 명령 |
|---|---|
| 설치 | `git config core.hooksPath .githooks && pnpm install --frozen-lockfile` |
| 웹 검사·시험·빌드 | `pnpm check:web && pnpm test:web && pnpm build:web` |
| Blood 서버 검사·시험·빌드 | `cd server && BLOOD_CC=clang-18 blood check && BLOOD_CC=clang-18 blood test && BLOOD_CC=clang-18 blood build -o accord-server` |
| 2층 OpenSpec 검증 | `npx --yes @fission-ai/openspec@2.4.1 validate --all --strict` |
| 3층 D2 검증 (경고 0건) | `d2 --layout=dagre docs/architecture/<파일>.d2 - >/dev/null` |
| 저장소 검사 | `python3 scripts/check-file-layout.py --staged && python3 scripts/check-docs.py --staged && python3 scripts/check-code.py --staged` |

## 2. 검사

2.1 푸시 전에는 바꾼 부분에 맞는 검사만 돌리고, 실제로 실행한 명령과 결과만 보고한다.

2.2 전체 시험과 플랫폼별 검사는 CI에 맡기고 통과한 검사를 반복하지 않는다. `[강제: .github/workflows/checks.yml]`

2.3 끝났다고 말하기 전에 빌드하고, 검사가 통과한 PR만 병합한다.

2.4 검사로 잡을 수 있는 규칙에는 검사를 붙이고, 예외는 좁게 둔다.

2.5 샌드박스가 자격 증명·네트워크를 막으면 막힌 근거를 보이고 가장 좁은 승인으로 다시 실행한다.

## 3. 코드와 기록

3.1 시험은 동작을 설명한다. 동작을 바꾸면 시험도 함께 바꾸고 PR에 이유를 적는다.

3.2 빈 `catch`는 이유를 적고 `try`는 한 문장으로 둔다. 설정 오류는 가장 이른 시점에 실패하게 만든다.

3.3 비밀값은 커밋하지 않고, 파일 끝은 줄바꿈 하나로 맞춘다. `[강제: git diff --check]`

3.4 배포한 데이터와 migration 파일은 덮어쓰거나 지우지 않는다.

3.5 빈 `catch`, 새 `as unknown`, `golden` 파일명, 기록 없는 `vendor/` 수정, 없는 문서 경로는 넣지 않는다. `[강제: scripts/check-code.py]`

3.6 `scripts/file-layout.json`에 등록된 파일 자리 규칙을 지킨다. `[강제: scripts/check-file-layout.py]`

3.7 웹 CSS 색상은 `design/tokens.css`(Meta Astryx Neutral)의 시맨틱 토큰만 사용한다. `[강제: web/tests/design-guard.test.ts]`

## 4. 문서와 PR

4.1 코드를 바꾸면 영향받는 문서를 같은 변경에서 고치고, 현재 상태만 한 곳에 적는다.

4.2 바꾼 문서는 상대 링크·커밋 해시 금지·분량 한도를 지킨다. `[강제: scripts/check-docs.py]`

4.3 서로 다른 변경은 PR을 나누고, 이력 정리는 `--force-with-lease`만 쓴다.

4.4 PR 본문은 변경 요점과 실행한 검증만 간결히 적고, Issue가 없으면 참조를 생략한다.

4.5 큰 기능의 기획·명세·변경은 [OpenSpec `2.4.1`](https://github.com/Fission-AI/OpenSpec) 원문(`openspec/`의 `proposal.md`·`specs/`) 한 곳에만 두고, 작은 버그 수정은 생략한다. 별도 기획서 파일은 만들지 않는다.

4.6 운영 워크플로는 [n8n `3.7.9`](https://github.com/n8n-io/n8n)(`workflows/*.n8n.json`) 얇은 HTTP 스케줄 템플릿으로만 두고 비즈니스 로직은 `server/` 코드에 둔다.

4.7 시스템·ERD·시퀀스 구조도는 [D2 `v0.12.1`](https://github.com/terrastruct/d2) 모델(`docs/architecture/*.d2`, D2 1.0 경고 0)로 관리한다.
