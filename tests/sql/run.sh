#!/bin/sh
# Runs the migration against a throwaway local Postgres and prints the access checks.
H=${PGHOST:-/var/tmp/sdpg}; P=${PGPORT:-5433}
psql -h $H -p $P -U postgres -qc "drop database if exists sdtest" -c "create database sdtest" >/dev/null
psql -h $H -p $P -U postgres -d sdtest -q -v ON_ERROR_STOP=1 -f "$(dirname $0)/00_supabase_stub.sql" $(for m in "$(dirname $0)"/../../supabase/migrations/*.sql; do printf -- "-f %s " "$m"; done) >/dev/null && \
psql -h $H -p $P -U postgres -d sdtest -q -f "$(dirname $0)/10_rls_test.sql" -f "$(dirname $0)/20_usage_test.sql" -f "$(dirname $0)/30_billing_test.sql"
