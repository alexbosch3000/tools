# CI/CD

Each app has its own workflow, triggered only by changes in its directory. Shared steps live in reusable workflows so that every app is verified, packaged and published the same way. What happens to the published images is in [deployment.md](../deployment.md); the scans and supply chain rules are in [quality/security.md](../quality/security.md).

## Workflows

| File | Trigger | Purpose |
|---|---|---|
| `app-<app>.yml` | push to `main`, pull request, manual; filtered on `apps/<app>/**` | Entry point for one app: chains the reusable workflows and its deployment. |
| `reusable-node.yml` | called | Sets up Node.js from `.nvmrc` and runs `make ci`. With `pages: true`, also builds and uploads the GitHub Pages site on `main`. |
| `reusable-java.yml` | called | Sets up the JDK from `.java-version` and runs `make ci`. With `node-dir`, also sets up Node.js from that directory's `.nvmrc` for an embedded front end; with `pages: true` as well, builds that front end alone (`make pages`) and uploads it as the GitHub Pages site on `main`. |
| `reusable-container.yml` | called | Builds the image, smoke-tests it (`make smoke`), scans it, and when `push: true` publishes it to GHCR with a build provenance attestation. If the build cache cannot be saved, the job goes on and the error stays in its log: the next build is only slower. |
| `reusable-pages.yml` | called | Deploys the Pages site uploaded earlier in the same run. |
| `codeql.yml` | push to `main`, pull request, weekly | SAST for all code and for the workflows themselves. |
| `dependency-review.yml` | pull request | Blocks new dependencies with high or critical vulnerabilities. |

Dependabot (`.github/dependabot.yml`) opens weekly update pull requests for GitHub Actions, npm, Maven and Docker base images in every `apps/*` directory, for npm in `apps/*/web` (front ends embedded in a service), and for the images an app's `docker-compose.yml` pins by digest next to its own (the whisper.cpp server of voice-notes). Two rules keep those pull requests mergeable:

- `react` and `react-dom` are grouped, because their versions must move together.
- Major versions of the Node.js, Temurin and Maven base images are not proposed. They follow the LTS releases and are bumped by hand, together with `.nvmrc` or `.java-version`, so that CI keeps testing what the image ships. Tailwind CSS major versions are skipped until the app is migrated on purpose.

## Pipeline of an app

```mermaid
flowchart LR
    A[push / pull request<br>on apps/app/**] --> B[verify<br>make ci]
    B --> C[container<br>build + scan]
    C -->|main only| D[push to GHCR<br>+ provenance attestation]
    D -->|main only| E[deploy]
```

| Stage | Pull request | `main` |
|---|---|---|
| verify | yes | yes |
| container build, smoke test and scan | yes | yes |
| image push and attestation | no | yes |
| deploy | no | yes |

## Repository settings

These settings are not stored in the repository and must be configured once in GitHub:

| Setting | Value |
|---|---|
| Settings → Pages → Source | GitHub Actions |
| Settings → Code security | Dependency graph, Dependabot alerts and security updates, secret scanning, push protection and private vulnerability reporting enabled |
| Settings → Rules → main | Require a pull request, block force pushes, require the `dependency-review` and `CodeQL` checks (exact check names, case-sensitive) |
| Packages → `<app>` → Visibility | Public, or grant access to the consumers of the image |

Per-app checks are path-filtered and are skipped when an app is untouched, so they cannot be marked as required directly: a required check that never runs blocks the pull request.

