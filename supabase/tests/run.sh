#!/bin/bash
# Run every migration on a throwaway local Postgres (with small stand-ins for
# Supabase's auth and storage schemas), then the rule checks in rules_test.sql.
# Usage: PGHOST=/path/to/socket PGPORT=5499 supabase/tests/run.sh
# Each check prints what it expects; compare by eye.
set -u
cd "$(dirname "$0")/../.."
P="psql -U postgres -v ON_ERROR_STOP=1 -q"
$P -c "drop database if exists sewa_test" >/dev/null 2>&1
for r in anon authenticated service_role; do $P -c "drop role if exists $r" >/dev/null 2>&1; done
$P -c "create database sewa_test" >/dev/null
PGOPTIONS='-c client_min_messages=error' $P -d sewa_test -f supabase/tests/stub_supabase.sql >/dev/null 2>&1
for f in supabase/migrations/*.sql; do
  PGOPTIONS='-c client_min_messages=warning' $P -d sewa_test -f "$f" >/dev/null || { echo "FAILED: $f"; exit 1; }
done
echo "Migrations applied."
PGOPTIONS='-c client_min_messages=warning' psql -U postgres -q -d sewa_test -f supabase/tests/rules_test.sql 2>&1 \
  | grep -v "set_config\|^-----\|^(1 row)\|^ authenticated\|^$"
