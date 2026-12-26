# Security

How the repository and its apps are secured: the controls on every change, the supply chain, the hardening of the running containers, and the security model of each app. Vulnerabilities are reported as [SECURITY.md](../../SECURITY.md) explains.

## Automated controls

Every change goes through these controls; the rules they enforce are in [CONTRIBUTING.md](../../CONTRIBUTING.md#security).

| Control | Tool |
|---|---|
| Static analysis (code and workflows) | CodeQL |
| Vulnerable dependencies in pull requests | Dependency review |
| Dependency and base image updates | Dependabot |
| Known vulnerabilities in dependencies | `make audit` in each app |
| Container image vulnerabilities | Grype, in the image build |
| Build provenance | GitHub artifact attestations |

## Image scanning

Scan: Grype fails the build on high or critical vulnerabilities that have a fix available. Exceptions live in `.grype.yaml` at the repository root; each one is temporary, names its package and says when to remove it. The CI replays Docker layers from its cache, so a Dockerfile that runs `apk upgrade` references `ARG VERSION` (set to the commit by the workflow) in that `RUN`: without it the layer keeps outdated packages and the scan fails on vulnerabilities that already have a fix.

## Supply chain rules

- Third-party actions are pinned to a full commit SHA with the version in a trailing comment; Dependabot updates both.
- Base images are pinned by digest in each `Dockerfile`.
- `GITHUB_TOKEN` is read-only by default; write scopes are granted per job only where needed.
- `actions/checkout` runs with `persist-credentials: false`.

## Runtime hardening

The [runtime contract](../development/app-contract.md#runtime-contract) requires a non-root user, a read-only root filesystem and secrets injected at runtime. Each `docker-compose.yml` adds, for every container: `read_only: true`, `cap_drop: ALL`, `no-new-privileges`, a memory cap and log rotation; the long-running apps also cap their number of processes (`pids_limit`), a limit Synology kernels ignore.

| App | User | Secrets | Network exposure |
|---|---|---|---|
| my-todo-list | UID `101` (NGINX unprivileged) | none | `HOST_PORT`, published over HTTPS by the NAS reverse proxy |
| sky-chart | UID `101` (NGINX unprivileged) | none | `HOST_PORT`, published over HTTPS by the NAS reverse proxy; also served by GitHub Pages |
| swiss-knife | UID `101` (NGINX unprivileged) | none | `HOST_PORT`, published over HTTPS by the NAS reverse proxy |
| family-hub | UID `10001` | none in the image; tokens and password hashes in the database | `HOST_PORT`, published over HTTPS; CORS limited to `APP_ALLOWED_ORIGINS` |
| voice-notes | UID `10001` | Anthropic API key in a Docker secret file, always mounted and read only when the AI is enabled | `HOST_PORT`, published over HTTPS; the transcription engine on an internal network with no published port and no route outside |
| dupscan | UID `10001`, overridden by `PUID:PGID` | none | none: no port, no outbound connection |

Apps are published beyond the local network only through the reverse proxy, never through a port forwarded on the router: see [Expose an app over HTTPS](../installation.md#expose-an-app-over-https).

## Security model of each app

| App | Authentication | Main safeguards | Details |
|---|---|---|---|
| my-todo-list | none: data stays in the browser | Content Security Policy without inline scripts, `nosniff`, referrer and permissions policies | [nginx/security-headers.conf](../../apps/my-todo-list/nginx/security-headers.conf) |
| sky-chart | none: every computation runs in the browser and nothing is sent anywhere | CSP without inline scripts, also written into `index.html` for GitHub Pages, which sends no headers; imported profile files validated field by field; a shared link carries the birth data in its URL fragment, never sent to a server | [Operations](../../apps/sky-chart/README.md#operations), [Data](../../apps/sky-chart/README.md#data) |
| swiss-knife | none: every computation runs in the browser | CSP limited to the page's own files, without any script connection, so an input cannot be sent by script; nothing stored, nothing in the URL; output written as text, never as HTML | [Operations](../../apps/swiss-knife/README.md#operations) |
| family-hub | Members with roles (parent, child); BCrypt passwords; Bearer tokens stored as SHA-256 hashes; login throttling | Roles on every endpoint, CSP, CORS allowlist, validated input, bound SQL parameters, revocable calendar tokens | [Security](../../apps/family-hub/docs/architecture.md#6-security) |
| voice-notes | A single owner; same token and throttling scheme | CSP, `microphone=(self)`, recordings checked by their first bytes, AI off by default and fed redacted text only | [Runtime behaviour](../../apps/voice-notes/docs/operations.md#runtime-behaviour), [AI](../../apps/voice-notes/docs/architecture.md#ai-optional-frugal-secure) |
| dupscan | none: a local tool | Photos mounted read-only, decode-bomb guards, report cells that cannot become formulas; its index holds file paths, to keep private | [README](../../apps/dupscan/README.md#reports) |

The services send their token in the `Authorization` header and never in a cookie, so a cross-site request cannot carry it: they disable Spring's CSRF protection on purpose. CodeQL reports this as `java/spring-disabled-csrf-protection`; the voice-notes alert was dismissed as a false positive on that ground.

## Repository settings

Branch protection, secret scanning, push protection and private vulnerability reporting are GitHub settings, not files: they are listed in [Repository settings](../development/ci-cd.md#repository-settings).

## Current exceptions

| Exception | Where | Until |
|---|---|---|
| A critical Tomcat vulnerability ignored by the image scan, pending Tomcat 11.0.30 on Maven Central | `.grype.yaml` | Tomcat 11.0.30 is published and `tomcat.version` bumped in both services |
