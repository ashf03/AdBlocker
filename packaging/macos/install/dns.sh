#!/bin/bash
# Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

set -euo pipefail

DATA_DIR="/Library/Application Support/Adblock"
BACKUP_PATH="${DATA_DIR}/dns-backup.json"
FLAG_PATH="${DATA_DIR}/dns-switched"

list_services() {
  networksetup -listallnetworkservices | tail -n +2 | sed 's/^\*//'
}

save_dns() {
  mkdir -p "${DATA_DIR}"
  python3 - "${BACKUP_PATH}" <<'PY'
import json, subprocess, sys
backup_path = sys.argv[1]
services = subprocess.check_output(["networksetup", "-listallnetworkservices"], text=True).splitlines()[1:]
payload = {}
for raw in services:
    name = raw[1:] if raw.startswith("*") else raw
    name = name.strip()
    if not name:
        continue
    servers = subprocess.check_output(["networksetup", "-getdnsservers", name], text=True).strip().splitlines()
    if servers and servers[0].startswith("There aren't any"):
        payload[name] = []
    else:
        payload[name] = servers
with open(backup_path, "w", encoding="utf-8") as handle:
    json.dump(payload, handle, indent=2)
    handle.write("\n")
PY
}

switch_dns_to_localhost() {
  while IFS= read -r service; do
    [ -z "${service}" ] && continue
    networksetup -setdnsservers "${service}" 127.0.0.1
  done < <(list_services)
  touch "${FLAG_PATH}"
}

restore_dns() {
  if [ ! -f "${BACKUP_PATH}" ]; then
    while IFS= read -r service; do
      [ -z "${service}" ] && continue
      networksetup -setdnsservers "${service}" empty
    done < <(list_services)
    rm -f "${FLAG_PATH}"
    return
  fi
  python3 - "${BACKUP_PATH}" <<'PY'
import json, subprocess, sys
backup = json.load(open(sys.argv[1], encoding="utf-8"))
for name, servers in backup.items():
    if servers:
        subprocess.check_call(["networksetup", "-setdnsservers", name, *servers])
    else:
        subprocess.check_call(["networksetup", "-setdnsservers", name, "empty"])
PY
  rm -f "${FLAG_PATH}"
}
