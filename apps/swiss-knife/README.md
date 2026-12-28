# swiss-knife

Everyday conversions for developers, ops and consultants: structured data, encodings, dates and units. A static page without any interface framework; everything is computed in the browser, no backend.

| | |
|---|---|
| Kind | User interface |
| Stack | TypeScript, Vite, `node --test`; `yaml` and `smol-toml` are the only libraries in the page |
| Runtime | NGINX (unprivileged) serving static files on port `8080` |
| Image | `ghcr.io/alexbosch3000/tools/swiss-knife` |
| CI/CD | [`.github/workflows/app-swiss-knife.yml`](../../.github/workflows/app-swiss-knife.yml) |

## Features

| Tool | What it does |
|---|---|
| JSON, YAML, TOML | Converts between the three, formats, indents, minifies, sorts keys. Detects the input format. |
| Stringify | Escapes a text into a JSON string, and back. |
| Base64 | Encodes and decodes, standard and URL-safe, in UTF-8, UTF-16 LE (PowerShell), Windows-1252 or ISO-8859-15. |
| URL | Encodes a parameter or a whole URL, decodes, with or without `+` as a space. |
| HTML entities | Escapes for HTML or XML, decodes numeric and common named entities. |
| Bytes and ASCII | Shows a text in hexadecimal, binary, decimal, Base64 and Unicode code points, or reads it from them. |
| Charset | Repairs a text read with the wrong charset (`Ã©` instead of `é`). |
| Timestamp | Converts Unix time (seconds to nanoseconds), ISO 8601 and HTTP dates, in any time zone. |
| Units | Data sizes (SI, IEC, bits, Kubernetes quantities), transfer rates and durations. |

A result never loses information silently: it is refused, or a note says what changed.

| Case | Behaviour |
|---|---|
| 64-bit integers | All digits are kept, where a plain `JSON.parse` rounds them. |
| `0644`, `yes`, `22:22` in YAML | Read as YAML 1.2 does, with a note, because a YAML 1.1 parser (Ansible, PyYAML) reads another value. Quoted when written as strings. |
| YAML to YAML | Comments, anchors, tags and values stay as written. Any other conversion loses comments, and says so. |
| `null` to TOML, infinity to JSON | Refused: the target format cannot hold them. |
| A local time skipped or repeated by a clock change | Refused when skipped; the first occurrence with a note when repeated. |

Limits:

- A browser text area turns the CRLF line endings of a pasted text into LF, so the encoders see LF. Decoded CRLF are kept by *Copier*.
- The computation blocks the page while it runs: about 2 seconds for 1.4 MB of JSON, measured in Chromium.

## Usage

```bash
make install     # npm ci
make run         # dev server on http://localhost:5173
make ci          # type check, tests, audit, build: same checks as CI
make image       # build the container image swiss-knife:local
make image-run   # serve the image on http://localhost:8080
make smoke       # start the hardened image and check /healthz
```

To add a tool: write `src/tools/<tool>.ts` following the contract in [`src/tool.ts`](src/tool.ts), add it to [`src/registry.ts`](src/registry.ts), and cover it in `test/`. The screen needs no change.

## Configuration

| Variable | Scope | Default | Description |
|---|---|---|---|
| `BASE_PATH` | build time (`make build BASE_PATH=/tools/`) | `/` | Public path the app is served from, for a deployment under a sub-path. |
| `IMAGE_TAG` | `docker-compose.yml` | `latest` | Image tag to run; use a `sha-<commit>` tag to pin a version. |
| `HOST_PORT` | `docker-compose.yml` | `8084` | Port published on the Docker host. |

## Installation

[`docker-compose.yml`](docker-compose.yml) runs the published image with the same hardening as `make image-run` (read-only filesystem, no capabilities, log rotation). Install it on a Synology NAS as [docs/installation.md](../../docs/installation.md) describes; no folder needs to be created. It then answers on `http://<nas>:8084` (`HOST_PORT`). To reach it from outside the local network, follow [Expose an app over HTTPS](../../docs/installation.md#expose-an-app-over-https).

Every tool works over plain HTTP, copy buttons included.

## Operations

| Endpoint | Purpose |
|---|---|
| `GET /healthz` | Liveness and readiness probe, returns `{"status":"UP"}`. Not logged. |
| `GET /` | Application. Tools are addressed by the URL fragment (`/#/base64`); unknown paths answer `404`. |

- Access logs: one JSON object per request on stdout; errors on stderr. They never hold what a user types.
- The container runs as UID `101` and works with a read-only root filesystem when `/tmp` is writable (`emptyDir` on Kubernetes).
- The Content Security Policy ([`nginx/security-headers.conf`](nginx/security-headers.conf)) allows the page's own files only and forbids every script connection (`connect-src`), so an input cannot be sent by script, even through a compromised dependency.
- Fingerprinted files under `/assets/` are cached for one year; `index.html` is always revalidated, so a new deployment is picked up on the next page load.

## Data

Nothing is stored, neither on the server nor in the browser. Inputs stay in the memory of the page and disappear when it is closed or reloaded; they never appear in the URL.

## Layout

```
src/
├── tool.ts       # contract of a tool
├── registry.ts   # list of the tools, search
├── tools/        # one pure module per tool
├── lib/          # bytes and time zones, shared by the tools
└── ui/           # the single screen: DOM, clipboard, style
test/             # unit tests, run by Node.js without any framework
nginx/            # runtime web server configuration
```
