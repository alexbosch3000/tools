# Development environment

A workstation that can build, test and run every app of this repository: Windows with WSL 2 and
Ubuntu LTS, set up by two idempotent scripts in [`scripts/dev-setup/`](../../scripts/dev-setup).

## What the apps need

| Tool | Why | Source |
|---|---|---|
| `git`, `make`, `curl`, `zip`, `unzip` | Clone, the `Makefile` interface, the Maven Wrapper and SDKMAN downloads | Ubuntu |
| Temurin JDK (version of `.java-version`, 25 today) | `dupscan`, `family-hub`, `voice-notes`; same distribution as CI | [SDKMAN](https://sdkman.io) |
| Maven | Ad hoc commands only: each Java app builds with its wrapper, `mvnw`, which fetches the Maven version it pins | SDKMAN |
| Node.js and npm (version of `.nvmrc`, 26 today) | `my-todo-list`, `sky-chart`, `swiss-knife` and the `web/` interfaces | NodeSource APT repository |
| Docker Engine, Buildx, Compose | `make image`, `smoke`, `image-run`, `observe`, `whisper` | Docker APT repository |
| GitHub CLI (`gh`) | Sign-in, Git credentials over HTTPS, pull requests | GitHub APT repository |
| Tesseract with French data (optional) | `family-hub`: `make run` reading photos, `make test-ocr` | Ubuntu |
| Google Chrome or Chromium (optional) | `sky-chart`: browser tests in `make test`, skipped without a browser (`CHROME_PATH` points to a Chromium), and `make compare-site` | Not installed by the setup scripts |
| uv, Python (3.14 by default) | Python projects and tools, isolated per project or per tool; `sky-chart` regenerates its Swiss Ephemeris reference values with it | uv release, checksum pinned in `provision.sh` |
| Ansible Development Tools (optional) | `ansible`, `ansible-lint`, `ansible-navigator`, `molecule`... for the VS Code Ansible extension | PyPI, through `uv tool` |
| zsh and DevOps tools (optional, see [Shell and tools](#shell-and-tools)) | Prompt, navigation, Kubernetes, IaC, security scanners, diagrams | Ubuntu, and mise (APT repository) for the command-line tools |

## Choices

- **WSL 2 with Ubuntu LTS** (26.04 by default): the most widely used distribution on WSL and in
  CI runners, with five years of security updates.
- **Docker Engine inside the distribution**, not Docker Desktop: no licence, no second VM, the same
  engine as CI.
- **APT for system packages**: every package comes from Ubuntu or from its vendor's official
  repository. Each signing key is checked against a fingerprint pinned in `provision.sh`, and each
  repository is bound to its own key. `sudo apt upgrade` updates them; security updates are applied
  daily by `unattended-upgrades`.
- **Java through SDKMAN**: the version manager most used by the JVM community installs the JDKs
  and Maven under `~/.sdkman`, several versions side by side, switched with `sdk use` or
  `sdk default`. Its installer has no published checksum: it is downloaded over HTTPS and run from
  a file. A machine provisioned with the former Adoptium APT JDK has it removed on the next run.
- **Toolchains follow the pin files**: `provision.sh` reads the `.java-version` and `.nvmrc` files of
  the cloned repository. Running it again after a bump installs the new version.
- **Python through uv only**: uv is the one tool that installs Python interpreters, project
  virtual environments and command-line tools, all under `$HOME`. It is configured with
  `python-preference = "only-managed"`, so the system `python3` stays reserved to Ubuntu's own
  tools; no `pip`, `venv` or Python package is installed system-wide. `python` and `python3` in
  your shell are uv's default interpreter (`~/.local/bin`).

## WSL settings and known issues

| Setting | Where | Why |
|---|---|---|
| `systemd=true` | `/etc/wsl.conf` | Runs Docker and the automatic security updates as services. |
| `appendWindowsPath=false` | `/etc/wsl.conf` | Linux commands never resolve to Windows binaries (`node.exe`, `java.exe`...), and command lookup no longer scans slow `/mnt/c` folders. Only `code` is linked back, into `~/.local/bin`. |
| `options="metadata,umask=022,fmask=011"` | `/etc/wsl.conf` | Real Linux permissions on `/mnt/c`: files are no longer world-writable, which Ansible rejects ("ansible.cfg in a world writable directory, ignoring it") and which breaks SSH keys. |
| `LANG=C.UTF-8` if no locale is set | `/etc/default/locale` | Ansible refuses to run without a UTF-8 locale. |
| More inotify watches and instances | `/etc/sysctl.d/60-file-watchers.conf` | VS Code, Vite and Maven watchers otherwise stop with "System limit for number of file watchers reached". |
| Rotated container logs | `/etc/docker/daemon.json` | A long-running stack does not fill the virtual disk. |
| `guiApplications=false` | `%USERPROFILE%\.wslconfig` | No WSLg compositor: VS Code runs on Windows, so this saves memory. |
| `autoMemoryReclaim=dropcache` | `%USERPROFILE%\.wslconfig` | Memory held by the Linux page cache goes back to Windows when the VM is idle. |
| `networkingMode=mirrored` (`-MirroredNetworking`) | `%USERPROFILE%\.wslconfig` | Opt-in, Windows 11 22H2+: shares the Windows network interfaces, the fix for most VPN issues. |

`sparseVhd` is deliberately not enabled: WSL reports sparse virtual disks as unsafe, and they have
produced zero-filled files. `setup-wsl.ps1` also turns a sparse disk of the development
distribution back into a regular one (`wsl --manage <distro> --set-sparse false`). Settings
already present in `.wslconfig` are never overwritten. A Linux file that already exists is saved
once as `<file>.orig` before being replaced.

## Setup

Prerequisites: Windows 10 2004 or Windows 11, PowerShell 5.1 (built in), and administrator rights
the first time only. Neither Git nor Docker is needed on Windows.

Get the two files of `scripts/dev-setup/` (repository archive or clone), then from PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\dev-setup\setup-wsl.ps1
```

| Step | What happens |
|---|---|
| 1 | Enables WSL if needed. This first run needs an elevated prompt and a reboot; run the script again afterwards. |
| 2 | Updates WSL, adds the missing settings to `%USERPROFILE%\.wslconfig`. |
| 3 | Installs the distribution and creates your Linux user; you choose its `sudo` password. |
| 4 | Runs `provision.sh`: packages, system settings, Git defaults, GitHub sign-in (device code shown in the terminal), clone into `~/src/tools`, toolchains, Docker, uv, Python, Ansible tools, `code` link, then zsh and the DevOps tools. The Nerd Font is installed on Windows with winget. |
| 5 | Restarts the distribution so that `wsl.conf` and the `docker` group take effect. |

Options: `-Distro Ubuntu-24.04`, `-UserName <name>`, `-RepoUrl <url>`, `-NoOcr`, `-NoAnsible`,
`-NoExtras`, `-MirroredNetworking`.

When `.wslconfig` changed, run `wsl --shutdown` once: it stops every distribution, so the script
leaves that to you.

Already on Ubuntu, in WSL or not? Run `scripts/dev-setup/provision.sh` directly, as your user.
Its log is kept in `~/.local/state/dev-setup/provision.log`.

## Daily use

```bash
wsl -d Ubuntu-26.04                   # from Windows
cd ~/src/tools/apps/my-todo-list
make ci
```

Work in the Linux file system (`~/src/...`), not under `/mnt/c`: builds are several times faster
and file modes such as the executable bit of `mvnw` are kept.

## VS Code

VS Code stays installed on Windows; its **WSL** extension runs a server in the distribution, and
language extensions run there, next to the tools.

1. Install the **WSL** extension (`ms-vscode-remote.remote-wsl`) on Windows.
2. Open the project from the distribution, `cd ~/src/tools && code .`, or from Windows with
   `code --remote wsl+Ubuntu-26.04 ~/src/tools`. The status bar then shows `WSL: Ubuntu-26.04`.
3. Install the **Ansible** extension (`redhat.ansible`) *in WSL* (Extensions view, "Install in
   WSL: Ubuntu-26.04") and disable it on Windows, where Ansible cannot run.

`provision.sh` sets `ansible.python.interpreterPath` in the WSL machine settings
(`~/.vscode-server/data/Machine/settings.json`) to the Python of the Ansible tools environment,
so the extension finds `ansible`, `ansible-lint` and their modules. Errors such as "Ansible is not
installed", "ansible-lint not found" or "Failed to find the Python interpreter" usually mean the
extension runs on Windows, or in WSL without that setting.

## Python with uv

```bash
uv init my-project && cd my-project   # project with pyproject.toml, .python-version, uv.lock
uv add requests                       # dependency, locked
uv run python main.py                 # runs in the project's .venv, created on demand
uv python install 3.13                # another interpreter, if a project pins it
uvx ruff check .                      # one-off tool, in a throw-away environment
uv tool install pre-commit            # permanent tool, in its own environment
```

`pip install` into a uv interpreter is refused on purpose (externally managed): use `uv add` in
a project, `uv pip install` in a virtual environment, or `uv tool install` for a command.
Ansible collections go with the playbooks: `ansible-galaxy collection install -r requirements.yml`.

## Java with SDKMAN

`provision.sh` installs, for each major of the `.java-version` files, the newest Temurin build
SDKMAN offers, makes the highest one the default, and adds Maven. `JAVA_HOME` and the `PATH` point
to SDKMAN's current versions in every process (`~/.config/dev-setup/env.sh`), so `make`, VS Code
and its Java extensions see the same JDK as your terminal.

```bash
sdk current                           # versions in use
sdk list java | grep -- -tem          # Temurin builds available
sdk install java 21.0.9-tem           # another JDK, side by side
sdk use java 21.0.9-tem               # this terminal only
sdk upgrade                           # newer Maven (and any other candidate)
sdk install gradle                    # other candidates: gradle, kotlin, jbang, springboot, quarkus, visualvm...
```

## Shell and tools

zsh becomes the default shell, with suggestions from history (accept with the right arrow),
syntax highlighting, shared history and a [Starship](https://starship.rs) prompt showing the git
state, the Kubernetes context (in red for a context named `*prod*`), toolchain versions and the
duration of slow commands. Select **JetBrainsMono Nerd Font** in Windows Terminal (profile >
Appearance) and in VS Code (`terminal.integrated.fontFamily`) so its symbols render.

The command-line tools come from [mise](https://mise.jdx.dev), which downloads each one from its
project's release and verifies its checksum (about 1.2 GB in all). The list, with one line on each
tool, is [`dotfiles/mise-tools.toml`](../../scripts/dev-setup/dotfiles/mise-tools.toml):

| Area | Tools |
|---|---|
| Shell | `fzf`, `zoxide`, `eza`, `bat`, `rg`, `fd`, `jq`, `yq`, `delta`, `direnv`, `tldr`, `glow`, `dust`, `btop`, `xh` |
| Git and containers | `lazygit`, `lazydocker`, `dive`, `hadolint`, `pre-commit` |
| Kubernetes | `kubectl`, `kubectx`, `kubens`, `k9s`, `helm`, `kustomize`, `stern`, `kind`, `kubeconform` |
| Infrastructure as code | `tofu` (OpenTofu), `tflint` |
| Security and supply chain | `syft`, `grype` (the scanner CI runs), `gitleaks`, `actionlint`, `shellcheck`, `sops`, `age` |
| Architecture, performance, messaging | `d2`, `k6`, `kcat` (Kafka) |

| Keys and aliases | Effect |
|---|---|
| `Ctrl-R` / `Ctrl-T` / `Alt-C` | Fuzzy search in history / files (with preview) / directories |
| `z <part of a path>` | Jump to a directory visited before |
| `ll`, `la`, `lt` | Listing with git status, hidden files, tree |
| `k`, `kx`, `kn`, `tf`, `lg`, `lzd`, `dc`, `gs` | `kubectl`, `kubectx`, `kubens`, `tofu`, `lazygit`, `lazydocker`, `docker compose`, `git status` |

Your own settings go in `~/.zshrc`, below its first line, and your own tools in
`~/.config/mise/config.toml` (`mise use -g <tool>`). The files provisioned under
`~/.config/dev-setup/` and `~/.config/mise/conf.d/` are overwritten on every run;
`~/.config/starship.toml` is written once, then left to you. Git shows diffs through `delta`
unless you set another `core.pager`.

Some more worth a look, left out because they depend on your platforms: `mise use -g aws-cli`,
`gcloud`, `argocd`, `terragrunt`, `helmfile`, `trivy` or `cosign`. The Azure CLI is not in mise:
`uv tool install azure-cli`.

## Maintenance

| Task | Command |
|---|---|
| Update every tool | `sudo apt update && sudo apt upgrade` |
| Update the command-line tools | `mise upgrade` |
| Update the JDK to the newest Temurin build | `scripts/dev-setup/provision.sh` again, then `sdk uninstall java <old build>` |
| Update SDKMAN and Maven | `sdk selfupdate && sdk upgrade maven` |
| Check the setup scripts after changing them | `shellcheck -x scripts/dev-setup/*.sh scripts/dev-setup/tests/*.sh`, then `for t in scripts/dev-setup/tests/*.test.sh; do bash "$t"; done` |
| Update Python tools (Ansible...) and interpreters | `uv tool upgrade --all && uv python upgrade` |
| Update uv | Bump `UV_VERSION` and its checksums in `provision.sh`, run it again |
| Follow a toolchain bump, repair a machine | `scripts/dev-setup/provision.sh` again |
| Free disk used by images and build cache | `docker system prune` |
| Start from scratch | `wsl --unregister Ubuntu-26.04` (deletes the distribution and its files), then `setup-wsl.ps1` |

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `apt`: "Release file is not valid yet", TLS errors after the laptop slept | The VM clock drifted: `sudo hwclock -s`, or `wsl --shutdown`. |
| Containers stop when every terminal is closed | WSL stops an idle VM; keep a WSL terminal or VS Code window open while a stack runs. |
| DNS or network fails on a VPN | Run `setup-wsl.ps1 -MirroredNetworking`, then `wsl --shutdown`. |
| Maven "Non-parseable POM ... \u0", `ClassNotFoundException` from a plugin, corrupted archives | Files zero-filled on a sparse disk: run `setup-wsl.ps1` again (it turns the disk back into a regular one), then `rm -rf ~/.m2/repository ~/.m2/wrapper` and `uv cache clean && uv tool install --reinstall ansible-dev-tools`. |
| `code` not found in WSL | VS Code was installed after provisioning: run `provision.sh` again. |
| Virtual disk keeps its size after deleting files | `wsl --shutdown`, then compact the distribution's `ext4.vhdx` with `diskpart` (`select vdisk file=...`, `compact vdisk`). |
