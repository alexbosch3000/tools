# Auditability

How to find out who changed what, which code runs where, and what an app did with the data. Each link in that chain is recorded by a tool or a table, listed below.

## From a change to a running image

| Question | Record | Where |
|---|---|---|
| Who changed what, and why | A pull request per change with its required checks, Conventional Commits naming the app | GitHub history; rules in [CONTRIBUTING.md](../../CONTRIBUTING.md#git-and-pull-requests) |
| Which checks a change passed | Workflow runs: `make ci`, image scan, CodeQL, dependency review | GitHub Actions; [development/ci-cd.md](../development/ci-cd.md) |
| Which dependencies it brought | Lockfiles (`package-lock.json`, pinned Maven versions), digests of base images and actions, Dependabot pull requests | The repository |
| Which commit an image was built from | `sha-<commit>` tag, OCI labels with the source commit, a signed build provenance attestation | GHCR; verification in [deployment.md](../deployment.md#images) |
| Which version is running | `service.version` (the image tag) on every trace and metric of a service; `/actuator/info` (version and build time) | The running service; [observability.md](observability.md) |
| Which security exception is accepted, and until when | Each ignored vulnerability names its package and its removal condition | `.grype.yaml`; [security.md](security.md#current-exceptions) |

## What the apps record

| App | Record | Kept |
|---|---|---|
| family-hub | Every budget transaction carries its origin (`MANUAL`, `PLANNING`, `SHOPPING`, `RECURRING`, `IMPORT`, with the imported operation's reference), the member who created it and the parent who approved it, with the time | In the database, with the transaction |
| family-hub | Logins by outcome (success, failure, throttled) | Metric `familyhub.auth.logins`; the logs carry member ids, never a password or token |
| voice-notes | Every AI call: note id, time, trigger (automatic or on request), features, model, tokens, duration, outcome and Anthropic's `request-id`, without content | Table `ai_call`, kept when the note is deleted |
| voice-notes | The transcript as the engine produced it, never overwritten; the AI's version is a separate suggestion | In the note |
| voice-notes | Logins by outcome | Metric `voicenotes.auth.logins` |
| dupscan | One report row per file, with its hashes, match type and distance; the tool never changes a file | The reports in `DATA_DIR` |
| sky-chart | Exports carry a format version and their reading conventions; a dominance profile is identified by a fingerprint | The files the user downloads |
| my-todo-list | nothing on the server | The browser only |
| swiss-knife | nothing: inputs are neither sent nor stored | Not applicable |

## Limits

- Logs are kept by Docker for three files of 10 MB per container: an audit trail of requests needs a log store fed from stdout or OTLP ([observability.md](observability.md#collect-the-signals)).
- A restore replaces the whole database, records included: keep the backups that an audit may need.
