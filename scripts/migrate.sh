#!/usr/bin/env bash
# Idempotent, atomic PostgreSQL migration runner for Accord.
set -euo pipefail
export LC_ALL=C
shopt -s nullglob

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "Usage: DATABASE_URL=postgres://... ./scripts/migrate.sh" >&2
  exit 1
fi

if ! command -v psql >/dev/null 2>&1; then
  echo "migrate.sh: psql is required but was not found in PATH" >&2
  exit 1
fi

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q <<'SQL'
create table if not exists accord_migrations (
    name text primary key,
    applied_at timestamptz not null default now()
);
SQL

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/migrations"
files=("$DIR"/*.sql)
if (( ${#files[@]} == 0 )); then
  echo "migrate.sh: no .sql files found in ${DIR}" >&2
  exit 1
fi

for f in "${files[@]}"; do
  name="$(basename "$f")"
  done_flag="$(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -v name="$name" -tAq <<'SQL'
select 1 from accord_migrations where name = :'name';
SQL
)"
  if [[ "$done_flag" == "1" ]]; then
    continue
  fi
  echo "Applying ${name}..."
  {
    cat "$f"
    printf "\ninsert into accord_migrations (name) values (:'name') on conflict do nothing;\n"
  } | psql "$DATABASE_URL" -1 -v ON_ERROR_STOP=1 -v name="$name" -q
done

echo "All migrations up to date."
