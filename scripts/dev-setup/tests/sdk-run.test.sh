#!/usr/bin/env bash
# Checks that the SDKMAN helpers of provision.sh run with its SDKMAN_DIR declaration, against a fake SDKMAN.
# Usage: bash scripts/dev-setup/tests/sdk-run.test.sh
set -Eeuo pipefail
script=${1:-"$(dirname "${BASH_SOURCE[0]}")/../provision.sh"}
HOME=$(mktemp -d)
LOG_FILE=$HOME/log
# shellcheck source=/dev/null
source <(grep -E '^(readonly|declare -[a-z]+) SDKMAN_DIR=' "$script"
  for fn in sdk_run install_sdkman; do
    awk -v f="$fn() {" '$0 == f { p = 1 } p { print } p && /^}$/ { exit }' "$script"
  done)

# The installer and sdkman-init.sh of the fake SDKMAN record the directory they were given.
info() { :; }
apt_install() { :; }
curl() {
  # shellcheck disable=SC2016 # expanded by the fake installer
  printf '%s\n' 'mkdir -p "$SDKMAN_DIR/bin"' \
    'echo "sdk() { echo \"sdk \$* in \$SDKMAN_DIR\"; }" >"$SDKMAN_DIR/bin/sdkman-init.sh"' >"${*: -2:1}"
}

fail=0
check() { if [[ $2 == "$3" ]]; then echo "ok   $1"; else echo "FAIL $1: '$2', expected '$3'"; fail=1; fi; }

install_sdkman
check "installer gets SDKMAN_DIR" "$([[ -s $HOME/.sdkman/bin/sdkman-init.sh ]] && echo yes)" yes
check "sdk runs with SDKMAN_DIR" "$(sdk_run version)" "sdk version in $HOME/.sdkman"
rm -rf "$HOME"
exit "$fail"
