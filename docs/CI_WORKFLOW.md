# CI Workflow (manual install)

The GitHub App that pushed this repo cannot write to `.github/workflows/`
(missing Workflows permission). Copy the YAML below into
`.github/workflows/ci.yml` on GitHub (web UI → Add file → Create new file)
or push it from your machine:

```bash
mkdir -p .github/workflows
# paste the yaml below into .github/workflows/ci.yml
git add .github/workflows/ci.yml && git commit -m "ci: pipeline" && git push
```

Once installed, CI runs on every push/PR: installs deps, pushes the schema to a
Postgres service, seeds, builds the app and smoke-tests `/api/health`.

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:

jobs:
  build:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: chainbond_test
        ports: ["5432:5432"]
        options: >-
          --health-cmd pg_isready --health-interval 10s --health-timeout 5s --health-retries 5
    env:
      DATABASE_URL: postgresql://postgres:postgres@localhost:5432/chainbond_test
      AUTH_SECRET: ci-only-secret-not-used-in-production-0123456789
      ADMIN_EMAIL: admin@chainbond.local
      ADMIN_PASSWORD: CIAdminPassword123
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npx prisma generate
      - run: npx prisma db push --skip-generate
      - run: npm run db:seed
      - run: npm run build
      - name: Smoke test health endpoint
        run: |
          npm start &
          sleep 8
          curl -fsS http://localhost:3000/api/health | grep -q '"status":"ok"'
```

> Note: `npm ci` requires `package-lock.json`. The lockfile was too large for the
> automated push - run `npm install` once locally (it regenerates the lockfile)
> and commit it, or change `npm ci` to `npm install` in the workflow.
