#!/usr/bin/env bash
# Validates all migrations and runs the database test suite in a throwaway
# Postgres 17 container. Usage: bash tests/db/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
NAME=heldproof-dbtest
docker rm -f $NAME >/dev/null 2>&1 || true
docker run -d --name $NAME -e POSTGRES_PASSWORD=test postgres:17-alpine >/dev/null
trap 'docker rm -f $NAME >/dev/null 2>&1 || true' EXIT
until docker exec $NAME pg_isready -U postgres >/dev/null 2>&1; do sleep 0.5; done
sleep 1
run() { docker exec -i $NAME psql -U postgres -v ON_ERROR_STOP=1 -q -X "$@"; }
run < tests/db/00-supabase-stub.sql
for f in supabase/migrations/*.sql; do
  echo "→ applying $f"
  run < "$f"
done
for f in tests/db/[1-9]*.sql; do
  echo "→ testing $f"
  run < "$f"
done
echo "✓ database tests passed"
