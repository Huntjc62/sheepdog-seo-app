#!/bin/sh
# Runs the migration against a throwaway local Postgres and prints the access checks.
H=${PGHOST:-/var/tmp/sdpg}; P=${PGPORT:-5433}
psql -h $H -p $P -U postgres -qc "drop database if exists sdtest" -c "create database sdtest" >/dev/null
psql -h $H -p $P -U postgres -d sdtest -q -v ON_ERROR_STOP=1 -f "$(dirname $0)/00_supabase_stub.sql" -f "$(dirname $0)/../../supabase/migrations/20261222000000_init.sql" >/dev/null && \
psql -h $H -p $P -U postgres -d sdtest -q -f "$(dirname $0)/10_rls_test.sql"
