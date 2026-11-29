# voice-notes implementation plan

Design and build plan of `apps/voice-notes`, a quick voice note tool for the phone: capture an idea in one or two taps, transcribe it, then sort it into lists (themes). Claude can optionally clarify the text and suggest a theme.

## Instructions for the implementation session

- Work on the `feat/voice-notes` branch. If `main` has moved, merge it first and check whether its changes affect this plan (versions, Dockerfile patterns, conventions in `docs/`), as was done in [Changes from `main`](#changes-from-main-356d8b9-to-37dac85).
- Read `AGENTS.md`, `docs/app-contract.md`, `docs/ci-cd.md` and the `new-app` skill first. `apps/family-hub` on `main` is the reference implementation: copy its structure, not its business code.
- Follow the phases in [Commits](#commits), one Conventional Commit per phase. Run `make ci` in `apps/voice-notes` before every commit and report the result.
- Points marked *to verify* rely on assumptions about third-party software: check them against the real software before relying on them.
- At the end, turn this plan into `docs/architecture.md`, which describes the app as built (drop the session instructions and the phase list), and delete this file.

## Context

The need: capture an idea by voice on the phone in one or two taps, transcribe it, then sort it into lists or themes. Ideas are raw, both in sound and in logic: Claude can clarify the text (French grammar first, then structure and meaning) and suggest where it belongs. Every use of AI must be optional through configuration, energy-efficient, and careful with personal data.

Constraints that shape the design:

| Finding | Consequence |
|---|---|
| Claude does not accept audio (text, images and PDFs only) | Transcription by a dedicated engine: **self-hosted whisper.cpp** on the NAS. Claude only post-processes text: fixes recognition errors from context, punctuates, structures, states the intent |
| The Web Speech API in Chrome on Android sends the audio to Google | Not used. Typed text (keyboard dictation) as a fallback only |
| Most of the compute is the transcription, not the Claude call | Frugal transcription: quantized `small` model, voice activity detection (silences skipped), language fixed to `fr`, one transcription at a time, capped threads and CPU |
| The browser microphone requires a secure context | Reached through the NAS HTTPS reverse proxy, as for family-hub |
| A PWA cannot be started from the lock screen | Android home screen shortcut ("Nouvelle note" in `manifest.shortcuts`) that opens the recording screen directly |

Decisions taken with the owner: a service on the NAS, self-hosted Whisper, `claude-haiku-5-5` as the default model, classification as a suggestion to confirm (never applied automatically).

### Changes from `main` (356d8b9 to 37dac85)

| Change on `main` | Effect on this plan |
|---|---|
| family-hub: `ocr` module (local Tesseract run as a command, one read at a time, `503` with a French message when missing, nothing leaves the server, `/api/ocr/status`) | Same discipline for transcription: single worker queue, timeout, availability probe, `UnavailableException` answered with `503`, status exposed, no text logged |
| family-hub: imports as "read, propose, check, import" | Confirms the "suggestion to confirm" model of the inbox |
| family-hub: `Categorizer` (the family's own history first, then a keyword table) | Local classification in three levels: learned from notes already filed, then theme keywords, then AI as a last resort, so AI calls decrease over time |
| family-hub: two-level test samples (`make ocr-fixtures` records the engine output, `make ci` replays it; `make test-ocr` uses the real engine and the git-ignored `samples/private/`) | Same for audio: `make stt-fixtures`, `make test-stt`, `samples/private/` for personal recordings |
| family-hub: backup and restore (`/api/admin/restore`, `/api/setup/restore` on a fresh instance) | Reused: full disaster recovery, an instance can be rebuilt from one file |
| `shared/Upload`: file type detected from its first bytes, never from the declared name or type, 10 MB at most | Reused for audio (WebM, Ogg, MP4 and WAV signatures) |
| Spring Boot 4.2.0, `tomcat.version` 11.0.29, springdoc 3.2.1, OpenTelemetry 2.34.0; Temurin 25.0.5.1 JRE pinned by digest | Starting versions of voice-notes, aligned on family-hub |
| Dockerfiles: `ARG VERSION` referenced in the `RUN apk upgrade` (otherwise a stale cached layer fails the scan) | Reused as is |
| Root `.grype.yaml`: temporary exception for a Tomcat CVE, matched by package name and therefore valid for every image | voice-notes is covered; extend the comment of the exception to name both `pom.xml` files to bump when Tomcat 11.0.30 is out |
| Dependabot ignores TypeScript majors (openapi-typescript constraint) | Already applies to `apps/*/web`: nothing to do |

## Approach

A new app **`apps/voice-notes`** of kind **Service**, on the same stack as `apps/family-hub`: Java 25, Spring Boot 4.2, JDBC with SQLite and Flyway, Actuator, the OpenTelemetry agent; a TypeScript, React, Vite, Tailwind and TanStack interface in `web/`, served by the service. No new stack, so no change to CodeQL or to the reusable workflows. No GitHub Pages, which family-hub owns.

```mermaid
flowchart LR
    P[Phone PWA<br>MediaRecorder Opus 24 kbps<br>offline IndexedDB queue] -->|HTTPS, Bearer| S
    subgraph NAS[NAS - docker compose]
        S[voice-notes<br>Spring Boot + SQLite] -->|internal network, multipart| W[whisper.cpp server<br>small q5 + VAD, -l fr]
    end
    S -.->|optional, redacted text only| C[Claude API<br>Haiku 5.5, effort low]
```

Whisper runs in its own container rather than inside the image as Tesseract does in family-hub: it needs a natively compiled binary, ffmpeg for the browser audio formats, and a model of 0.2 to 1.5 GB. The official image pinned by digest avoids compiling whisper.cpp and keeps the voice-notes image small and scannable. `STT_URL` makes it a 12-factor backing service that can move to a more powerful machine.

### Life of a note (single sequential worker)

```yaml
1_capture:    # POST /api/notes (multipart: binary audio, no base64 overhead), client-generated UUID => offline replays create no duplicate
2_transcribe: # whisper.cpp; unavailable => the note waits, retries with backoff, then FAILED (button "Réessayer")
3_classify:   # local and free: (a) learned from notes already filed (b) theme keywords => suggestion with source HISTORY or RULE
4_ai:         # only when AI_ENABLED, the note is not private, has at least AI_MIN_WORDS words and the daily quota is not reached
              #   clarify:  when AI_CLARIFY=auto
              #   classify: when AI_CLASSIFY=auto AND step 3 found nothing
              #   both => ONE call with structured output
5_inbox:      # the note waits in the inbox with its suggestions; accept, edit or move it
```

The raw transcript is never overwritten, for auditability: the clarified version is a suggestion to accept.

### AI: optional, frugal, secure

| Lever | Implementation |
|---|---|
| Global switch | `AI_ENABLED=false` by default: no Anthropic client bean is created, no outbound traffic |
| Per feature | `AI_CLARIFY`, `AI_CLASSIFY` = `off`, `manual` (button "Clarifier avec l'IA") or `auto` |
| Per note | "Ne pas envoyer à l'IA" checkbox at capture time or later |
| Model | `AI_MODEL=claude-haiku-5-5`, `AI_EFFORT=low`, bounded `max_tokens`, no streaming, official SDK `com.anthropic:anthropic-java` |
| Frugality | local classification before AI, short notes skipped, one combined call, never re-run automatically, `AI_MAX_CALLS_PER_DAY` cap |
| Data minimization | only text is sent (never the audio, dates or identifiers), plus the name and description of the themes. `AI_REDACT=true`: email addresses, phone numbers, IBANs and card numbers are replaced with markers such as `[TEL_1]`, then restored locally; when a marker is missing from the answer, the clarification is rejected |
| Prompt injection | the transcript is handled as data (delimited in the prompt), no tool is exposed, the output is structured JSON (`StructuredMessageCreateParams`) then validated: `themeId` must exist, lengths are bounded, fields of a disabled feature are ignored |
| Secret | `ANTHROPIC_API_KEY_FILE` (Docker secret) or `ANTHROPIC_API_KEY`; never logged |
| Audit | `ai_call` table: note, features, model, input and output tokens, duration, outcome, Anthropic `request-id`. No content in the logs |
| Transparency | settings screen showing the effective AI and transcription configuration and whether Whisper answers (`GET /api/status`) |

No prompt caching: the prefix (instructions and themes) is below the minimum cacheable size. No Batch API: its latency of up to 24 hours does not suit sorting notes.

### Transcription (official image `ghcr.io/ggml-org/whisper.cpp:main`, pinned by digest)

- `whisper-server --host 0.0.0.0 -m /models/ggml-${WHISPER_MODEL:-small-q5_1}.bin -l fr --convert --vad --vad-model /models/ggml-silero-v6.2.0.bin -t ${WHISPER_THREADS:-2}`. `--convert` (ffmpeg is in the image) accepts the WebM/Opus and MP4/AAC that browsers record. *To verify*: the quantized `small-q5_1` model is downloadable; otherwise use `small`.
- `WhisperCppClient`: `POST /inference` with `file`, `response_format=json`, `temperature=0` and `prompt` set to the theme names to bias the vocabulary; `STT_TIMEOUT`; cached availability probe; one request at a time. *To verify*: the exact JSON response shape against a running container, then pinned by the fixtures.
- Compose hardening: no published port (the server has no authentication), an `internal: true` network shared with the service only, `read_only`, `cap_drop: ALL`, `no-new-privileges`, capped `cpus` and `mem_limit`, models mounted read-only, tmpfs for the conversion files (*to verify*: where ffmpeg writes them).
- Availability: `/readyz` does not depend on Whisper (capture keeps working, notes wait); an `stt` health indicator outside the readiness group.

### Data (SQLite, Flyway `V1__init.sql`)

| Table | Content |
|---|---|
| `owner` | the single user: login, BCrypt hash |
| `auth_token` | access tokens hashed with SHA-256, sliding 30-day expiry |
| `theme` | name, description (helps the AI), keywords, colour, position, archived |
| `note` | UUID, `captured_at`, stage (`RECEIVED`, `TRANSCRIBED`, `FAILED`), status (`INBOX`, `FILED`, `ARCHIVED`), `no_ai`, `raw_text`, `text`, `title`, `theme_id`, attempts |
| `note_audio` | audio BLOB, deleted after `APP_AUDIO_RETENTION_DAYS` (30; 0 deletes it once transcribed) |
| `note_suggestion` | suggested theme and its source (`HISTORY`, `RULE`, `AI`), proposed new theme, title, clarified text, one-sentence intent |
| `ai_call` | audit log of AI calls |

### API (`/api/**`, Bearer token; committed OpenAPI contract checked by `OpenApiContractTest`, as in family-hub)

| Area | Endpoints |
|---|---|
| Access | `/api/session`, `/api/setup`, `/api/setup/restore` (fresh instance only), `/api/auth/login`, `/api/auth/logout`, `/api/auth/password` |
| Notes | `POST` and `GET /api/notes`; `GET`, `PUT` and `DELETE /api/notes/{id}`; `POST /api/notes/{id}/accept`, `POST /api/notes/{id}/ai`, `POST /api/notes/{id}/transcribe`, `GET /api/notes/{id}/audio` |
| Themes | `GET`, `POST`, `PUT` and `DELETE /api/themes` |
| Operations | `GET /api/status` (Whisper reachable, AI enabled, model, features), `GET /api/admin/backup` (`VACUUM INTO`), `POST /api/admin/restore` (integrity check, schema not newer than the service, owner present, then Flyway; every token revoked) |

### User interface (French, PWA)

- Screens: **Capture** (large record/stop button, timer, optional theme known in advance and "private" flag, text fallback), **Inbox** (raw and clarified text, suggested theme and its source, one-tap accept), **Themes** (lists and their notes, keywords and description), **Note**, **Settings** (status, backup and restore).
- `MediaRecorder` in mono Opus at 24 kbps (`audio/webm;codecs=opus`, falling back to `audio/mp4` on Safari), longest recording `APP_MAX_AUDIO_SECONDS` (300).
- IndexedDB outbox: the recording is stored locally at once, uploaded when the network returns or at startup, with backoff; removed after a `2xx` or `409`.
- Hand-written service worker (no dependency): network first for `index.html`, cache first for `/assets/*`, so the app opens and records offline.
- The inbox refreshes only while a note is being processed.
- Headers: family-hub's CSP plus `media-src 'self' blob:` and `worker-src 'self'`; `Permissions-Policy: microphone=(self)` (family-hub sends `microphone=()`: do not copy it as is).

## Files

**New `apps/voice-notes/`**, with the structure of `apps/family-hub` on `main` and none of its business code:

- `Makefile` (contract targets plus `whisper-model`, `whisper`, `stt-fixtures`, `test-stt`), `Dockerfile` (family-hub's `ARG VERSION` pattern and Temurin 25.0.5.1 JRE), `docker-entrypoint.sh`, `.dockerignore`, `.gitignore` (`data/`, `samples/private/`), `.gitattributes` (audio samples as binary), `pom.xml` (family-hub's versions plus the current `anthropic-java`, without Spring Modulith or PDFBox), `mvnw`, `.java-version`, `checkstyle.xml`, `docker-compose.yml` (service and Whisper), `.env.example`, `README.md` (sections of `apps/family-hub/README.md`, including "Test samples" and "Backup, restore and automation").
- `src/main/java/io/github/alexbosch3000/voicenotes/`:
  - `auth/`: single-user setup, login, tokens and throttling, `SecurityConfig` (a deliberate, simplified copy of `familyhub/family/internal/{SecurityConfig,TokenService,TokenAuthenticationFilter,LoginThrottle,Secrets}.java`)
  - `themes/`: CRUD and `ThemeClassifier` (pure, modelled on `accounting/internal/Categorizer.java`: history of filed notes first, then keywords normalized without accents)
  - `notes/`: idempotent capture, `AudioUpload` (signatures, modelled on `shared/Upload.java`), sorting, acceptance, scheduled audio purge
  - `processing/`: `ProcessingWorker` (single-thread executor, resumes pending notes at startup, backoff) and `ProcessingPlan` (pure: which steps to run for a note and a configuration)
  - `transcription/`: `SpeechToText` interface, `WhisperCppClient` (multipart `RestClient`, with the discipline of `ocr/internal/Tesseract.java`), health indicator
  - `assistant/`: `NoteAssistant` interface, `ClaudeNoteAssistant` (bean conditional on `AI_ENABLED`), `PromptBuilder`, `Redactor` and `AnalysisValidator` (pure), `AiCallRepository`, `DailyQuota`
  - `admin/`: backup and restore (modelled on `admin/internal/{BackupController,RestoreService}.java`)
  - `shared/`: `app.*`, `ai.*` and `stt.*` properties, `Db`, RFC 9457 errors including `UnavailableException`, clock, `Telemetry`, web and OpenAPI configuration (from `familyhub/shared`)
- Micrometer metrics under `Telemetry.PREFIX`: `notes.captured{source}`, `transcription.duration`, `transcription.failures`, `ai.requests{feature,outcome}`, `ai.tokens{direction}`, `ai.skipped{reason}` (measures what the local steps save), `classification{source}`, `inbox.size`. `@WithSpan` spans carry ids, never content.
- `src/test/resources/samples/`: recordings without personal data, each with `<name>.expected.txt` (expected theme, keywords) and `<name>.json` (Whisper output recorded by `make stt-fixtures`); `samples/private/` is ignored by git.
- `web/`: `src/lib/{recorder,outbox,triage}.ts` with their tests, `src/features/{capture,inbox,themes,settings}/`, `public/{sw.js,manifest.webmanifest}` with `shortcuts`.

**Shared files:**

- `.github/workflows/app-voice-notes.yml` from `app-family-hub.yml`: `reusable-java.yml` with `node-dir: web`, without `pages` and without the `pages` job.
- `.github/dependabot.yml`: `docker-compose` ecosystem on `/apps/*` to follow the Whisper image digest; matching sentence in `docs/ci-cd.md`.
- `.grype.yaml`: comment of the Tomcat exception extended to `apps/voice-notes/pom.xml`.
- Root `README.md`: `voice-notes` row (kind Service).
- `docs/synology.md`: voice-notes section (folders, download of the model and of Silero VAD, HTTPS reverse proxy, `ANTHROPIC_API_KEY_FILE`, backup and restore, `MEM_LIMIT` of both containers).

## Commits

Conventional Commits with the `voice-notes` scope, in this order:

1. Service skeleton, authentication, themes and notes, backup and restore, CI workflow.
2. Transcription.
3. Local classification.
4. AI.
5. Offline PWA.
6. Shared documentation and settings.

## Verification

1. `make ci` in `apps/voice-notes` (lint, tests, OSS Index and npm audit, build). The repository pins Java 25 and Node 26: install them if the machine has older ones, or validate through `make image` (multi-stage build).
2. Deterministic tests (no network, fixed clock): `ThemeClassifier` (history before keywords), `Redactor` (redaction, restoration, lost marker), `PromptBuilder`, `AnalysisValidator`, `ProcessingPlan` (AI skipped when disabled, private, short, classified locally or over quota), `AudioUpload` (signatures, size), `WhisperCppClient` (`MockRestServiceServer`; unavailable engine leaves the note waiting), Whisper fixtures replayed through the pipeline, HTTP flow from idempotent capture to suggestion to acceptance, backup and restore, authentication, `OpenApiContractTest`; in the web app, the outbox, the MIME type choice and sorting.
3. `make image && make smoke`: hardened image, `/readyz` and `/healthz` answer without Whisper.
4. End to end locally: `make whisper-model && make whisper`, `make run`, `make test-stt`; Playwright Chromium with `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream` to record, then check transcription, inbox and acceptance, and the offline outbox. A real Claude call only with the owner's key (`AI_ENABLED=true`); otherwise the fake assistant covers it.
5. family-hub's `make ci` is not needed (none of its files change); the `.grype.yaml` change is a comment.
