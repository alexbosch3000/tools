# voice-notes architecture

How `apps/voice-notes` is built and why. The app is a quick voice note tool for the phone: you capture an idea in one or two taps, it is transcribed, and then you sort it into lists (themes). Claude can optionally clarify the text and suggest a theme. Usage, configuration, endpoints and metrics are in the [README](../README.md).

## Context

The need: capture an idea by voice on the phone in one or two taps, transcribe it, then sort it into themes. Ideas are raw, both in sound and in logic. Claude can clarify the text (French grammar first, then structure and meaning) and suggest where it belongs. Every use of AI is optional through configuration, energy-efficient, and careful with personal data.

These constraints shape the design:

| Finding | Consequence |
|---|---|
| Claude does not accept audio (text, images and PDFs only) | A dedicated engine transcribes: a **self-hosted whisper.cpp** on the NAS. Claude only post-processes text: it fixes recognition errors from context, punctuates, structures and states the intent |
| The Web Speech API in Chrome on Android sends the audio to Google | Not used. Typed text (keyboard dictation) is only a fallback |
| Most of the compute is the transcription, not the Claude call | Frugal transcription: quantized `small` model, voice activity detection (silences skipped), language fixed to `fr`, one transcription at a time, capped threads and CPU |
| The browser microphone requires a secure context | The phone reaches the app through the NAS HTTPS reverse proxy, as for family-hub. Over plain HTTP the capture screen says so |
| A PWA cannot be started from the lock screen | An Android home screen shortcut ("Nouvelle note" in `manifest.shortcuts`) opens the recording screen directly |

Decisions taken with the owner:

- A service on the NAS.
- Self-hosted Whisper.
- `claude-haiku-5-5` as the default model.
- Classification is a suggestion to confirm, never applied automatically.

`apps/family-hub` was the reference for the structure and the shared mechanisms:

| From family-hub | In voice-notes |
|---|---|
| `ocr` module: local Tesseract run as a command, one read at a time, `503` with a French message when missing, nothing leaves the server | Same discipline for transcription: a single worker queue, a timeout, an availability probe, `UnavailableException` answered with `503`, the status exposed, no text logged |
| Imports as "read, propose, check, import" | The inbox follows the same "suggestion to confirm" model |
| `Categorizer`: the family's own history first, then a keyword table | Local classification in levels: what was learned from notes already filed, then theme keywords, then AI as a last resort. AI calls decrease over time |
| Two-level test samples: recorded engine output replayed by `make ci`, the real engine and a git-ignored `samples/private/` in `make test-*` | Same for audio: `make stt-fixtures`, `make test-stt` and `samples/private/` for personal recordings |
| Backup and restore, `/api/setup/restore` on a fresh instance | Reused: full disaster recovery, an instance can be rebuilt from one file |
| `shared/Upload`: the file type comes from its first bytes, never from the declared name or type; 10 MB at most | Reused for audio, with WebM, Ogg, MP4 and WAV signatures |
| Authentication, tokens, throttling, `SecurityConfig` | A deliberate, simplified single-user copy |

## Overview

A **Service** on the same stack as family-hub:

- Backend: Java 25, Spring Boot 4.2, JDBC with SQLite and Flyway, Actuator and the OpenTelemetry agent.
- Interface: TypeScript, React, Vite, Tailwind and TanStack, in `web/`, served by the service.

No new stack, so CodeQL and the reusable workflows are unchanged. There is no GitHub Pages site: family-hub owns it.

```mermaid
flowchart LR
    P[Phone PWA<br>MediaRecorder Opus 24 kbps<br>offline IndexedDB outbox] -->|HTTPS, Bearer| S
    subgraph NAS[NAS - docker compose]
        S[voice-notes<br>Spring Boot + SQLite] -->|internal network, multipart| W[whisper.cpp server<br>small q5 + VAD, -l fr]
    end
    S -.->|optional, redacted text only| C[Claude API<br>Haiku 5.5, effort low]
```

Whisper runs in its own container, unlike Tesseract, which runs inside the family-hub image. It needs:

- a natively compiled binary;
- ffmpeg for the browser audio formats;
- a model of 0.2 to 1.5 GB.

The official image, pinned by digest, avoids compiling whisper.cpp and keeps the voice-notes image small and scannable. `STT_URL` makes the engine a 12-factor backing service, so it can move to a more powerful machine.

### Life of a note (single sequential worker)

```yaml
1_capture:    # POST /api/notes (multipart: binary audio, no base64 overhead); the device generates the UUID, so offline replays create no duplicate
2_transcribe: # whisper.cpp; if unavailable, the note waits and is retried after 1, 5 and 15 min, then 1 and 3 h, then marked FAILED ("Réessayer" button)
3_classify:   # local and free, once per inbox note: (a) learned from notes already filed (b) theme names and keywords => source HISTORY or RULE
4_ai:         # only when AI_ENABLED, the note is not private, has at least AI_MIN_WORDS words and the daily quota is not reached
              #   clarify:  when AI_CLARIFY=auto
              #   classify: when AI_CLASSIFY=auto AND step 3 found nothing
              #   both => ONE call with structured output, never re-run automatically
5_inbox:      # the note waits in the inbox with its suggestions; accept, edit or move it
```

The raw transcript is never overwritten, for auditability: the clarified version is a suggestion to accept. `ProcessingPlan`, a pure class, decides which steps a note needs; `ProcessingWorker` runs them on one thread and resumes pending notes at startup.

## Local classification

`ThemeClassifier` is pure and tested on its own.

1. **History.** A word is a clue when it appears in at least 2 filed notes and 80 % of them share one theme. The theme with the most clues wins.
2. **Rules.** Otherwise, theme names and keywords are matched as whole phrases.
3. **Matching.** Text is compared without case, accents or a final plural, and common French words are ignored. Archived themes are never suggested.

A tie or no match suggests nothing. The `note_suggestion` row is written even then, so a note is classified once. Accepting a note without choosing a theme files it in the suggested one.

## AI: optional, frugal, secure

| Lever | Implementation |
|---|---|
| Global switch | `AI_ENABLED=false` by default: no Anthropic client bean is created and there is no outbound traffic |
| Per feature | `AI_CLARIFY` and `AI_CLASSIFY`: `off`, `manual` ("Clarifier avec l'IA" button, `POST /api/notes/{id}/ai`) or `auto` |
| Per note | "Ne pas envoyer à l'IA" checkbox at capture time or later |
| Model | `AI_MODEL=claude-haiku-5-5` with `AI_EFFORT=low` set explicitly (the model's default is medium), `max_tokens` bounded by `AI_MAX_TOKENS`, no streaming. Official SDK `com.anthropic:anthropic-java`, which retries rate limits, overloads and server errors twice |
| Frugality | Local classification runs before the AI. Short notes are skipped. Both features share one call, never re-run automatically, and `AI_MAX_CALLS_PER_DAY` caps the calls. `voicenotes.ai.skipped{reason}` measures what the local steps save |
| Data minimization | Only text is sent: never the audio, dates or identifiers. The prompt adds the name and description of the themes. With `AI_REDACT=true`, e-mail addresses, phone numbers, IBANs and card numbers become markers such as `[TEL_1]` and are restored locally. A clarification that loses or invents a marker is rejected |
| Prompt injection | The transcript is data, delimited in the prompt. No tool is exposed. The output is structured JSON (`StructuredMessageCreateParams`), then `AnalysisValidator` checks it: `themeId` must exist, lengths are bounded, fields of a disabled feature are ignored |
| Failures | A refusal (`stop_reason: refusal`), a truncated answer or an invalid one is recorded and not used. An unavailable API leaves the note as it is; on request, the button answers `503` |
| Secret | `ANTHROPIC_API_KEY_FILE` (Docker secret) or `ANTHROPIC_API_KEY`. It is never logged, and `AiProperties.toString` hides it. Startup fails when the AI is enabled without a key |
| Audit | `ai_call` table: note, trigger, features, model, input and output tokens, duration, outcome, Anthropic `request-id`. It is kept when the note is deleted. No content goes to the logs |
| Transparency | The settings screen shows the effective AI and transcription configuration, whether Whisper answers, and the calls made today (`GET /api/status`) |

There is no prompt caching: the prefix (instructions and themes) is below the minimum cacheable size. There is no Batch API either: its latency of up to 24 hours does not suit sorting notes.

## Transcription

The engine is the official image `ghcr.io/ggml-org/whisper.cpp:main`, pinned by digest. Dependabot follows the digest through the `docker-compose` ecosystem.

- **Command:** `whisper-server --host 0.0.0.0 --port 8080 -m /models/ggml-${WHISPER_MODEL}.bin -l fr --convert --tmp-dir /tmp --vad --vad-model /models/ggml-silero-v6.2.0.bin -t ${WHISPER_THREADS}`. `--convert` runs ffmpeg, which is in the image, so the server accepts the WebM/Opus, Ogg/Opus and MP4/AAC that browsers record.
- **`WhisperCppClient`:**
  - sends `POST /inference` with `file`, `response_format=json`, `temperature=0`, and `prompt` set to the theme names to bias the vocabulary;
  - applies `STT_TIMEOUT` and sends one request at a time;
  - probes availability with `GET /health`, cached.
- **Compose hardening:**
  - no published port, because the server has no authentication;
  - an `internal: true` network shared with the service only;
  - `read_only`, `cap_drop: ALL`, `no-new-privileges`;
  - low `cpu_shares`, capped `mem_limit` and threads;
  - models mounted read-only, and a tmpfs on `/tmp` for the converted files.
- **Availability:** `/readyz` does not depend on Whisper, so capture keeps working and notes wait. The `stt` health indicator sits outside the readiness group.

## Data

SQLite with Flyway (`V1__init.sql`). The table list is in the [README](../README.md#data). The notable choices:

- The note id is a UUID generated by the device: replaying an upload answers `200` with the stored note and creates nothing.
- The recording is a BLOB in `note_audio`, apart from the note. It is deleted after `APP_AUDIO_RETENTION_DAYS` (30). With `0`, it is deleted once transcribed.
- Access tokens are stored as SHA-256 hashes, with a sliding 30-day expiry.
- A backup (`VACUUM INTO`) holds the whole instance. A restore checks integrity, refuses a schema newer than the service, requires an owner, runs Flyway, then revokes every token.

## User interface (French, PWA)

- **Screens:**
  - **Noter**, the home page: a large record/stop button, a timer, an optional theme known in advance and a "private" flag, plus a text fallback.
  - **À trier**: raw and clarified text, the suggested theme and why, accept in one tap.
  - **Thèmes**: lists and their notes, keywords and description.
  - **Note** and **Réglages**: status, password, backup and restore.
- **Recording:** `MediaRecorder` in mono Opus at 24 kbps (`audio/webm;codecs=opus`, then Ogg, then `audio/mp4` on Safari). A recording lasts at most `APP_MAX_AUDIO_SECONDS` (300).
- **Outbox:**
  - Every note is first stored in IndexedDB, then uploaded, oldest capture first.
  - Uploads run at startup, on the `online` event, and every 30 seconds while notes wait.
  - A `2xx` or `409` removes the note. A `400`, `413`, `415` or `422` drops it.
  - Other server answers (`401`, `429`, `5xx`) are retried 2 seconds to 5 minutes later. A network failure adds no delay: the next attempt comes with the network.
- **Offline session:** a device that signed in earlier opens the app with the remembered name before the server answers, and also when the server cannot be reached. A revoked token leads back to login once the server answers.
- **Service worker:** hand-written, no dependency (`web/public/sw.js`).
  - `index.html` is fetched network first; each new version prunes the assets of the previous release.
  - `/assets/*` (fingerprinted) are served cache first.
  - `/api`, health and actuator paths are never cached.
  - Tomcat serves `manifest.webmanifest` as `application/manifest+json`, a mapping the service adds.
- **Refresh:** the inbox polls only while a note is being processed.
- **Headers:**
  - family-hub's CSP plus `media-src 'self' blob:` and `worker-src 'self'`;
  - `Permissions-Policy: microphone=(self)`, where family-hub sends `microphone=()`.

## Verification status

Checked while building:

- `make ci`: lint, unit and HTTP flow tests, npm audit and build.
- In Chromium with a fake microphone, against the jar:
  - recording online, then offline;
  - reloading the app offline;
  - the outbox draining when the network returned;
  - the manifest's media type.
- The whisper.cpp image digest is the current `main` tag (checked on 2026-12-05).

Still unverified, because the build environment could not reach the hosts involved:

| Assumption | Where it matters | How to check |
|---|---|---|
| The whisper.cpp image has `whisper-server` on its `PATH`, and an entrypoint that `sh -c` can replace | `docker-compose.yml`, `make whisper` | `make whisper` |
| `--tmp-dir /tmp` is where `--convert` writes, so the read-only root filesystem is enough | `docker-compose.yml` | Transcribe a WebM through `make whisper` |
| `GET /health` answers 200 once the model is loaded; `POST /inference` reads `prompt`; the `json` answer has a `text` field | `WhisperCppClient` | `make whisper` then `make stt-fixtures` |
| `ggml-small-q5_1.bin` and `ggml-silero-v6.2.0.bin` can be downloaded under these names from Hugging Face | `make whisper-model`, `docs/installation.md` | `make whisper-model` |
| Real engine output for the samples | `src/test/resources/samples/*.json` were written by hand from the synthesized text | `make stt-fixtures`, then commit the result |
| A real Claude call: structured output accepted by `claude-haiku-5-5` with `effort: low` | `ClaudeNoteAssistant`, tested against a local stand-in of the API | `AI_ENABLED=true` with the owner's key, then "Clarifier avec l'IA" |
| Dependency audit by OSS Index | `make audit` | CI, where OSS Index is reachable |
| The hardened image | `make image`, `make smoke` | CI or a machine with Docker |
