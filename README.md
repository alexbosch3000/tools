# tools

A monorepo of small, independent applications. Each app is built, tested, packaged and deployed on its own, with the same conventions and the same CI/CD.

## Apps

| App | Kind | Description | Stack | Deployment |
|---|---|---|---|---|
| [dupscan](apps/dupscan) | Command-line tool | Finds duplicate pictures, byte-identical and visually near-identical, and reports them to Excel and CSV | Java 25, Maven, picocli | `ghcr.io/alexbosch3000/tools/dupscan` |
| [family-hub](apps/family-hub) | Service | Family organizer: planning, to-dos, shopping lists (food, DIY, garden, clothing), recipes, budget with approvals, dashboard | Java 25, Spring Boot, SQLite, TypeScript, React | `ghcr.io/alexbosch3000/tools/family-hub` |
| [my-todo-list](apps/my-todo-list) | User interface | Task manager with list and calendar views | React, Vite, NGINX | `ghcr.io/alexbosch3000/tools/my-todo-list` |
| [sky-chart](apps/sky-chart) | User interface | Natal chart from 1900 to 2030: calculation, 3D celestial sphere and solar system, time travel through houses and signs, analysis, explainable planetary dominants and course | TypeScript, React, Three.js, Astronomy Engine, Vite, NGINX | [GitHub Pages](https://alexbosch3000.github.io/tools/), `ghcr.io/alexbosch3000/tools/sky-chart` |
| [swiss-knife](apps/swiss-knife) | User interface | Everyday conversions for devs and ops: JSON, YAML, TOML, Base64, URL, bytes, charsets, timestamps, units; computed in the browser | TypeScript, Vite, NGINX | `ghcr.io/alexbosch3000/tools/swiss-knife` |
| [voice-notes](apps/voice-notes) | Service | Quick voice notes for the phone: record offline in one tap, transcribed by a self-hosted whisper.cpp, sorted into themes; optional Claude clarification | Java 25, Spring Boot, SQLite, whisper.cpp, TypeScript, React | `ghcr.io/alexbosch3000/tools/voice-notes` |

Apps are independent and deliberately heterogeneous: see [app kinds](docs/development/app-contract.md#app-kinds) for what each kind owes at runtime.

## Quick start

Prerequisites: `make`, Docker, and the toolchain of the app (see its README). On Windows, [docs/development/dev-environment.md](docs/development/dev-environment.md) sets all of them up in WSL with one script.

```bash
cd apps/my-todo-list
make help      # list targets
make install
make run       # development server
make ci        # same checks as CI
```

## Documentation

Each app documents itself in its directory (README, and `docs/` for the services). The documents below cover what the apps share, grouped by what you want to do.

| I want to | Read |
|---|---|
| Contribute a change | [CONTRIBUTING.md](CONTRIBUTING.md): rules, workflow, definition of done, adding an app |
| Set up a workstation | [docs/development/dev-environment.md](docs/development/dev-environment.md): WSL 2, Ubuntu, toolchains, Docker, uv, Ansible |
| Develop an app | [docs/development/app-contract.md](docs/development/app-contract.md): layout, documentation, Makefile, runtime contract, stack baselines |
| Understand the pipelines | [docs/development/ci-cd.md](docs/development/ci-cd.md): workflows, Dependabot, repository settings |
| Install an app on a NAS | [docs/installation.md](docs/installation.md), then the app's own steps |
| Deploy, update or roll back | [docs/deployment.md](docs/deployment.md): images, targets, GitHub Pages, rollback |
| Operate the apps | [docs/operations.md](docs/operations.md): health, logs, backups and troubleshooting per app |
| Check a quality attribute | [Security](docs/quality/security.md), [observability](docs/quality/observability.md), [availability](docs/quality/availability.md), [auditability](docs/quality/auditability.md) |
| Report a vulnerability | [SECURITY.md](SECURITY.md) |
| Work as an AI coding agent | [AGENTS.md](AGENTS.md) |
