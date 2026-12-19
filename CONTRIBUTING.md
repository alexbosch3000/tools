# Contributing

How to change this repository. These rules apply to every contributor, human or AI agent; [AGENTS.md](AGENTS.md) adds what is specific to agents.

## Repository

A monorepo of independent applications. Each app lives in `apps/<app>/`, has its own toolchain, tests, container image and CI/CD workflow, and never depends on another app.

```
.
├── apps/<app>/              # one independent application per directory
├── docs/
│   ├── development/         # app contract, CI/CD, workstation setup: read before creating or changing an app
│   ├── installation.md      # install the apps on a Synology NAS
│   ├── deployment.md        # images, deployment targets, update and rollback
│   ├── operations.md        # run the apps day to day
│   └── quality/             # security, observability, availability, auditability
├── scripts/dev-setup/       # idempotent workstation setup: WSL (PowerShell), then Ubuntu (bash)
├── .github/
│   ├── workflows/
│   │   ├── app-<app>.yml    # one entry-point workflow per app
│   │   └── reusable-*.yml   # shared build, scan and publish steps
│   └── dependabot.yml
└── .claude/                 # Claude Code settings and skills
```

Current apps are listed in [README.md](README.md).

## Work on an app

Prerequisites: `make`, Docker, and the toolchain the app pins (`.nvmrc`, `.java-version`); on Windows, [dev-environment.md](docs/development/dev-environment.md) sets them all up in WSL. Run every command from the app directory, starting with `make install`, as the [quick start](README.md#quick-start) shows. The `Makefile` is the interface: do not call CI-specific scripts. `make ci` runs exactly what CI runs and must pass before every commit; when a change touches several apps, run it in each of them. Every target is described in [Makefile targets](docs/development/app-contract.md#makefile-targets).

## Rules

### Scope and structure

- Change only the app the task is about. Never import, symlink or copy files across `apps/*`.
- A new app follows [the app contract](docs/development/app-contract.md) and gets its own `app-<app>.yml` workflow: see [Add an app](#add-an-app).
- Prefer the simplest solution that meets the requirement. No speculative abstraction, no unused configuration, no new dependency when the standard library or an existing dependency is enough.
- Keep files small and single-purpose. Put pure logic in testable modules, separate from UI or I/O.

### Naming

| Item | Convention | Example |
|---|---|---|
| App directory, image, workflow | kebab-case, no type suffix | `apps/invoice-parser`, `app-invoice-parser.yml` |
| Files | the stack's convention | `TaskCard.jsx`, `dates.js`, `InvoiceService.java` |
| Branches | `<type>/<short-description>` | `feat/my-todo-list-recurring`, `fix/my-todo-list-timezone` |
| Commits | [Conventional Commits](https://www.conventionalcommits.org) with the app as scope | `feat(my-todo-list): add recurring tasks` |

### Language

- Code, identifiers, comments, commit messages and documentation: English.
- User-facing text inside an app: the language of that app's audience (French for `my-todo-list`).

### Comments

- Write comments for a reader who discovers the code: what a non-obvious block does, why a choice was made, how to use a module.
- Each new file starts with a one-line comment stating its purpose (except JSON and generated files).
- Never write comments describing the change being made ("added", "fixed", "now uses", "refactored", "new"). That belongs in the commit message.
- Do not comment obvious code.

### Tests

- Every change in behaviour comes with a unit test. Bugs are fixed with a test that fails before the fix.
- Tests are deterministic: fake timers and time zones explicitly, no network.

### Security

- Never commit secrets, tokens, credentials or personal data. Configuration comes from environment variables documented in the app README; provide `.env.example` when needed.
- Validate all external input. Never build shell commands, SQL or HTML by string concatenation with untrusted data.
- Keep dependencies locked (`package-lock.json`, Maven versions); run `make audit`.
- Containers run as non-root with a read-only root filesystem. Base images are pinned by digest.
- GitHub Actions are pinned by full commit SHA with the version as a trailing comment. Workflows declare the minimum `permissions`.

The controls that enforce these rules are listed in [docs/quality/security.md](docs/quality/security.md).

### Operability and observability

Apply the [runtime contract](docs/development/app-contract.md#runtime-contract), which depends on the app's kind. A service listens on port `8080`, answers `/healthz`, exposes Prometheus metrics and OpenTelemetry traces and shuts down gracefully; a user interface and a command-line tool are exempt from part of that, and a command-line tool documents its exit codes instead. JSON logs on stdout, configuration through environment variables, a non-root user and a read-only root filesystem apply to every app.

### Documentation

Each piece of information lives in one place; other documents link to it.

| Change | Document to update |
|---|---|
| Usage, configuration, endpoints, data or layout of an app | The app's documentation, laid out as in [App documentation](docs/development/app-contract.md#app-documentation) |
| An app added or removed | The app table of the root [README.md](README.md) |
| A convention shared by the apps | The matching page under [docs/](docs) |

An app that introduces a language, a technology or a kind the repository has not used yet also updates the shared setup in the same pull request: see [Adding a stack](docs/development/app-contract.md#adding-a-stack).

## Add an app

With Claude Code, `/new-app <name> <stack>` does these steps.

1. Create `apps/<app>/` following [the app contract](docs/development/app-contract.md), from the reference implementation of its stack.
2. Copy `.github/workflows/app-my-todo-list.yml` to `app-<app>.yml`, replace `my-todo-list` with the app name, and pick the reusable verify workflow of the stack. Remove `pages: true` and the `pages` job unless the app takes over GitHub Pages ([Hand over GitHub Pages](docs/deployment.md#hand-over-github-pages)). Only a user interface deploys; a service deploys from its image, and a command-line tool has no deployment job at all, the published image being the deliverable.
3. If its language or technology is new to the repository, follow [Adding a stack](docs/development/app-contract.md#adding-a-stack).
4. Add the app, with its kind, to the table of the root [README.md](README.md).
5. After the first image is published, make its package public (see [Repository settings](docs/development/ci-cd.md#repository-settings)).

## Definition of done

- [ ] `make ci` passes in every affected app
- [ ] Tests cover the new or changed behaviour
- [ ] Documentation reflects the change
- [ ] No secrets, no debug leftovers, no change-narrating comments
- [ ] Commit messages follow Conventional Commits

## Git and pull requests

- Work on a feature branch; `main` is deployed automatically.
- Do not force-push shared branches, rewrite published history or bypass hooks (`--no-verify`).
- Pull requests use [.github/pull_request_template.md](.github/pull_request_template.md). The checks a pull request must pass are listed in [docs/development/ci-cd.md](docs/development/ci-cd.md).
- Report vulnerabilities privately, as [SECURITY.md](SECURITY.md) explains, never in an issue or a pull request.
