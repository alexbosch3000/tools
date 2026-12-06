# family-hub operations

How to run family-hub day to day: endpoints, telemetry, backups. Installation is in [installation.md](installation.md); the shared conventions behind these pages are in [docs/quality/](../../../docs/quality).

## Endpoints

| Endpoint | Purpose |
|---|---|
| `GET /healthz` | Liveness probe. |
| `GET /readyz` | Readiness probe: database and free disk space in `APP_DATA_DIR` (50 MB at least). |
| `GET /actuator/prometheus` | Prometheus metrics, including the business metrics below. |
| `GET /actuator/info` | Version, build time and Java runtime. |
| `GET /api/admin/backup` | Parents only: consistent copy of the database (`VACUUM INTO`), taken while the service runs. |
| `POST /api/admin/restore` | Parents only: replaces the whole database with the uploaded backup file (`application/octet-stream`, 200 MB at most). The file is checked first (integrity, schema not newer than the service, at least one parent), then Flyway upgrades an older backup. Everyone is signed out afterwards. |
| `POST /api/setup/restore` | Same body, without signing in, and only while no member exists (like `/api/setup`): sets up a fresh instance from a backup. `409` otherwise. |
| `GET /api/ocr/status` | Whether this server can read photos (`photos: true` when Tesseract and its language data are installed). |
| `POST /api/shopping/imports/read` | Reads a shopping list (`photo` as base64, 10 MB at most, or `text`) and returns proposals matched to the catalog; nothing is saved. |
| `POST /api/shopping/lists/{id}/import` | Adds the checked lines, creating the catalog items that do not exist yet. |
| `POST /api/accounting/imports/read` | Parents only: reads a bank statement (`file` as base64: OFX, CSV, PDF or photo) and returns its operations with a suggested category, whether each was already imported and a possible duplicate already recorded; nothing is saved. |
| `POST /api/accounting/imports` | Parents only: records the checked operations (approved or to approve), creating the new categories typed on the way; operations already imported are skipped. |
| `POST /api/todo/imports/read` | Reads tasks (`photo` as base64, 10 MB at most, or `text`, one task per line) and returns the proposed title, due date and priority of each; nothing is saved. |
| `POST /api/todo/lists/{id}/import` | Adds the checked tasks to the list, all or none. |
| `GET /api/planning/feed/{token}.ics` | iCalendar feed; the token is created in *Famille* and can be revoked. |
| `POST /api/auth/login` | Returns an access token for `Authorization: Bearer <token>`, valid 30 days after its last use. Five failures for a username within 15 minutes answer `429` with `Retry-After`. |
| `/api/**` | JSON API used by the UI, Bearer token required. Contract: [`web/src/api/openapi.json`](../web/src/api/openapi.json) (OpenAPI 3.1), checked by `OpenApiContractTest`. |


## Runtime behaviour

- Logs: ECS JSON on stdout, with `trace.id` and `span.id` when the agent is attached; key-value pairs (`member.id`, …) become log attributes in OTLP. No passwords, tokens or amounts are logged. Errors are answered as RFC 9457 problem details with a French message.
- Tokens are stored hashed (SHA-256); changing a password revokes every token of the member, logging out revokes the token of the device.
- The container runs as UID `10001` with a read-only root filesystem. `/tmp` must allow `exec`: the SQLite driver loads its native library from there.
- Shutdown is graceful (30 seconds). The database is migrated by Flyway at startup.

## Observability

With `OTEL_EXPORTER_OTLP_ENDPOINT` set, the agent exports:

| Signal | Content |
|---|---|
| Traces | HTTP requests, JDBC queries, and business spans (`ShoppingService.complete`, `AccountingService.approve`, …) carrying ids such as `familyhub.shopping.list_id` |
| Logs | Application logs correlated with their trace |
| Metrics | HTTP server, JVM and connection pool metrics, and the business metrics below |

| Metric | Type | Meaning |
|---|---|---|
| `familyhub.auth.logins{outcome}` | counter | Logins: `success`, `failure`, `throttled` |
| `familyhub.planning.entries.created{entry_type}` | counter | Planning entries created, per type |
| `familyhub.shopping.lists.open` | gauge | Shopping lists not completed yet |
| `familyhub.shopping.trips` | counter | Shopping lists completed |
| `familyhub.shopping.spent{store_type}` | summary (euros) | Amounts paid per kind of shop |
| `familyhub.todo.items.completed`, `familyhub.todo.items.overdue` | counter, gauge | To-do throughput and backlog |
| `familyhub.accounting.transactions.approved`, `familyhub.accounting.approvals.pending` | counter, gauge | Budget approvals |

`make observe` starts the image next to `grafana/otel-lgtm` (Grafana on http://localhost:3000 with Tempo, Loki and Prometheus) and provisions the [family-hub dashboard](../observability/grafana/family-hub.json). [`observability/prometheus/alerts.yml`](../observability/prometheus/alerts.yml) holds alert rules for a Prometheus or Mimir ruler: service down, error rate, latency, password guessing, disk almost full, approvals piling up.

## Backup and restore

The backup file holds the whole configuration (members and password hashes, lists, planning, budget), so it is the way to move or rebuild an instance. Restore it from *Famille* (*Restaurer une sauvegarde*), from the first-run screen, or by script:

```bash
TOKEN=$(curl -fsS -X POST https://nas.example/api/auth/login -H 'Content-Type: application/json' \
  -d '{"username":"alex","password":"…"}' | jq -r .token)
curl -fsS -H "Authorization: Bearer $TOKEN" https://nas.example/api/admin/backup -o family-hub.db
curl -fsS -X POST --data-binary @family-hub.db -H 'Content-Type: application/octet-stream' \
  https://nas.example/api/setup/restore   # fresh instance only, before exposing it
```

Every other setting can be scripted through the documented API (`/v3/api-docs`).

With Hyper Backup, back up `DATA_DIR` while the container is stopped: a copy of a running SQLite database can miss its latest changes, which are still in `family-hub.db-wal`. Do not copy `family-hub.db` alone while the service runs.

To rebuild an instance (new NAS, lost volume): install it as [installation.md](installation.md) describes, then restore the backup from the first-run screen before publishing the app.
