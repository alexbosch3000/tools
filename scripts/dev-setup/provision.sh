#!/usr/bin/env bash
# Provisions an Ubuntu (WSL 2) workstation with every tool the apps of this repository need,
# plus a Python and Ansible toolchain managed by uv.
#
# Idempotent: each step inspects the current state and changes only what differs, so the script
# can be re-run at any time to repair a machine or to follow a toolchain bump in the pin files
# (.java-version, .nvmrc) of the apps.
#
# Packages come only from Ubuntu and from the vendors' official APT repositories, whose signing
# keys are checked against pinned fingerprints: updates then flow through plain `apt upgrade`.
# Two toolchains are managed under $HOME instead: Java and Maven by SDKMAN, the de facto JVM
# version manager, and Python by uv (a pinned, checksum-verified binary), which installs its own
# interpreters and isolated tools, so nothing Python-related is installed system-wide. Extras (zsh
# and DevOps command-line tools from mise, listed in dotfiles/) can be skipped with --no-extras.
#
# Run it as your regular user (not root); sudo is requested when needed.
#   ./provision.sh [--repo-url URL] [--repo-dir DIR] [--no-ocr] [--no-ansible] [--no-extras]
#
# Exit codes: 0 done, 1 error, 2 bad usage, 10 WSL must be restarted (systemd was just enabled),
# then run the script again.

set -Eeuo pipefail

readonly EXIT_RESTART_WSL=10

# Toolchain majors used when the repository cannot be read; the apps' pin files take precedence.
readonly DEFAULT_JAVA_MAJOR=25
readonly DEFAULT_NODE_MAJOR=26

# Signing key fingerprints of the third-party APT repositories. A key that does not match stops
# the script: it means a compromised download or a vendor key rotation to review by hand.
readonly DOCKER_KEY_FPR=9DC858229FC7DD38854AE2D88D81803C0EBFCD88
readonly NODESOURCE_KEY_FPR=6F71F525282841EEDAF851B42F59B5F99B1BE0B4
readonly GH_KEY_FPR=2C6106201985B60E6C7AC87323F3D4EA75716059
readonly MISE_KEY_FPR=24853EC9F655CE80B48E6C3A8B81C9D17413A06D

# Files copied into the home directory: the tool list and the shell configuration.
DOTFILES="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/dotfiles"
readonly DOTFILES

# uv release and the SHA-256 of its archive per architecture, from the release's .sha256 files.
# To upgrade: change the version and both checksums, then run the script again.
readonly UV_VERSION=0.13.13
declare -rA UV_SHA256=(
  [x86_64]=f5721ccf97321af0b405ca7d615a830a332848e3dfb293bcd93e95c829ab37a9
  [aarch64]=0fde2c32458c8679c6abfd391a99a3c313527d777859ac2331aa9882bff0aa9e
)
# SDKMAN home, the location its installer and its documentation use. Exported for its installer
# and for sdkman-init.sh: bash refuses a VAR=value prefix on a readonly variable.
declare -rx SDKMAN_DIR=$HOME/.sdkman
# Default Python of the user, installed by uv. ansible-core 2.22 needs 3.13 or later.
readonly PYTHON_VERSION=3.14

REPO_URL=https://github.com/alexbosch3000/tools.git
REPO_DIR="$HOME/src/tools"
WITH_OCR=true
WITH_ANSIBLE=true
WITH_EXTRAS=true

LOG_DIR="${XDG_STATE_HOME:-$HOME/.local/state}/dev-setup"
LOG_FILE="$LOG_DIR/provision.log"
APT_STALE=true

usage() {
  sed -n '2,20s/^# \{0,1\}//p' "$0"
}

# One timestamped line per event, on the terminal and appended to the log file for later audit.
log() {
  local line
  line="$(date -u +%Y-%m-%dT%H:%M:%SZ) [$1] $2"
  printf '%s\n' "$line"
  printf '%s\n' "$line" >>"$LOG_FILE"
}
info() { log INFO "$*"; }
warn() { log WARN "$*"; }
die() { log ERROR "$*"; exit 1; }

on_error() {
  log ERROR "command failed (line $1, exit $2): $3 - see $LOG_FILE"
}

parse_args() {
  while (($#)); do
    case "$1" in
      --repo-url) REPO_URL=${2:?--repo-url needs a value}; shift 2 ;;
      --repo-dir) REPO_DIR=${2:?--repo-dir needs a value}; shift 2 ;;
      --no-ocr) WITH_OCR=false; shift ;;
      --no-ansible) WITH_ANSIBLE=false; shift ;;
      --no-extras) WITH_EXTRAS=false; shift ;;
      -h | --help) usage; exit 0 ;;
      *) printf 'Unknown option: %s\n\n' "$1" >&2; usage >&2; exit 2 ;;
    esac
  done
}

is_wsl() {
  [[ -n "${WSL_DISTRO_NAME:-}" ]] || grep -qi microsoft /proc/sys/kernel/osrelease 2>/dev/null
}

check_preconditions() {
  [[ $EUID -ne 0 ]] || die "run as your regular user, not root: the tools are set up for that user"
  command -v sudo >/dev/null || die "sudo is required"
  # shellcheck source=/dev/null
  . /etc/os-release
  [[ "${ID:-}" == ubuntu ]] || die "Ubuntu is required (found ${ID:-unknown})"
  CODENAME=$VERSION_CODENAME
  ARCH=$(dpkg --print-architecture)
  info "Ubuntu $VERSION_ID ($CODENAME, $ARCH), user $USER$(is_wsl && printf ', WSL %s' "${WSL_DISTRO_NAME:-}")"

  sudo -v
  # Keeps the sudo ticket alive during long downloads, and stops with this script.
  (while kill -0 "$$" 2>/dev/null; do sudo -n true || exit 0; sleep 50; done) 2>/dev/null &
}

# Writes stdin to a root-owned file when its content differs. Returns 1 when nothing changed, so
# callers can restart a service only when its configuration really moved.
put_file() {
  local dest=$1 mode=${2:-0644} tmp
  tmp=$(mktemp)
  cat >"$tmp"
  if sudo cmp -s "$tmp" "$dest"; then
    rm -f "$tmp"
    return 1
  fi
  if sudo test -e "$dest" && ! sudo test -e "$dest.orig"; then
    sudo cp -p "$dest" "$dest.orig"
  fi
  sudo install -D -m "$mode" "$tmp" "$dest"
  rm -f "$tmp"
  info "wrote $dest"
}

is_installed() {
  [[ $(dpkg-query -W -f='${db:Status-Status}' "$1" 2>/dev/null) == installed ]]
}

apt_refresh_if_needed() {
  # Refreshes the package lists before the first install of a run, and again after a repository
  # or key changed. File dates are not used: they would miss a repository declared by a run that
  # stopped before its refresh, and APT would then silently pick the Ubuntu package over the
  # vendor's, or not find the vendor's package at all.
  $APT_STALE || return 0
  info "refreshing package lists"
  sudo apt-get update -qq
  APT_STALE=false
}

apt_install() {
  local missing=() pkg
  for pkg in "$@"; do
    is_installed "$pkg" || missing+=("$pkg")
  done
  ((${#missing[@]})) || return 0
  apt_refresh_if_needed
  info "installing ${missing[*]}"
  # Recommended packages are skipped to keep the distribution small; whatever is needed is named.
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends "${missing[@]}"
}

# Prints the primary fingerprint of a key file, or nothing when gpg cannot read it: under
# pipefail a failing gpg would abort the script, while the caller handles an unreadable key.
# awk reads to the end instead of exiting early, so gpg never gets SIGPIPE.
key_fingerprint() {
  { GNUPGHOME=$1 gpg --show-keys --with-colons "$2" 2>/dev/null || true; } |
    awk -F: '$1 == "fpr" && !found { print $10; found = 1 }'
}

# Installs a repository signing key after checking its fingerprint against the pinned one.
install_key() {
  local name=$1 url=$2 fpr=$3 dest=/etc/apt/keyrings/$1.gpg work actual
  work=$(mktemp -d)
  if sudo test -s "$dest"; then
    actual=$(key_fingerprint "$work" "$dest")
    if [[ $actual == "$fpr" ]]; then
      rm -rf "$work"
      return 0
    fi
  fi
  info "fetching the $name signing key"
  curl -fsSL --proto '=https' --tlsv1.2 "$url" -o "$work/key"
  actual=$(key_fingerprint "$work" "$work/key")
  [[ $actual == "$fpr" ]] || { rm -rf "$work"; die "$name key fingerprint is '$actual', expected '$fpr'"; }
  # APT reads binary keyrings everywhere; armored keys are converted once here.
  if grep -q -- '-----BEGIN PGP' "$work/key"; then
    GNUPGHOME=$work gpg --dearmor <"$work/key" >"$work/key.gpg"
  else
    cp "$work/key" "$work/key.gpg"
  fi
  sudo install -D -m 0644 "$work/key.gpg" "$dest"
  APT_STALE=true
  rm -rf "$work"
}

# Declares an APT repository in the deb822 format, bound to its own key only.
add_repo() {
  local name=$1 uri=$2 suite=$3 component=$4
  if put_file "/etc/apt/sources.list.d/$name.sources" <<EOF
Types: deb
URIs: $uri
Suites: $suite
Components: $component
Architectures: $ARCH
Signed-By: /etc/apt/keyrings/$name.gpg
EOF
  then APT_STALE=true; fi
}

configure_wsl() {
  is_wsl || return 0
  # systemd runs Docker and the automatic security updates. The Windows PATH is not appended:
  # Linux commands then never resolve to Windows binaries, and lookups stay fast. Files on the
  # Windows drives get real Linux permissions (metadata) instead of world-writable defaults.
  put_file /etc/wsl.conf <<EOF || true
[boot]
systemd=true

[user]
default=$USER

[interop]
enabled=true
appendWindowsPath=false

[automount]
options="metadata,umask=022,fmask=011"
EOF
  if [[ $(ps -p 1 -o comm=) != systemd ]]; then
    warn "systemd is not running yet: from Windows run 'wsl --terminate ${WSL_DISTRO_NAME:-<distro>}', then this script again"
    exit "$EXIT_RESTART_WSL"
  fi
}

tune_system() {
  # Ansible refuses to run without a UTF-8 locale, and minimal WSL images may define none.
  # C.UTF-8 is built into glibc: nothing to generate. A locale already chosen is kept.
  if ! grep -qs '^LANG=' /etc/default/locale; then
    sudo update-locale LANG=C.UTF-8
    info "default locale set to C.UTF-8"
  fi
  export LANG=${LANG:-C.UTF-8}

  # VS Code, Vite and the Java tooling watch many files at once; the default of 128 inotify
  # instances runs out with a few projects open ("System limit for number of file watchers").
  if put_file /etc/sysctl.d/60-file-watchers.conf <<'EOF'
fs.inotify.max_user_watches=524288
fs.inotify.max_user_instances=1024
EOF
  then sudo sysctl --quiet --load=/etc/sysctl.d/60-file-watchers.conf; fi
}

install_base() {
  apt_install ca-certificates curl gnupg git make unzip locales unattended-upgrades
  # Security updates only, applied daily by the stock Ubuntu policy.
  put_file /etc/apt/apt.conf.d/20auto-upgrades <<'EOF' || true
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
EOF
}

install_github_cli() {
  install_key github-cli https://cli.github.com/packages/githubcli-archive-keyring.gpg "$GH_KEY_FPR"
  add_repo github-cli https://cli.github.com/packages stable main
  apt_install gh
}

# Sets the "key value" lines read on stdin as global Git settings, except the keys the user
# already set: their values always win.
set_git_defaults() {
  local key value
  while read -r key value; do
    git config --global --get "$key" >/dev/null || git config --global "$key" "$value"
  done
}

configure_git() {
  local value
  set_git_defaults <<'EOF'
init.defaultBranch main
core.autocrlf input
fetch.prune true
pull.ff only
EOF
  if [[ -t 0 ]]; then
    git config --global --get user.name >/dev/null || { read -rp "Git user.name: " value && git config --global user.name "$value"; }
    git config --global --get user.email >/dev/null || { read -rp "Git user.email: " value && git config --global user.email "$value"; }
  fi
  git config --global --get user.email >/dev/null || warn "git user.name/user.email are not set"
}

login_github() {
  if gh auth status --hostname github.com >/dev/null 2>&1; then
    info "GitHub CLI already authenticated"
  elif [[ -t 0 ]]; then
    info "signing in to GitHub (device code flow: open the printed URL in your Windows browser)"
    gh auth login --hostname github.com --git-protocol https --web || warn "GitHub sign-in skipped; run 'gh auth login' later"
  else
    warn "not a terminal: GitHub sign-in skipped; run 'gh auth login' later"
  fi
  # Git then uses the GitHub CLI token over HTTPS: no SSH key or password to manage.
  if gh auth status --hostname github.com >/dev/null 2>&1; then
    gh auth setup-git --hostname github.com
  fi
}

clone_repo() {
  if [[ -d "$REPO_DIR/.git" ]]; then
    info "repository present in $REPO_DIR (left untouched)"
    return 0
  fi
  info "cloning $REPO_URL into $REPO_DIR"
  mkdir -p "$(dirname "$REPO_DIR")"
  git clone "$REPO_URL" "$REPO_DIR" || warn "clone failed; toolchain versions fall back to the defaults"
}

# Prints the distinct major versions found in the apps' pin files ("25", "v26.1.0", "26" -> 25 26).
pinned_majors() {
  [[ -d "$REPO_DIR/apps" ]] || return 0
  find "$REPO_DIR/apps" -maxdepth 3 -name "$1" -not -path '*/node_modules/*' -exec awk 1 {} + 2>/dev/null |
    tr -d ' \r' | sed -n 's/^v\{0,1\}\([0-9][0-9]*\).*/\1/p' | sort -un
}

# Runs an SDKMAN command. sdkman-init.sh is not written for strict mode, so it is sourced in a
# child bash without -e and -u; prompts are answered automatically and the exit code is sdk's.
sdk_run() {
  bash -c 'set +eu; source "$SDKMAN_DIR/bin/sdkman-init.sh"; sdkman_auto_answer=true; sdk "$@"' sdk "$@"
}

# Keeps, from the SDKMAN Java identifiers on stdin, the Temurin builds of major $1, oldest first.
temurin_ids() {
  grep -E "^$1([.+][^-]*)?-tem\$" | sort -V || true
}

install_sdkman() {
  local work
  apt_install zip unzip # SDKMAN unpacks its candidates with them
  [[ -s $SDKMAN_DIR/bin/sdkman-init.sh ]] && return 0
  info "installing SDKMAN"
  # SDKMAN publishes no checksum for its installer: it is fetched over verified HTTPS and run
  # from a file, never piped. rcupdate=false leaves the shell startup files to install_shell_env.
  work=$(mktemp -d)
  curl -fsSL --proto '=https' --tlsv1.2 -o "$work/install.sh" "https://get.sdkman.io?rcupdate=false"
  bash "$work/install.sh" >>"$LOG_FILE"
  rm -rf "$work"
}

# Earlier versions of this script installed Temurin from the Adoptium APT repository. That JDK
# and its repository are removed, so that `java` and JAVA_HOME have a single source: SDKMAN.
remove_apt_jdk() {
  local pkgs=()
  mapfile -t pkgs < <(dpkg-query -W -f '${db:Status-Abbrev} ${Package}\n' 'temurin-*' 2>/dev/null |
    awk '$1 == "ii" { print $2 }' || true)
  if ((${#pkgs[@]})); then
    info "removing the APT JDK ${pkgs[*]}, replaced by SDKMAN"
    sudo DEBIAN_FRONTEND=noninteractive apt-get purge -y -qq "${pkgs[@]}"
  fi
  if [[ -e /etc/apt/sources.list.d/adoptium.sources ]]; then
    sudo rm -f /etc/apt/sources.list.d/adoptium.sources /etc/apt/keyrings/adoptium.gpg
    APT_STALE=true
  fi
}

install_java() {
  local majors=() major available installed id default current platform
  mapfile -t majors < <(pinned_majors .java-version)
  ((${#majors[@]})) || majors=("$DEFAULT_JAVA_MAJOR")
  install_sdkman
  remove_apt_jdk

  # Temurin is the distribution CI uses (actions/setup-java). For each pinned major, the newest
  # Temurin build SDKMAN offers is installed; older builds stay until `sdk uninstall`.
  case "$ARCH" in
    amd64) platform=linuxx64 ;;
    arm64) platform=linuxarm64 ;;
    *) die "SDKMAN: unsupported architecture $ARCH" ;;
  esac
  available=$(curl -fsSL --proto '=https' --tlsv1.2 \
    "https://api.sdkman.io/2/candidates/java/$platform/versions/all" | tr ',' '\n') || available=""
  for major in "${majors[@]}"; do
    id=$(temurin_ids "$major" <<<"$available" | tail -1)
    installed=$(find "$SDKMAN_DIR/candidates/java" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' \
      2>/dev/null | temurin_ids "$major" | tail -1) || true
    if [[ -z $id ]]; then
      [[ -n $installed ]] || die "no Temurin $major build found in SDKMAN"
      warn "could not list the Temurin builds; keeping Java $installed"
    elif [[ $id != "$installed" && ! -d $SDKMAN_DIR/candidates/java/$id ]]; then
      info "installing Java $id"
      sdk_run install java "$id" >>"$LOG_FILE"
    fi
  done

  # The highest pinned major is the default JDK, in its newest installed build.
  default=$(find "$SDKMAN_DIR/candidates/java" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' |
    temurin_ids "${majors[-1]}" | tail -1)
  current=$(basename "$(readlink "$SDKMAN_DIR/candidates/java/current" 2>/dev/null)" 2>/dev/null) || true
  [[ $current == "$default" ]] || sdk_run default java "$default" >>"$LOG_FILE"
  info "JDK pinned by the apps: ${majors[*]}, default $default"

  # Maven for ad hoc commands (archetypes, one-off plugins). The apps' builds keep using their
  # wrapper, mvnw, which pins the Maven version CI uses. `sdk upgrade maven` updates it.
  if [[ ! -d $SDKMAN_DIR/candidates/maven/current ]]; then
    info "installing Maven"
    sdk_run install maven >>"$LOG_FILE"
  fi
  export JAVA_HOME=$SDKMAN_DIR/candidates/java/current
  export PATH="$JAVA_HOME/bin:$SDKMAN_DIR/candidates/maven/current/bin:$PATH"
}

install_node() {
  local majors=() major current
  mapfile -t majors < <(pinned_majors .nvmrc)
  ((${#majors[@]})) || majors=("$DEFAULT_NODE_MAJOR")
  major=${majors[-1]}
  ((${#majors[@]} == 1)) || warn "several Node.js majors pinned (${majors[*]}); installing the newest, $major"
  install_key nodesource https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key "$NODESOURCE_KEY_FPR"
  add_repo nodesource "https://deb.nodesource.com/node_$major.x" nodistro main
  # Prefers NodeSource over the older nodejs package of the Ubuntu archive.
  put_file /etc/apt/preferences.d/nodesource <<'EOF' || true
Package: nodejs
Pin: origin deb.nodesource.com
Pin-Priority: 600
EOF
  # Node.js is absent on a first run: an empty version, not an error.
  current=$(node --version 2>/dev/null | sed -n 's/^v\([0-9]*\).*/\1/p') || true
  if [[ $current != "$major" ]]; then
    apt_refresh_if_needed
    info "installing Node.js $major (found: ${current:-none})"
    sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends nodejs
    # The Ubuntu archive also ships a nodejs package, older and without npm: fail loudly
    # rather than leave the apps with the wrong toolchain.
    current=$(node --version 2>/dev/null | sed -n 's/^v\([0-9]*\).*/\1/p') || true
    [[ $current == "$major" ]] ||
      die "Node.js ${current:-none} installed instead of $major: check 'apt-cache policy nodejs'"
  fi
}

install_docker() {
  # Docker Engine from Docker's repository, inside the distribution: no Docker Desktop licence,
  # no extra VM, the same engine as CI.
  install_key docker https://download.docker.com/linux/ubuntu/gpg "$DOCKER_KEY_FPR"
  add_repo docker https://download.docker.com/linux/ubuntu "$CODENAME" stable
  apt_install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

  # Rotated, compressed container logs so that a long-running stack does not fill the disk.
  if put_file /etc/docker/daemon.json <<'EOF'
{
  "log-driver": "local",
  "live-restore": true
}
EOF
  then sudo systemctl restart docker; fi
  sudo systemctl enable --now containerd docker >/dev/null 2>&1

  # Docker group membership grants root inside this distribution only, not on Windows. It takes
  # effect at the next login.
  if [[ " $(id -nG "$USER") " != *" docker "* ]]; then
    sudo usermod -aG docker "$USER"
    info "added $USER to the docker group (effective after 'wsl --terminate')"
  fi
  sudo docker info --format '{{.ServerVersion}}' >/dev/null
}

install_uv() {
  local target bin_dir=$HOME/.local/bin work current config=$HOME/.config/uv/uv.toml
  case "$ARCH" in
    amd64) target=x86_64 ;;
    arm64) target=aarch64 ;;
    *) die "uv: unsupported architecture $ARCH" ;;
  esac
  mkdir -p "$bin_dir"
  export PATH="$bin_dir:$PATH"
  current=$(uv --version 2>/dev/null | cut -d' ' -f2) || true
  if [[ $current != "$UV_VERSION" ]]; then
    # The release archive is checked against the pinned checksum, never piped to a shell.
    info "installing uv $UV_VERSION (found: ${current:-none})"
    work=$(mktemp -d)
    curl -fsSL --proto '=https' --tlsv1.2 -o "$work/uv.tar.gz" \
      "https://github.com/astral-sh/uv/releases/download/$UV_VERSION/uv-$target-unknown-linux-gnu.tar.gz"
    echo "${UV_SHA256[$target]}  $work/uv.tar.gz" | sha256sum --check --status ||
      { rm -rf "$work"; die "uv archive checksum mismatch"; }
    tar -xzf "$work/uv.tar.gz" -C "$work" --strip-components=1
    install -m 0755 "$work/uv" "$work/uvx" "$bin_dir/"
    rm -rf "$work"
  fi

  # uv leaves the system Python to Ubuntu's own tools and uses only interpreters it installed
  # itself, so every project and tool gets the same, reproducible Python.
  if [[ ! -e $config ]]; then
    mkdir -p "$(dirname "$config")"
    printf '%s\n' '# Use only Python interpreters installed by uv, never the system one.' \
      'python-preference = "only-managed"' >"$config"
    info "wrote $config"
  elif ! grep -q '^python-preference' "$config"; then
    warn "$config has no python-preference: uv may pick the system Python"
  fi
}

install_python() {
  # --default also provides `python` and `python3` in ~/.local/bin, ahead of /usr/bin in PATH.
  # A project picks its own version through .python-version or pyproject.toml; uv fetches it.
  uv python install --quiet --default "$PYTHON_VERSION"
}

install_ansible() {
  $WITH_ANSIBLE || return 0
  # Ansible Development Tools is the bundle the Red Hat Ansible extension of VS Code expects:
  # ansible-core, ansible-lint, ansible-navigator, molecule, ansible-creator, ansible-builder.
  # uv puts it in one isolated virtual environment and links its commands into ~/.local/bin;
  # `uv tool upgrade --all` upgrades it.
  # grep reads the whole list (no -q): an early exit would make uv fail with SIGPIPE under pipefail.
  if ! uv tool list 2>/dev/null | grep '^ansible-dev-tools ' >/dev/null; then
    info "installing Ansible Development Tools with uv"
    uv tool install --quiet --python "$PYTHON_VERSION" ansible-dev-tools \
      --with-executables-from ansible-core,ansible-lint,ansible-navigator,ansible-builder,ansible-creator,molecule
  fi
  configure_vscode_ansible
}

# Points the Ansible extension, when VS Code runs in this distribution, at the interpreter of the
# tools' virtual environment. The default `python3` on PATH has no ansible module, which the
# extension reports as Ansible not found or as failed validation.
configure_vscode_ansible() {
  local settings=$HOME/.vscode-server/data/Machine/settings.json interpreter
  interpreter="$(uv tool dir)/ansible-dev-tools/bin/python"
  mkdir -p "$(dirname "$settings")"
  # The system Python only edits this JSON file; it never runs project code. A value already
  # set is kept.
  /usr/bin/python3 -I - "$settings" "$interpreter" <<'PY' ||
import json
import os
import sys

path, interpreter = sys.argv[1:]
settings = {}
if os.path.exists(path):
    with open(path, encoding="utf-8") as handle:
        settings = json.load(handle)
key = "ansible.python.interpreterPath"
if key not in settings:
    settings[key] = interpreter
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(settings, handle, indent=2)
        handle.write("\n")
    print("set " + key + " in " + path)
PY
    warn "could not update $settings (comments in the JSON?): set ansible.python.interpreterPath to $interpreter"
}

# Makes `code .` work in the distribution although the Windows PATH is not appended: only the
# VS Code launcher is linked into ~/.local/bin.
link_vscode_cli() {
  is_wsl || return 0
  local cmd=/mnt/c/Windows/System32/cmd.exe link=$HOME/.local/bin/code local_app_data dir
  [[ -x $cmd ]] || return 0
  local_app_data=$(cd /mnt/c && "$cmd" /c 'echo %LOCALAPPDATA%' 2>/dev/null | tr -d '\r') || true
  for dir in ${local_app_data:+"$(wslpath -u "$local_app_data")/Programs/Microsoft VS Code/bin"} \
    "/mnt/c/Program Files/Microsoft VS Code/bin"; do
    [[ -x "$dir/code" ]] || continue
    if [[ $(readlink "$link" 2>/dev/null) != "$dir/code" ]]; then
      ln -sfn "$dir/code" "$link"
      info "linked $link to the VS Code installed on Windows"
    fi
    return 0
  done
  warn "VS Code not found on Windows: 'code' is not available in the distribution"
}

# Copies a file of dotfiles/ into the home directory when its content differs.
put_user_file() {
  local src=$1 dest=$2
  cmp -s "$src" "$dest" && return 0
  mkdir -p "$(dirname "$dest")"
  install -m 0644 "$src" "$dest"
  info "wrote $dest"
}

# Puts a line at the top of a user file unless the file already has it, so that whatever the
# user wrote below still overrides it.
prepend_line() {
  local line=$1 file=$2 tmp
  grep -qxF "$line" "$file" 2>/dev/null && return 0
  tmp=$(mktemp)
  { printf '%s\n' "$line"; cat "$file" 2>/dev/null || true; } >"$tmp"
  install -m 0644 "$tmp" "$file"
  rm -f "$tmp"
  info "added to $file: $line"
}

install_devops_tools() {
  $WITH_EXTRAS || return 0
  # mise installs the command-line tools listed in dotfiles/mise-tools.toml under $HOME, each
  # from its project's release with a verified checksum; mise itself comes from its APT
  # repository. kcat (Kafka client) is packaged by Ubuntu.
  install_key mise https://mise.jdx.dev/gpg-key.pub "$MISE_KEY_FPR"
  add_repo mise https://mise.jdx.dev/deb stable main
  apt_install mise kcat
  put_user_file "$DOTFILES/mise-tools.toml" "$HOME/.config/mise/conf.d/dev-setup.toml"
  export PATH="$HOME/.local/share/mise/shims:$PATH"

  info "installing the command-line tools with mise (about 1.2 GB on the first run)"
  # Anonymous GitHub API calls are limited to 60 an hour, too few for this list: the GitHub CLI
  # token, when signed in, is passed to this command only. Run from $HOME so that a project's
  # own mise configuration does not interfere.
  (cd "$HOME" && GITHUB_TOKEN=$(gh auth token 2>/dev/null || true) mise install --yes --quiet)
  mise reshim

  # Hooks runner for repositories that use pre-commit, isolated like every Python tool.
  if ! uv tool list 2>/dev/null | grep '^pre-commit ' >/dev/null; then
    uv tool install --quiet --python "$PYTHON_VERSION" pre-commit
  fi

  # Readable diffs in the terminal; values the user set are kept.
  set_git_defaults <<'EOF'
core.pager delta
interactive.diffFilter delta --color-only
delta.navigate true
merge.conflictStyle zdiff3
EOF

  # Offline pages for tldr, downloaded once.
  [[ -d "${XDG_CACHE_HOME:-$HOME/.cache}/tealdeer" ]] || tldr --update >/dev/null 2>&1 ||
    warn "tldr pages not downloaded; run 'tldr --update' later"
  generate_completions
}

# Writes zsh completion files once at provisioning time: generating them in .zshrc would slow
# down every new terminal. Run the script again after adding a tool.
generate_completions() {
  local dir=$HOME/.local/share/zsh/completions name cmd
  mkdir -p "$dir"
  while read -r name cmd; do
    command -v "${cmd%% *}" >/dev/null || continue
    # shellcheck disable=SC2086 # the command line is split into words on purpose
    if $cmd >"$dir/_$name.tmp" 2>/dev/null && [[ -s "$dir/_$name.tmp" ]]; then
      mv "$dir/_$name.tmp" "$dir/_$name"
    else
      rm -f "$dir/_$name.tmp"
    fi
  done <<'EOF'
kubectl kubectl completion zsh
helm helm completion zsh
kind kind completion zsh
k9s k9s completion zsh
kustomize kustomize completion zsh
stern stern --completion zsh
uv uv generate-shell-completion zsh
gh gh completion -s zsh
EOF
}

# Managed files are overwritten on every run; ~/.profile, ~/.bashrc, ~/.zshenv and ~/.zshrc only
# get the line that loads them and otherwise stay the user's.
install_shell_env() {
  put_user_file "$DOTFILES/shell-env.sh" "$HOME/.config/dev-setup/env.sh"
  # shellcheck disable=SC2016 # $HOME is expanded by the shell that reads the file
  prepend_line '. "$HOME/.config/dev-setup/env.sh"' "$HOME/.profile"
  # The `sdk` command is a shell function, defined by sdkman-init.sh in interactive shells.
  # shellcheck disable=SC2016
  prepend_line '[ -s "$HOME/.sdkman/bin/sdkman-init.sh" ] && . "$HOME/.sdkman/bin/sdkman-init.sh"' "$HOME/.bashrc"
}

install_shell() {
  $WITH_EXTRAS || return 0
  apt_install zsh zsh-autosuggestions zsh-syntax-highlighting

  put_user_file "$DOTFILES/zshrc" "$HOME/.config/dev-setup/zshrc"
  [[ -e "$HOME/.config/starship.toml" ]] || put_user_file "$DOTFILES/starship.toml" "$HOME/.config/starship.toml"
  # shellcheck disable=SC2016 # $HOME is expanded by the shell that reads the file
  prepend_line '. "$HOME/.config/dev-setup/env.sh"' "$HOME/.zshenv"
  # shellcheck disable=SC2016
  prepend_line 'source "$HOME/.config/dev-setup/zshrc"  # managed by dev-setup; your settings go below' "$HOME/.zshrc"

  local zsh_path
  zsh_path=$(command -v zsh)
  if [[ $(getent passwd "$USER" | cut -d: -f7) != "$zsh_path" ]]; then
    sudo usermod --shell "$zsh_path" "$USER"
    info "default shell set to zsh (new terminals)"
  fi
}

install_ocr() {
  # family-hub reads photos with Tesseract during `make run` and `make test-ocr`; `make ci` does not need it.
  $WITH_OCR || return 0
  apt_install tesseract-ocr tesseract-ocr-fra
}

summary() {
  info "installed versions:"
  {
    printf '  %-10s %s\n' git "$(git --version | cut -d' ' -f3)"
    printf '  %-10s %s\n' make "$(make --version | head -1 | cut -d' ' -f3)"
    printf '  %-10s %s\n' java "$(java -version 2>&1 | head -1) ($JAVA_HOME)"
    printf '  %-10s %s\n' maven "$(mvn --version | head -1)"
    printf '  %-10s %s\n' node "$(node --version)"
    printf '  %-10s %s\n' npm "$(npm --version)"
    printf '  %-10s %s\n' docker "$(sudo docker version --format '{{.Server.Version}}')"
    printf '  %-10s %s\n' compose "$(docker compose version --short)"
    printf '  %-10s %s\n' gh "$(gh --version | head -1 | cut -d' ' -f3)"
    printf '  %-10s %s\n' uv "$(uv --version | cut -d' ' -f2)"
    printf '  %-10s %s\n' python "$(python --version | cut -d' ' -f2) ($(command -v python))"
    if $WITH_ANSIBLE; then
      printf '  %-10s %s\n' ansible "$(ansible --version | head -1)"
      printf '  %-10s %s\n' ansible-lint "$(NO_COLOR=1 ansible-lint --version 2>/dev/null | head -1)"
    fi
    if $WITH_OCR; then printf '  %-10s %s\n' tesseract "$(tesseract --version 2>&1 | head -1)"; fi
    if $WITH_EXTRAS; then
      printf '  %-10s %s\n' zsh "$(zsh --version | cut -d' ' -f2)"
      printf '  %-10s %s\n' mise "$(mise --version | cut -d' ' -f1), tools: $(cd "$HOME" && mise ls --current 2>/dev/null | awk '{ print $1 }' | paste -sd' ')"
    fi
  } | tee -a "$LOG_FILE"
  cat <<EOF

Next steps:
  1. From Windows: wsl --terminate ${WSL_DISTRO_NAME:-<distro>}   (applies the docker group and wsl.conf)
  2. cd $REPO_DIR/apps/my-todo-list && make ci
EOF
}

main() {
  parse_args "$@"
  mkdir -p "$LOG_DIR"
  trap 'on_error $LINENO $? "$BASH_COMMAND"' ERR
  info "provisioning started"
  check_preconditions
  configure_wsl
  install_base
  tune_system
  install_github_cli
  configure_git
  login_github
  clone_repo
  install_shell_env
  install_java
  install_node
  install_docker
  install_ocr
  install_uv
  install_python
  install_ansible
  link_vscode_cli
  install_devops_tools
  install_shell
  summary
  info "provisioning finished"
}

main "$@"
