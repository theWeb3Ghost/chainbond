#!/usr/bin/env bash
# Swap Prisma provider to SQLite for zero-infra local development.
# The committed schema stays on PostgreSQL for production.
set -e
cd "$(dirname "$0")/.."
if grep -q 'provider = "sqlite"' prisma/schema.prisma; then
  echo "Already on SQLite."
else
  sed -i.bak 's/provider = "postgresql"/provider = "sqlite"/' prisma/schema.prisma
  echo "Switched to SQLite. DATABASE_URL should be file:./dev.db for local dev."
fi
npx prisma generate
npx prisma db push --skip-generate
npm run db:seed
