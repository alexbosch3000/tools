#!/usr/bin/env bash
# Checks when provision.sh refreshes the APT package lists, with APT and sudo stubbed out: no root, no network.
# Usage: bash scripts/dev-setup/tests/apt-refresh.test.sh
# The stubs are called by the functions sourced from provision.sh, which shellcheck cannot follow.
# shellcheck disable=SC2317,SC2329,SC2034
set -Eeuo pipefail
script=${1:-"$(dirname "${BASH_SOURCE[0]}")/../provision.sh"}
work=$(mktemp -d)
for fn in apt_refresh_if_needed apt_install add_repo; do
  awk -v f="$fn() {" '$0 == f { p = 1 } p { print } p && /^}$/ { exit }' "$script" >>"$work/fns.sh"
done
grep -E '^APT_(STALE|REFRESHED)=' "$script" >>"$work/fns.sh"
# shellcheck source=/dev/null
source "$work/fns.sh"

refreshes=0
info() { :; }
ARCH=amd64
INSTALLED=" "
is_installed() { [[ $INSTALLED == *" $1 "* ]]; }
sudo() {
  case "$*" in
    *"apt-get update"*) refreshes=$((refreshes + 1)) ;;
    *"apt-get install"*) for p in "${@: -1}"; do INSTALLED+="$p "; done ;;
  esac
}
SOURCE_CHANGES=true
put_file() { cat >/dev/null; $SOURCE_CHANGES; }

fail=0
check() { if [[ $refreshes -eq $2 ]]; then echo "ok   $1"; else echo "FAIL $1: $refreshes refreshes, expected $2"; fail=1; fi; }

apt_install curl
check "first install of a run refreshes" 1
add_repo adoptium https://example/deb resolute main
apt_install temurin-25-jdk
check "install after a new repository refreshes again" 2
SOURCE_CHANGES=false
add_repo adoptium https://example/deb resolute main
apt_install docker-ce
check "unchanged repository: no extra refresh" 2
apt_install docker-ce
check "nothing missing: no refresh" 2
rm -rf "$work"
exit "$fail"
