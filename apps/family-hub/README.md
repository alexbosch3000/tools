# family-hub

Family organizer shared by every member of the household: planning at minute precision, to-do lists, shopping lists by shop and aisle (food, DIY, garden, clothing), recipes, family budget with approvals, and a dashboard. One service (Spring Boot, SQLite) serves both the API and the user interface; the same interface can also be published on GitHub Pages and connect to that service. Design and rationale: [docs/architecture.md](docs/architecture.md).

| | |
|---|---|
| Kind | [Service](../../docs/development/app-contract.md#app-kinds): listens on port `8080`, health, metrics and traces |
| Stack | Java 25, Spring Boot 4.1 (Web MVC, Security, JDBC, Actuator), Spring Modulith, Flyway, SQLite, JSpecify, springdoc; TypeScript, React 19, TanStack Query and Router, Vite, Tailwind CSS 4 |
| Runtime | Temurin JRE, non-root UID `10001`, database in `/data` |
| Image | `ghcr.io/alexbosch3000/tools/family-hub` |
| CI/CD | [`.github/workflows/app-family-hub.yml`](../../.github/workflows/app-family-hub.yml) |

## Features

| Module | What the family can do |
|---|---|
| Planning | Week and month views, entries at the minute, all-day and multi-day entries, recurrence (daily, weekly on chosen days, monthly, yearly, every *n*), skipped occurrences, attendees, French public holidays, iCalendar subscription for phones |
| Entry types | `EVENT` (holidays, day camp, taxes, sport, health…, with an estimated cost), `SHOPPING` (linked to a list), `MEAL` (recipe and servings), `ACCOUNTING` (month report or approval session) |
| To-do | Lists, assignee, optional start and due date-times, priority, repeating chores that recreate themselves when done; dated to-dos also appear in the planning (week and month), with their priority visible; import of tasks from pasted text or a photo, due dates ("avant le 12/11", "demain", "lundi") and priorities ("!", "urgent") read from each line, lines ticked as done left out |
| Shopping | Lists grouped by store type (supermarket, DIY, garden, clothing…) and aisle, manual items and recipe ingredients added up per item (ingredients already at home can be unchecked when adding a recipe), list renaming, rows editable (quantity, unit and price actually bought, back to the computed value on demand), clothes and shoes bought for a member with their size, estimated cost, recipes cookable with the list, completion with the amount paid in each kind of shop; import of a list from pasted text or a photo or PDF read on the server (Tesseract, nothing leaves it), each line matched to the catalog and checked before it is added |
| Recipes | Ingredients from the catalog, scaling to any number of servings, add to a list, plan as a meal |
| Catalog | Goods and ingredients with store type, aisle, unit and estimated price; a starter catalog is provided |
| Budget (parents) | Accounts and balances, envelopes per category grouped by the 50/30/20 rule, transactions planned, pending and approved, recurring bills and income, month and year reports, import of bank statements (OFX and CSV exports read exactly, PDF statements and photos read by the local OCR) with a category suggested from the family's history then from well-known merchants, each operation recorded once however often the statement is imported |
| Dashboard | Next seven days, load per member, overdue to-dos, open lists, planned meals, budget of the month |

Links between modules:

| From | To | Effect |
|---|---|---|
| Planned meals | Shopping | "Courses des repas" fills a list with the week's recipes, scaled |
| Event with a cost | Budget | Planned expense in the matching category, kept in sync with the entry |
| Completed shopping list | Budget, planning | One expense to approve per kind of shop, in its category (groceries, DIY, garden, clothing…); the linked shopping entry is marked done |
| Shopping list | Recipes | Recipes ranked by the share of their ingredients already on the list |
| Recurring bills | Budget | Planned transactions for the current and the next month |

## Usage

Prerequisites: JDK 25 and Node.js 26 (`.java-version`, `web/.nvmrc`), `make`, Docker for the image.

```bash
make install     # npm ci in web/, Maven dependencies
make run         # build everything and start on http://localhost:8080 (database in ./data)
make dev-web     # with `make run` started: UI with hot reload on http://localhost:5173
make ci          # lint, test, audit, build: same checks as CI
make api         # after an API change: rewrite the OpenAPI contract, regenerate the TypeScript types
make pages       # build the UI alone for GitHub Pages (BASE_PATH=/tools/), asking for the server address
make observe     # run the image with Grafana, Tempo, Loki and Prometheus on http://localhost:3000
make image       # build the container image family-hub:local
make image-run   # run the image on http://localhost:8080 with production hardening
make smoke       # start the hardened image and check /readyz, /healthz and Tesseract's French data
make ocr-fixtures  # after adding sample photos: record Tesseract's output of each one, in the image
make test-ocr    # read every sample with the local Tesseract and print the recall per file
```

Photos are read by Tesseract. `make run` needs `tesseract` and its French data installed (`apt install tesseract-ocr tesseract-ocr-fra`, `brew install tesseract tesseract-lang`); without them, reading a photo answers `503` and everything else works, pasted text included. Handwriting is read poorly: pasting the text is then the reliable way.

### Test samples

Real documents make the import parsers right. They live in `src/test/resources/samples/` with, next to each `<name>.jpg`, a `<name>.expected.txt` listing what the family reads in it (`quantity;UNIT;name` for shopping lists; `title;dd/MM;PRIORITY`, the last two optional, for to-do lists, read as of 3 November 2026; `<name>.expected.csv` with `yyyy-MM-dd;amountCents;EXPENSE|INCOME;label fragment` for statements). Committed statements under `samples/statements/` are synthetic: the layout, columns, encoding and header lines of Crédit Agricole exports, with invented merchants, amounts and account. Real statements go to `samples/private/statements/`, which git ignores. A first line `# min-recall: 0.6` lowers the share of expected entries that must be found (1.0 by default).

| Level | Runs in | What |
|---|---|---|
| 1 | `make ci` | Replays the committed Tesseract output (`<name>.tsv`, recorded by `make ocr-fixtures`) through the parsers: deterministic, no Tesseract needed. |
| 2 | `make test-ocr` | Reads every photo and PDF with the local Tesseract, including the git-ignored `samples/private/` folder for real bank statements, which never enter git. |

## Configuration

| Variable | Default | Description |
|---|---|---|
| `APP_DATA_DIR` | `./data` (`/data` in the image) | Directory of the SQLite database `family-hub.db`. Must be writable. |
| `APP_TIME_ZONE` | `Europe/Paris` | Time zone of the family. Planning times are wall-clock times in this zone. |
| `APP_ALLOWED_ORIGINS` | empty | Origins allowed to call the API from a browser (CORS), comma-separated, for example `https://alexbosch3000.github.io` when the interface is published on GitHub Pages. Empty: only the interface served by the service itself. |
| `APP_OCR_COMMAND` | `tesseract` | Tesseract executable used to read photos and scanned PDFs. |
| `APP_OCR_LANGUAGE` | `fra` | Tesseract language data. |
| `APP_OCR_TIMEOUT` | `90s` | Longest time one page may take; a slower read answers `503`. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | unset | OTLP/HTTP endpoint of an OpenTelemetry collector, for example `http://collector:4318`. When set, the image attaches the OpenTelemetry Java agent, which exports traces, logs and metrics. |
| `OTEL_JAVAAGENT_ENABLED` | `true` | `false` keeps the agent detached even when an endpoint is set. |
| `OTEL_SERVICE_NAME`, `OTEL_RESOURCE_ATTRIBUTES`, `OTEL_EXPORTER_OTLP_HEADERS`, … | set by the image | Standard OpenTelemetry settings. The image sets `service.name=family-hub`, `service.namespace=tools` and `service.version` to the image tag (`sha-<commit>`). |

`docker-compose.yml` also reads `IMAGE_TAG`, `HOST_PORT` (default `8081`), `PUID`, `PGID`, `DATA_DIR` and `MEM_LIMIT` (default `768m`: Tesseract runs beside the JVM when a photo is read); see [`.env.example`](.env.example).

## Installation and operations

| Document | Content |
|---|---|
| [docs/installation.md](docs/installation.md) | Install on a Synology NAS: data folder, first parent account, HTTPS, interface on GitHub Pages |
| [docs/operations.md](docs/operations.md) | Endpoints, runtime behaviour, metrics, dashboard and alerts, backup and restore |
| [docs/architecture.md](docs/architecture.md) | Design and rationale |

## Data

| Table | Content |
|---|---|
| `member` | Members, roles, clothing and shoe sizes, BCrypt password hashes, hashed calendar tokens |
| `auth_token` | Hashed access tokens, last use |
| `item` | Catalog |
| `recipe`, `recipe_ingredient` | Recipes |
| `shopping_list`, `shopping_list_recipe`, `shopping_line`, `shopping_purchase` | Shopping lists, and what is actually bought for a row when it differs from what is needed |
| `planning_entry`, `planning_entry_member`, `planning_exception` | Planning |
| `todo_list`, `todo_item` | To-do lists |
| `account`, `budget_category`, `ledger_transaction`, `recurring_transaction` | Budget; `ledger_transaction.source_type` is `MANUAL`, `PLANNING`, `SHOPPING`, `RECURRING` or `IMPORT` (bank statement, with `source_ref` identifying the operation in its account) |

Schema changes are new Flyway migrations under `src/main/resources/db/migration`; never edit an applied one.

## Layout

```
src/main/java/.../familyhub/
├── <module>/            # family, catalog, recipes, shopping, planning, todo, accounting, dashboard, admin
│   ├── *.java           # public API of the module: service, records, events
│   └── internal/        # controllers, repositories, metrics, pure logic (not visible to other modules)
└── shared/              # errors, SQL conversions, clock, telemetry, web and OpenAPI configuration
src/main/resources/db/migration/   # Flyway SQL migrations, one per module
src/test/java/                     # unit tests per module, HTTP flows (CrossModuleFlowsTest), ModularityTest, OpenApiContractTest
observability/                     # local Grafana stack, dashboard and alert rules
web/src/
├── api/                 # OpenAPI contract, typed client (schema.d.ts is generated, not committed)
├── app/                 # session, routes, server-state cache, notifications
├── components/          # UI building blocks and charts
├── features/<module>/   # pages and dialogs of each module
└── lib/                 # dates, formatting, calendar layout, labels (pure, covered by *.test.ts)
```
