#!/bin/bash
# Runs the security tests in a temporary PostgreSQL. KEEP=1 leaves it running on port 54329.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); bin=${PGBIN:-/usr/lib/postgresql/16/bin}; dir=$(mktemp -d); sql=$(mktemp -d)
cp "$here"/*.sql "$sql"; cat "$here"/../migrations/*.sql > "$sql/all.sql"; chmod -R a+rX "$sql"
as() { if [ "$(id -u)" = 0 ]; then chown postgres "$dir"; runuser -u postgres -- "$@"; else "$@"; fi; }
cd /
as "$bin/initdb" -D "$dir" -A trust -U postgres >/dev/null
as "$bin/pg_ctl" -D "$dir" -w -o "-p 54329 -k $dir -c listen_addresses=127.0.0.1 -c fsync=off" -l "$dir/log" start >/dev/null
[ -n "${KEEP:-}" ] && echo "$dir" > "${KEEP_FILE:-/tmp/reseller-pg}" || trap 'as "$bin/pg_ctl" -D "$dir" -m immediate stop >/dev/null; rm -rf "$dir" "$sql"' EXIT
P="psql -h 127.0.0.1 -p 54329 -U postgres -v ON_ERROR_STOP=1 -q"
for db in test app; do $P -c "create database $db"; $P -d $db -f "$sql/stub.sql" -f "$sql/all.sql"; done
$P -d test -f "$sql/security.sql" 2>&1 >/dev/null | sed 's/.*NOTICE: *//' | tee "$sql/out"
grep -q ERROR "$sql/out" && { echo FAILED; exit 1; }; echo "$(grep -c '^ok' "$sql/out") security checks passed"
