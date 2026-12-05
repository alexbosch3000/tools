# voice-notes

Quick notes for the phone: capture an idea in one or two taps, have it transcribed, then sort it into themes. One service (Spring Boot, SQLite) serves both the API and the user interface; a self-hosted [whisper.cpp](https://github.com/ggml-org/whisper.cpp) server next to it transcribes the recordings, so no audio leaves the server. Design and rationale: [docs/architecture.md](docs/architecture.md).

| | |
|---|---|
| Kind | [Service](../../docs/app-contract.md#app-kinds): listens on port `8080`, health, metrics and traces |
| Stack | Java 25, Spring Boot 4.2 (Web MVC, Security, JDBC, Actuator), Flyway, SQLite, JSpecify, springdoc, Anthropic Java SDK (optional AI); TypeScript, React 19, TanStack Query and Router, Vite, Tailwind CSS 4 |
| Runtime | Temurin JRE, non-root UID `10001`, database in `/data` |
| Image | `ghcr.io/alexbosch3000/tools/voice-notes` |
| CI/CD | [`.github/workflows/app-voice-notes.yml`](../../.github/workflows/app-voice-notes.yml) |

## Features

| Area | What the owner can do |
|---|---|
| Capture | The home page: one tap to record (mono Opus at 24 kbps, `APP_MAX_AUDIO_SECONDS` at most), one tap to stop; or typed text. A theme known in advance (the note is filed at once), "do not send to the AI" flag |
| Offline | Every note is first kept on the device (IndexedDB), then sent; without network it waits and is sent at startup, when the network returns or every 30 seconds; after a server error, from 2 seconds up to 5 minutes later. A device that signed in earlier opens and records offline. Installable as an app (manifest, service worker); on Android a long press on the icon offers "Nouvelle note" |
| Transcription | In the background, one recording at a time, by whisper.cpp in French with silences skipped; theme names bias the vocabulary. An unavailable engine leaves the note waiting: retried after 1, 5 and 15 minutes, 1 and 3 hours, then marked failed with a "Réessayer" button |
| Theme suggestion | Locally and for free, once per note in the inbox: from the notes already filed (a word found in at least 2 filed notes, 80 % of them in one theme), else from the theme names and keywords, compared without case, accents or plural. A tie or no match suggests nothing. Accepting a note without choosing files it in the suggested theme |
| AI (optional, off by default) | Claude clarifies a note (title, text without transcription errors, intent) and suggests a theme when the local suggestion found none, in one call. Each feature is off, on request ("Clarifier avec l'IA") or automatic. Only the text is sent, with e-mail addresses, phone numbers, IBANs and card numbers replaced by markers and restored locally; never a private note, a note shorter than `AI_MIN_WORDS`, nor beyond the daily quota. The transcript is never overwritten: the AI's version is a suggestion to accept |
| Inbox | Notes waiting to be filed, newest first, with their suggested theme and why, and the AI's clarified version when there is one; filed in one tap |
| Themes | Lists with a description, keywords and a colour; order, archive, delete (the notes go back to the inbox) |
| Note | Recording, transcript as produced (never overwritten), text kept, title, theme, archive, delete |
| Settings | Effective configuration (transcription engine reachable, AI enabled, model, features, calls today), password change (signs every other device out), backup download and restore |

## Usage

Prerequisites: JDK 25 and Node.js 26 (`.java-version`, `web/.nvmrc`), `make`, Docker for the image.

```bash
make install     # npm ci in web/, Maven dependencies
make run         # build everything and start on http://localhost:8080 (database in ./data)
make dev-web     # with `make run` started: UI with hot reload on http://localhost:5173
make ci          # lint, test, audit, build: same checks as CI
make api         # after an API change: rewrite the OpenAPI contract, regenerate the TypeScript types
make image       # build the container image voice-notes:local
make image-run   # run the image on http://localhost:8080 with production hardening
make smoke       # start the hardened image and check /readyz and /healthz
make whisper-model  # download the Whisper model and the Silero voice activity model into ./models
make whisper     # start a local whisper.cpp server on http://localhost:8178, the default STT_URL
make stt-fixtures   # after adding recordings: record the engine's answer for each sample
make test-stt    # transcribe every sample with the local engine and print the recall per file
```

Without a transcription engine, `make run` works and recordings wait in the inbox until one answers.

### Test samples

Recordings in `src/test/resources/samples/` come with `<name>.expected.txt` (words the transcript must contain) and `<name>.json` (the engine's answer); see [its README](src/test/resources/samples/README.md). The committed recordings are synthetic speech without personal data. Personal recordings go to `samples/private/`, which git ignores.

| Level | Runs in | What |
|---|---|---|
| 1 | `make ci` | Replays the committed answers (`<name>.json`, recorded by `make stt-fixtures`) through the client, then through the whole pipeline to the theme named by `# theme:` in `<name>.expected.txt`: deterministic, no engine needed. |
| 2 | `make test-stt` | Transcribes every recording with the local engine (`make whisper`), including the git-ignored `samples/private/` folder. |

The first visit asks for the owner's login and password. Do this before exposing the service: until then, anyone reaching it can create that account.

## Configuration

| Variable | Default | Description |
|---|---|---|
| `APP_DATA_DIR` | `./data` (`/data` in the image) | Directory of the SQLite database `voice-notes.db`. Must be writable. |
| `APP_TIME_ZONE` | `Europe/Paris` | Time zone of the owner, used by the scheduled jobs. |
| `APP_AUDIO_RETENTION_DAYS` | `30` | Days a recording is kept once its note is transcribed; `0` deletes it once transcribed. Recordings still waiting for their transcript are always kept. |
| `APP_MAX_AUDIO_SECONDS` | `300` | Longest recording the interface allows. The server refuses recordings above 10 MB. |
| `STT_URL` | `http://localhost:8178` (`http://whisper:8080` in `docker-compose.yml`) | Base URL of the whisper.cpp server. Empty: recordings wait. |
| `STT_TIMEOUT` | `120s` | Longest time one transcription may take; a slower one is retried later. |
| `WHISPER_MODEL` | `small-q5_1` | Model the engine runs, as shown in the settings screen. In `docker-compose.yml`, also the model file the engine loads. |
| `AI_ENABLED` | `false` | Master switch of the AI. `false`: no client is created and nothing leaves the server. |
| `AI_CLARIFY` | `manual` | Clarification: `off`, `manual` (button) or `auto` (after the local suggestion). |
| `AI_CLASSIFY` | `auto` | Theme suggestion by the AI, only when the local suggestion found none: `off`, `manual` or `auto`. |
| `AI_MODEL` | `claude-haiku-5-5` | Claude model. |
| `AI_EFFORT` | `low` | `low`, `medium`, `high`, `xhigh` or `max`. |
| `AI_MAX_TOKENS` | `2048` | Longest answer, thinking included; a longer one is dropped. |
| `AI_MIN_WORDS` | `8` | Shorter notes are not sent automatically. |
| `AI_MAX_CALLS_PER_DAY` | `50` | Calls per day in `APP_TIME_ZONE`, automatic and on request together, whatever their outcome. |
| `AI_REDACT` | `true` | Replace e-mail addresses, phone numbers, IBANs and card numbers with markers before sending; a clarification that loses a marker is rejected. |
| `AI_TIMEOUT` | `60s` | Longest time one call may take (the client retries twice on rate limits, overloads and server errors). |
| `ANTHROPIC_API_KEY_FILE` | unset | File holding the API key, such as a Docker secret. Wins over `ANTHROPIC_API_KEY`. Required, one or the other, when `AI_ENABLED=true`: the service refuses to start without a key. |
| `ANTHROPIC_API_KEY` | unset | API key, when no file is used. Never logged. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | unset | OTLP/HTTP endpoint of an OpenTelemetry collector, for example `http://collector:4318`. When set, the image attaches the OpenTelemetry Java agent, which exports traces, logs and metrics. |
| `OTEL_JAVAAGENT_ENABLED` | `true` | `false` keeps the agent detached even when an endpoint is set. |
| `OTEL_SERVICE_NAME`, `OTEL_RESOURCE_ATTRIBUTES`, `OTEL_EXPORTER_OTLP_HEADERS`, … | set by the image | Standard OpenTelemetry settings. The image sets `service.name=voice-notes`, `service.namespace=tools` and `service.version` to the image tag (`sha-<commit>`). |

`docker-compose.yml` passes the `AI_*` variables through, also reads `IMAGE_TAG`, `HOST_PORT` (default `8082`), `PUID`, `PGID`, `DATA_DIR`, `MEM_LIMIT`, and for the engine `MODELS_DIR`, `WHISPER_THREADS` (2), `WHISPER_CPUS` (2) and `WHISPER_MEM_LIMIT` (`1g`); see [`.env.example`](.env.example).

## Deploy on a Synology NAS

[`docker-compose.yml`](docker-compose.yml) runs the published image and the whisper.cpp server, both with a read-only filesystem, no capabilities and log rotation, and keeps the database in `DATA_DIR`. The engine has no authentication: it publishes no port and shares an internal network (no route outside) with voice-notes only; its CPU, memory and threads are capped. The microphone needs a secure context: reach the service over HTTPS through the NAS reverse proxy. To enable the AI, set `AI_ENABLED=true` and give the key as a Docker secret: uncomment the `secrets` lines of `docker-compose.yml` and put the key alone in the file they name, readable by `PUID` only. voice-notes then reaches `api.anthropic.com` over HTTPS. Step by step, models included: [docs/synology.md](../../docs/synology.md#voice-notes).

## Operations

| Endpoint | Purpose |
|---|---|
| `GET /healthz` | Liveness probe. |
| `GET /readyz` | Readiness probe: database and free disk space in `APP_DATA_DIR` (50 MB at least). It does not depend on the transcription engine: capture keeps working and notes wait. |
| `GET /actuator/health` | Includes `stt`, the transcription engine, outside the readiness group. |
| `GET /actuator/prometheus` | Prometheus metrics, including the business metrics below. |
| `GET /actuator/info` | Version, build time and Java runtime. |
| `POST /api/notes` | Captures a note, as `multipart/form-data`: `id` (UUID generated by the device), `capturedAt`, then `audio` (WebM, Ogg, MP4 or WAV, recognised from its first bytes, 10 MB at most) or `text`, and optionally `themeId` and `noAi`. `201` when created; the same `id` again answers `200` with the stored note and changes nothing, so an offline device can replay its uploads. |
| `GET /api/notes/{id}/audio` | The recording, while it is kept; `404` afterwards. |
| `POST /api/notes/{id}/transcribe` | Hands a recording whose transcription failed back to the engine. |
| `GET /api/status` | Effective configuration shown in the settings screen: transcription engine configured and reachable, model, AI enabled with its model, effort, features, redaction, quota and calls today, longest recording, retention. |
| `POST /api/notes/{id}/ai` | Asks the AI for a clarification and, when the note has no theme yet, a theme. `409` when the AI is off, the note is private or has no text, or the daily quota is reached; `503` when the AI fails. |
| `POST /api/notes/{id}/accept` | Files the note in the theme given, else the one it has, else the suggested one, with the corrected title and text if given. |
| `GET /api/admin/backup` | Consistent copy of the database (`VACUUM INTO`), taken while the service runs. |
| `POST /api/admin/restore` | Replaces the whole database with the uploaded backup file (`application/octet-stream`, 200 MB at most). The file is checked first (integrity, schema not newer than the service, an owner), then Flyway upgrades an older backup. Every device is signed out afterwards. |
| `POST /api/setup/restore` | Same body, without signing in, and only while the instance has no owner (like `/api/setup`): sets up a fresh instance from a backup. `409` otherwise. |
| `POST /api/auth/login` | Returns an access token for `Authorization: Bearer <token>`, valid 30 days after its last use. Five failures for a username within 15 minutes answer `429` with `Retry-After`. |
| `/api/**` | JSON API used by the UI, Bearer token required. Contract: [`web/src/api/openapi.json`](web/src/api/openapi.json) (OpenAPI 3.1), checked by `OpenApiContractTest`. |

- Logs: ECS JSON on stdout, with `trace.id` and `span.id` when the agent is attached. No passwords, tokens or note contents are logged: only note ids. Errors are answered as RFC 9457 problem details with a French message.
- AI: only the note's text and the themes (name, description, keywords) are sent, never the recording, dates or identifiers. The note is delimited as data the instructions say never to obey, no tool is offered, the answer must follow a JSON schema and is validated (known theme, bounded lengths, markers kept) before it is stored as a suggestion. Every call is audited in `ai_call` without content: features, model, tokens, duration, outcome and Anthropic's `request-id`.
- Tokens are stored hashed (SHA-256); changing the password revokes every other token, logging out revokes the token of the device.
- Security headers: Content Security Policy (with `media-src 'self' blob:` to play recordings and `worker-src 'self'`), `Permissions-Policy: microphone=(self)`, no cross-origin access.
- The container runs as UID `10001` with a read-only root filesystem. `/tmp` must allow `exec`: the SQLite driver loads its native library from there.
- Shutdown is graceful (30 seconds). The database is migrated by Flyway at startup.

### Backup, restore and automation

The backup file holds the whole instance (owner and password hash, themes, notes and the recordings still kept), so it is the way to move or rebuild an instance. Restore it from *Réglages*, from the first-run screen, or by script:

```bash
TOKEN=$(curl -fsS -X POST https://nas.example/api/auth/login -H 'Content-Type: application/json' \
  -d '{"username":"alex","password":"…"}' | jq -r .token)
curl -fsS -H "Authorization: Bearer $TOKEN" https://nas.example/api/admin/backup -o voice-notes.db
curl -fsS -X POST --data-binary @voice-notes.db -H 'Content-Type: application/octet-stream' \
  https://nas.example/api/setup/restore   # fresh instance only, before exposing it
```

Every other setting can be scripted through the documented API (`/v3/api-docs`). Do not copy `voice-notes.db` alone while the service runs: recent changes may still be in `voice-notes.db-wal`.

## Observability

With `OTEL_EXPORTER_OTLP_ENDPOINT` set, the agent exports traces (HTTP requests, JDBC queries, business spans carrying ids, never content), logs correlated with their trace, and metrics.

| Metric | Type | Meaning |
|---|---|---|
| `voicenotes.auth.logins{outcome}` | counter | Logins: `success`, `failure`, `throttled` |
| `voicenotes.notes.captured{source}` | counter | Notes captured: `audio`, `text` |
| `voicenotes.inbox.size` | gauge | Notes waiting in the inbox |
| `voicenotes.transcription.duration` | timer | Time to transcribe one recording |
| `voicenotes.transcription.failures{given_up}` | counter | Failed transcription attempts, and those after which the note was marked failed |
| `voicenotes.classification{source}` | counter | Theme suggestions by origin: `history`, `rule`, or `none` when nothing was suggested |
| `voicenotes.ai.requests{feature,outcome}` | counter | AI calls by feature (`clarify`, `classify`) and outcome (`ok`, `rejected`, `refused`, `truncated`, `unavailable`, `error`) |
| `voicenotes.ai.tokens{direction}` | counter | Input and output tokens of the AI calls |
| `voicenotes.ai.skipped{reason}` | counter | Notes not sent automatically: `classified_locally`, `private`, `short`, `quota` |

## Data

| Table | Content |
|---|---|
| `owner` | The single user: login, BCrypt password hash |
| `auth_token` | Hashed access tokens, sliding 30-day expiry |
| `theme` | Name, description, keywords, colour, position, archived |
| `note` | Device-generated UUID, capture time, stage (`RECEIVED`, `TRANSCRIBED`, `FAILED`), status (`INBOX`, `FILED`, `ARCHIVED`), `no_ai`, transcript, text kept, title, theme, transcription attempts and next attempt |
| `note_suggestion` | Suggested theme and its source (`HISTORY`, `RULE`, `AI`), new theme proposed by the AI, AI title, clarified text and intent; the row exists once the local suggestion ran, even when it found nothing |
| `ai_call` | Audit of the AI calls, kept when the note is deleted: note id, time, trigger (`AUTO`, `MANUAL`), features, model, tokens, duration, outcome, Anthropic `request-id`. No content |
| `note_audio` | The recording, deleted after `APP_AUDIO_RETENTION_DAYS` |

Schema changes are new Flyway migrations under `src/main/resources/db/migration`; never edit an applied one.

## Layout

```
src/main/java/.../voicenotes/
├── auth/        # single-user setup, login, tokens and throttling, HTTP security
├── themes/      # themes CRUD and the local theme suggestion (ThemeClassifier)
├── notes/       # idempotent capture, recording formats, listing, filing, recording retention
├── transcription/  # whisper.cpp client and its health
├── assistant/   # optional AI: Claude client, prompt, redaction, answer validation, audit, quota
├── processing/  # background worker (one note at a time, retries), which steps a note needs, the status endpoint
├── admin/       # backup and restore
└── shared/      # settings, errors, SQL conversions, clock, telemetry, web and OpenAPI configuration
src/main/resources/db/migration/   # Flyway SQL migrations
src/test/java/                     # unit tests, HTTP flows, OpenApiContractTest, recording samples
src/test/resources/samples/        # recordings, expected words and recorded engine answers
web/src/
├── api/         # OpenAPI contract, typed client (schema.d.ts is generated, not committed)
├── app/         # session (offline included), routes, server-state cache, notifications, device outbox
├── components/  # UI building blocks
├── features/    # pages: capture, inbox, notes, themes, settings
└── lib/         # recorder, outbox, session choice, formatting, inbox sorting (pure, covered by *.test.ts)
web/public/     # service worker (sw.js), PWA manifest, icons
```
