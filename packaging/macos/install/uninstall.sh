#!/bin/bash
# Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

set -euo pipefail

PREFIX="/usr/local/lib/adblock"
DATA_DIR="/Library/Application Support/Adblock"

if [ "$(id -u)" -ne 0 ]; then
  echo "uninstall.sh must run as root" >&2
  exit 1
fi

if [ -f "${PREFIX}/dns.sh" ]; then
  # shellcheck source=/dev/null
  source "${PREFIX}/dns.sh"
  restore_dns
elif [ -f "${DATA_DIR}/dns-backup.json" ]; then
  echo "dns.sh is missing, so DNS is being returned to automatic configuration" >&2
  while IFS= read -r service; do
    [ -z "${service}" ] && continue
    networksetup -setdnsservers "${service}" empty
  done < <(networksetup -listallnetworkservices | tail -n +2 | sed 's/^\*//')
fi

launchctl bootout system/com.adblock.dns-watchdog >/dev/null 2>&1 || true
launchctl bootout system/com.adblock.daemon >/dev/null 2>&1 || true
rm -f /Library/LaunchDaemons/com.adblock.dns-watchdog.plist
rm -f /Library/LaunchDaemons/com.adblock.daemon.plist
rm -f /Library/Google/Chrome/NativeMessagingHosts/com.adblock.host.json
rm -f "/Library/Application Support/Chromium/NativeMessagingHosts/com.adblock.host.json"
rm -rf "${PREFIX}" /var/run/adblock
rm -rf "${DATA_DIR}" /Library/Logs/Adblock

echo "Adblock was removed, and DNS was restored before the daemon was stopped"
