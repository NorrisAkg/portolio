#!/usr/bin/env bash
# Start a private, socket-only MySQL 8 instance for one rehearsal.
set -euo pipefail
: "${PORTFOLIO_COPY_PG_URL:?Configurer la connexion PostgreSQL en lecture seule}"
backend_dir=$(cd "$(dirname "$0")/.." && pwd)
umask 077
work_dir=$(mktemp -d /tmp/portfolio-mig07.XXXXXXXX)
socket="$work_dir/mysql.sock"
pid=''
cleanup() {
  if [[ -n "$pid" ]]; then
    mysqladmin --no-defaults --socket="$socket" -u root shutdown 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
    wait "$pid" || true
  fi
  rm -r -- "$work_dir"
}
trap cleanup EXIT
mysqld --no-defaults --initialize-insecure --datadir="$work_dir/data" --log-error="$work_dir/init.log"
mysqld --no-defaults --datadir="$work_dir/data" --socket="$socket" --skip-networking --mysqlx=OFF \
  --pid-file="$work_dir/mysql.pid" --log-error="$work_dir/mysql.log" --secure-file-priv=NULL &
pid=$!
client=(mysql --no-defaults --socket="$socket" -u root)
for ((attempt=0; attempt<150; attempt++)); do
  if "${client[@]}" -e 'SELECT 1' >/dev/null 2>&1; then break; fi
  kill -0 "$pid"
  sleep 0.2
done
"${client[@]}" -e 'CREATE DATABASE portfolio_test_mig07'
"${client[@]}" portfolio_test_mig07 < "$backend_dir/prisma/migrations/0001_init_mysql/migration.sql"
PORTFOLIO_COPY_MYSQL_SOCKET="$socket" node "$backend_dir/scripts/rehearse-copy.mjs"
