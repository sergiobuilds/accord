#!/usr/bin/env bash
# Lightweight Claude Code / Codex hook for Accord L3 immutable log (requires bash, curl, python3).
# Sends session summaries, decisions, or corrections straight to Accord's Pure Blood API.
#
# Usage:
#   ACCORD_URL=http://127.0.0.1:8787 ACCORD_WORKSPACE=personal ACCORD_TOKEN=acc_sync_... \
#     ./scripts/accord-hook.sh --kind decision --project Accord --title "Shipped v0.1" --content "Passed all tests"

set -euo pipefail

usage() {
  cat >&2 <<'EOF'
Usage: accord-hook.sh [--kind KIND] [--provider PROVIDER] [--project NAME] [--title TITLE] [--content TEXT]
Environment:
  ACCORD_TOKEN       Required sync token (Settings -> Agents · CLI / MCP)
  ACCORD_URL         Accord server base URL (default: http://127.0.0.1:8787)
  ACCORD_WORKSPACE   Target workspace slug (default: personal)
EOF
}

for cmd in curl python3; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "accord-hook: required command '${cmd}' not found in PATH" >&2
    exit 1
  fi
done

ACCORD_URL="${ACCORD_URL:-http://127.0.0.1:8787}"
ACCORD_WORKSPACE="${ACCORD_WORKSPACE:-personal}"
ACCORD_TOKEN="${ACCORD_TOKEN:-}"
KIND="session_summary"
PROVIDER="claude_code"
PROJECT=""
TITLE=""
CONTENT=""
CONTENT_SET=0

require_val() {
  if (( $2 < 2 )); then
    echo "accord-hook: option '$1' requires a value" >&2
    usage
    exit 2
  fi
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --kind) require_val "$1" "$#"; KIND="$2"; shift 2 ;;
    --kind=*) KIND="${1#*=}"; shift ;;
    --provider) require_val "$1" "$#"; PROVIDER="$2"; shift 2 ;;
    --provider=*) PROVIDER="${1#*=}"; shift ;;
    --project) require_val "$1" "$#"; PROJECT="$2"; shift 2 ;;
    --project=*) PROJECT="${1#*=}"; shift ;;
    --title) require_val "$1" "$#"; TITLE="$2"; shift 2 ;;
    --title=*) TITLE="${1#*=}"; shift ;;
    --content) require_val "$1" "$#"; CONTENT="$2"; CONTENT_SET=1; shift 2 ;;
    --content=*) CONTENT="${1#*=}"; CONTENT_SET=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *)
      echo "accord-hook: unknown argument '$1'" >&2
      usage
      exit 2
      ;;
  esac
done

if [[ -z "$ACCORD_TOKEN" ]]; then
  echo "accord-hook: set ACCORD_TOKEN (from Accord Settings -> Agents · CLI / MCP)" >&2
  exit 1
fi

if [[ "$ACCORD_TOKEN" == *$'\n'* || "$ACCORD_TOKEN" == *$'\r'* ]]; then
  echo "accord-hook: ACCORD_TOKEN must not contain newlines" >&2
  exit 1
fi

if [[ -z "$ACCORD_WORKSPACE" ]]; then
  echo "accord-hook: ACCORD_WORKSPACE must not be empty" >&2
  exit 1
fi

if [[ -z "$TITLE" ]]; then
  TITLE="$(basename "$PWD") session"
fi

ws_encoded="$(python3 -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1], safe=""))' "$ACCORD_WORKSPACE")"
token_escaped="${ACCORD_TOKEN//\\/\\\\}"
token_escaped="${token_escaped//\"/\\\"}"

tmp_payload="$(mktemp)"
chmod 600 "$tmp_payload"
trap 'rm -f -- "$tmp_payload"' EXIT

build_payload() {
  HOOK_KIND="$KIND" \
  HOOK_PROVIDER="$PROVIDER" \
  HOOK_PROJECT="$PROJECT" \
  HOOK_TITLE="$TITLE" \
  python3 -c '
import json, os, sys
content = sys.stdin.read()
if not content.strip():
    sys.stderr.write("accord-hook: content must not be empty\n")
    sys.exit(2)
json.dump({
    "kind": os.environ["HOOK_KIND"],
    "provider": os.environ["HOOK_PROVIDER"],
    "projectName": os.environ["HOOK_PROJECT"],
    "title": os.environ["HOOK_TITLE"],
    "content": content,
}, sys.stdout)
'
}

if (( CONTENT_SET == 1 )); then
  printf '%s' "$CONTENT" | build_payload > "$tmp_payload"
elif [[ ! -t 0 ]]; then
  build_payload > "$tmp_payload"
else
  echo "accord-hook: pass --content TEXT or pipe content via stdin" >&2
  exit 2
fi

curl --silent --show-error --fail-with-body \
  --connect-timeout 5 --max-time 15 \
  -X POST \
  -H "Content-Type: application/json" \
  -K <(printf 'header = "Authorization: Bearer %s"\n' "$token_escaped") \
  --data-binary @"$tmp_payload" \
  "${ACCORD_URL%/}/api/w/${ws_encoded}/episodes"
echo ""
