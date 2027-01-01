# Contributing to Accord

Thank you for contributing to Accord!

## Development Setup

1. Install hooks & frontend dependencies (requires Node 24 + `pnpm 10`):
   ```bash
   git config core.hooksPath .githooks
   pnpm install --frozen-lockfile
   ```
2. Build & test the React web app (`web/`):
   ```bash
   pnpm check:web
   pnpm test:web
   pnpm build:web
   ```
3. Build & test the Blood-native (`v0.0.30`) backend (`server/`, requires `clang-18` and `lld-18`):
   ```bash
   cd server
   BLOOD_CC=clang-18 blood check
   BLOOD_CC=clang-18 blood test
   BLOOD_CC=clang-18 blood build -o accord-server
   cd ..
   ```
4. Initialize PostgreSQL 16+ and run locally from the repository root:
   ```bash
   createdb -h 127.0.0.1 -U postgres accord
   DATABASE_URL="postgres://postgres:accord@127.0.0.1:5432/accord" ./scripts/migrate.sh

   DATABASE_URL="postgres://postgres:accord@127.0.0.1:5432/accord" \
   ACCORD_WEB_DIR="./web/dist" \
   ACCORD_INSECURE_HTTP=1 \
   ./server/accord-server
   ```

## Standards & Verification

- **4-Layer Specs & Architecture**: Update `openspec/specs/` (`npx --yes @fission-ai/openspec@2.4.1 validate --all --strict`) and `docs/architecture/*.d2` (`d2 --layout=dagre`, 0 warnings) when changing features or system structure.
- **Design System Guard**: All colors in `web/` CSS must use semantic variables from `design/tokens.css` (Meta Astryx Neutral, verified by `web/tests/design-guard.test.ts`).
- **Pull Requests**: Keep changes focused (one concern per PR), include tests for behavior changes, and verify `python3 scripts/check-file-layout.py --staged && python3 scripts/check-docs.py --staged && python3 scripts/check-code.py --staged` before pushing.
