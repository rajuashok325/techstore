# TechStore

TechStore retains its five-service architecture. During this development phase, the four non-AI services and static storefront are the active focus; the AI service and PostgreSQL migration are intentionally paused.

| Service | Port | Phase status |
| --- | ---: | --- |
| Authentication | 3001 | Review/test locally; requires the existing database configuration to serve requests |
| User | 3002 | Review/test locally; requires the existing database configuration to serve requests |
| Product | 3003 | Review/test locally; requires the existing database configuration to serve requests |
| Order | 3004 | Review/test locally; requires the existing database configuration to serve requests |
| AI shopping assistant | 3005 | Preserved in the repository; do not start, deploy, or route traffic to it |

Services are configured to bind to `127.0.0.1`. Do not expose service ports or PostgreSQL to the public internet.

## Phase guardrails

- Do **not** run `backend/services/authentication/migrate.js` or apply `backend/migrations/001_initial_schema.sql`. The migration is retained for a later phase.
- Do not change database credentials, tables, or records. No database migration or database write was performed for this phase.
- Do not configure Bedrock, AWS IAM for Bedrock, or Guardrails. AI service files remain intact but are not part of the active PM2 process list; NGINX returns HTTP 503 for `/api/ai/`.
- The frontend AI assistant and AI-backed product comparison are disabled. They make no AI API requests.
- No payment provider is connected. Checkout, when the required services/data are available, records only an explicitly unpaid `pending_payment` order; it must not be presented as a completed purchase.

## Local frontend

From the repository root, serve the static frontend without starting backend services:

```sh
python3 -m http.server 8080 --directory frontend
```

Open `http://localhost:8080/pages/index.html`. API-dependent catalog, account, bag synchronization, and order features require the corresponding active service and existing database configuration. When those are unavailable, the UI should show an error or an unconfirmed state rather than fake success.

If active services are already configured for local use, their `CORS_ORIGIN` allowlist must include `http://localhost:8080`. Do not change database credentials as part of this phase.

## Non-AI service tests

Run the available unit/route tests without applying migrations or connecting to a database:

```sh
for service in authentication user product order; do
  npm test --prefix "backend/services/$service"
done
```

The User Service route tests use a mocked database. Other existing tests cover pure helpers. Passing these tests does not verify PostgreSQL queries or live API behavior.

## NGINX and PM2 review

- `deploy/nginx/techstore.conf.example` routes active authentication, user, product, cart, order, and admin paths to ports 3001–3004. `/api/ai/` intentionally returns `503 {"success":false,"message":"AI service is paused"}`.
- `ecosystem.config.js` starts only the four non-AI services. The AI service remains present under `backend/services/ai` but is excluded from active processes.
- `deploy/health-check.sh` checks only ports 3001–3004. It does not apply schema changes or start services.
- `deploy/cloudwatch/amazon-cloudwatch-agent.json` collects logs only. No AWS IAM or Bedrock changes are part of this phase.

Before any host deployment, review the placeholder host/path values and validate the NGINX configuration with `nginx -t`. Do not run that deployment until the required environment and database availability have been approved.

## Local validation boundaries

The current environment has no `psql`, NGINX, or PM2 executable, and no configured PostgreSQL connection. Do not claim database/API integration success from local unit tests. Verify database-backed health endpoints, migrations, and authenticated flows only in an explicitly configured test environment in a later approved phase. AWS/Bedrock tests are intentionally out of scope while AI is paused.

The active API contract examples are:

```sh
curl -i http://127.0.0.1:3001/health
curl -i http://127.0.0.1:3002/health
curl -i http://127.0.0.1:3003/health
curl -i http://127.0.0.1:3004/health
curl -i http://127.0.0.1:3003/api/categories
curl -i 'http://127.0.0.1:3003/api/products?q=iPhone'
curl -i http://127.0.0.1/api/ai/
```

The final request is deliberately expected to return HTTP 503 with an AI-paused message; no process is listening on port 3005. Database-backed health and catalog requests also cannot succeed until existing database configuration is available.
