#!/bin/bash
# Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
PREFIX="/usr/local/lib/adblock"
DATA_DIR="/Library/Application Support/Adblock"
LOG_DIR="/Library/Logs/Adblock"
RUN_DIR="/var/run/adblock"

if [ "$(id -u)" -ne 0 ]; then
  echo "install.sh must run as root so it can bind DNS later and write LaunchDaemons" >&2
  exit 1
fi

if ! dscl . -read /Users/_adblock >/dev/null 2>&1; then
  uid=399
  while dscl . -search /Users UniqueID "${uid}" | grep -q .; do
    uid=$((uid - 1))
  done
  if ! dscl . -read /Groups/_adblock >/dev/null 2>&1; then
    dscl . -create /Groups/_adblock
    dscl . -create /Groups/_adblock PrimaryGroupID "${uid}"
  fi
  dscl . -create /Users/_adblock
  dscl . -create /Users/_adblock UserShell /usr/bin/false
  dscl . -create /Users/_adblock RealName "Adblock"
  dscl . -create /Users/_adblock UniqueID "${uid}"
  dscl . -create /Users/_adblock PrimaryGroupID "${uid}"
  dscl . -create /Users/_adblock NFSHomeDirectory /var/empty
fi

mkdir -p "${PREFIX}" "${DATA_DIR}" "${LOG_DIR}" "${RUN_DIR}"
chown _adblock:_adblock "${DATA_DIR}" "${LOG_DIR}" "${RUN_DIR}"
install -m 755 "${ROOT}/bin/adblockd" "${PREFIX}/adblockd"
install -m 755 "${ROOT}/bin/adblock-nmh" "${PREFIX}/adblock-nmh"
install -m 755 "${ROOT}/packaging/chromium/refresh-lists.sh" "${PREFIX}/refresh-lists"
install -m 755 "${ROOT}/packaging/macos/install/dns.sh" "${PREFIX}/dns.sh"
install -m 755 "${ROOT}/packaging/macos/install/dns-watchdog.sh" "${PREFIX}/dns-watchdog.sh"
install -m 644 "${ROOT}/packaging/macos/config.json" "${DATA_DIR}/config.json"
chown _adblock:_adblock "${DATA_DIR}/config.json"
if [ -f "${ROOT}/var/daemon/hostnames.json" ]; then
  install -m 644 "${ROOT}/var/daemon/hostnames.json" "${DATA_DIR}/hostnames.json"
fi
chown -R _adblock:_adblock "${DATA_DIR}" "${LOG_DIR}" "${RUN_DIR}"
install -m 644 "${ROOT}/packaging/macos/launchd/com.adblock.daemon.plist" /Library/LaunchDaemons/com.adblock.daemon.plist
install -m 644 "${ROOT}/packaging/macos/launchd/com.adblock.dns-watchdog.plist" /Library/LaunchDaemons/com.adblock.dns-watchdog.plist
if [ -f "${ROOT}/var/package/allowed-origins.txt" ]; then
  install -m 644 "${ROOT}/var/package/allowed-origins.txt" "${DATA_DIR}/allowed-origins.txt"
fi
python3 - <<PY
import json, pathlib
template = json.loads(pathlib.Path("${ROOT}/packaging/chromium/native-messaging/com.adblock.host.json").read_text())
origins_path = pathlib.Path("${DATA_DIR}/allowed-origins.txt")
if origins_path.exists():
    template["allowed_origins"] = [line.strip() for line in origins_path.read_text().splitlines() if line.strip() and not line.startswith("#")]
path = json.dumps(template, indent=2) + "\n"
pathlib.Path("/Library/Google/Chrome/NativeMessagingHosts").mkdir(parents=True, exist_ok=True)
pathlib.Path("/Library/Google/Chrome/NativeMessagingHosts/com.adblock.host.json").write_text(path)
pathlib.Path("/Library/Application Support/Chromium/NativeMessagingHosts").mkdir(parents=True, exist_ok=True)
pathlib.Path("/Library/Application Support/Chromium/NativeMessagingHosts/com.adblock.host.json").write_text(path)
PY

launchctl bootout system/com.adblock.daemon >/dev/null 2>&1 || true
launchctl bootstrap system /Library/LaunchDaemons/com.adblock.daemon.plist
launchctl enable system/com.adblock.daemon
launchctl kickstart -k system/com.adblock.daemon

for _ in 1 2 3 4 5 6 7 8 9 10; do
  if "${PREFIX}/adblockd" -config "${DATA_DIR}/config.json" -health >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

if ! "${PREFIX}/adblockd" -config "${DATA_DIR}/config.json" -health >/dev/null 2>&1; then
  echo "adblockd failed its health check, and system DNS was left unchanged" >&2
  exit 1
fi

dns_ready="$(python3 - <<'PY'
import json, pathlib
print("true" if json.loads(pathlib.Path("/Library/Application Support/Adblock/config.json").read_text()).get("dnsReady") else "false")
PY
)"

# shellcheck source=/dev/null
source "${PREFIX}/dns.sh"
if [ "${dns_ready}" = "true" ]; then
  save_dns
  switch_dns_to_localhost
  launchctl bootout system/com.adblock.dns-watchdog >/dev/null 2>&1 || true
  launchctl bootstrap system /Library/LaunchDaemons/com.adblock.dns-watchdog.plist
  echo "Adblock is installed, and system DNS now points at the local resolver"
else
  echo "Adblock is installed. System DNS was left unchanged because the local resolver is not yet serving queries"
fi
