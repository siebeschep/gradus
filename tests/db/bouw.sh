#!/bin/bash
# Bouwt een lege kopie van de databank: de nagemaakte Supabase en dan alle migraties, in volgorde.
set -e; cd "$(dirname "$0")/../.."; DB=${GRADUS_TESTDB:-gradus_test}
psql -q -d postgres -c "drop database if exists $DB" -c "create database $DB" >/dev/null
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f tests/db/stub.sql
for f in server/migraties/*.sql; do sed -E 's/^\s*create extension[^;]*(pg_net|pg_cron)[^;]*;//I' "$f" | psql -q -v ON_ERROR_STOP=1 --single-transaction -d "$DB" -f - || { echo "Mislukt: $f"; exit 1; }; done
