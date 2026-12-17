#!/usr/bin/env bash
# Runs the migrations and db-tests/*.sql on a throwaway local PostgreSQL server.
# No Docker and no Supabase project needed; it only needs the PostgreSQL command-line tools
# (initdb, pg_ctl, psql) on your PATH, for example `brew install postgresql@17`.
# The server lives in a temp folder, listens on a Unix socket only, and is deleted on exit.
set -euo pipefail
cd "$(dirname "$0")/.."
# macOS refuses to start Postgres when LANG/LC_* name a locale that is not installed.
export LC_ALL=C

for bin in initdb pg_ctl psql createdb; do
  command -v "$bin" >/dev/null || { echo "$bin not found. Install PostgreSQL (e.g. brew install postgresql@17) and retry."; exit 2; }
done

DIR="$(mktemp -d "${TMPDIR:-/tmp}/nurche-pg.XXXXXX")"
cleanup() { pg_ctl -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"; }
trap cleanup EXIT

initdb -D "$DIR/data" -U postgres --auth=trust -E UTF8 --locale=C >/dev/null
mkdir "$DIR/sock"
pg_ctl -D "$DIR/data" -o "-c listen_addresses='' -c unix_socket_directories=$DIR/sock -c fsync=off" -l "$DIR/server.log" -w start >/dev/null
export PGHOST="$DIR/sock" PGUSER=postgres
createdb nurche_test

run() { psql -X -q -v ON_ERROR_STOP=1 -d nurche_test "$@"; }

run -f db-tests/00_supabase_stub.sql
for f in supabase/migrations/*.sql; do
  echo "migration: $(basename "$f")"
  run -f "$f"
done
run -f db-tests/rls.test.sql

echo
run -At -F '  ' -c "select case when ok then 'PASS' else 'FAIL' end, name || coalesce('  -> ' || detail, '') from t.results order by id"
FAILED=$(run -At -c "select count(*) from t.results where not ok")
TOTAL=$(run -At -c "select count(*) from t.results")
echo
echo "$((TOTAL - FAILED))/$TOTAL database checks passed."
[ "$FAILED" -eq 0 ]
