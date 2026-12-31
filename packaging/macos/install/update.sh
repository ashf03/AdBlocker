#!/bin/bash
# Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
PREFIX="/usr/local/lib/adblock"
DATA_DIR="/Library/Application Support/Adblock"

if [ "$(id -u)" -ne 0 ]; then
  echo "update.sh must run as root" >&2
  exit 1
fi

install -m 755 "${ROOT}/bin/adblockd" "${PREFIX}/adblockd"
install -m 755 "${ROOT}/bin/adblock-nmh" "${PREFIX}/adblock-nmh"
install -m 755 "${ROOT}/packaging/macos/install/dns.sh" "${PREFIX}/dns.sh"
install -m 755 "${ROOT}/packaging/macos/install/dns-watchdog.sh" "${PREFIX}/dns-watchdog.sh"
if [ -f "${ROOT}/var/daemon/hostnames.json" ]; then
  install -m 644 "${ROOT}/var/daemon/hostnames.json" "${DATA_DIR}/hostnames.json"
fi

launchctl kickstart -k system/com.adblock.daemon

if ! "${PREFIX}/adblockd" -config "${DATA_DIR}/config.json" -health >/dev/null 2>&1; then
  if [ -f "${DATA_DIR}/dns-switched" ]; then
    # shellcheck source=/dev/null
    source "${PREFIX}/dns.sh"
    restore_dns
  fi
  echo "update failed health checks, and previous DNS servers were restored if they had been switched" >&2
  exit 1
fi

echo "Adblock binaries were updated, and resolver health checks passed"
