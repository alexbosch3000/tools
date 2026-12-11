#!/usr/bin/env bash
# Checks which SDKMAN Java identifiers provision.sh treats as Temurin builds of a given major.
# Usage: bash scripts/dev-setup/tests/temurin-ids.test.sh
set -Eeuo pipefail
script=${1:-"$(dirname "${BASH_SOURCE[0]}")/../provision.sh"}
# shellcheck source=/dev/null
source <(awk '$0 == "temurin_ids() {" { p = 1 } p { print } p && /^}$/ { exit }' "$script")

ids='21.0.9-tem
25-tem
25.0.10-tem
25.0.5.1+2-tem
25.0.9-tem
25.0.10-graal
250.0.1-tem
26.0.1-tem'

fail=0
check() {
  local actual
  actual=$(temurin_ids "$2" <<<"$ids" | paste -sd' ')
  if [[ $actual == "$3" ]]; then echo "ok   $1"; else echo "FAIL $1: '$actual', expected '$3'"; fail=1; fi
}

check "Temurin builds of the major only, oldest first" 25 "25-tem 25.0.5.1+2-tem 25.0.9-tem 25.0.10-tem"
check "no build of the major: empty, not an error" 17 ""
check "another major" 21 "21.0.9-tem"
exit "$fail"
