#!/bin/bash
# Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DATA_DIR="${ADBLOCK_DATA_DIR:-${ROOT}/var/daemon}"
SOCKET="${ADBLOCK_CONTROL_SOCKET:-${ROOT}/var/run/adblockd.sock}"
ORIGINS_FILE="${ROOT}/var/package/allowed-origins.txt"
WRAPPER="${ROOT}/var/adblock-nmh-dev"
HOST_JSON_NAME="com.adblock.host.json"

if [ ! -x "${ROOT}/bin/adblock-nmh" ]; then
  echo "build the native host into bin/adblock-nmh before installing the development host" >&2
  exit 1
fi
if [ ! -f "${ORIGINS_FILE}" ]; then
  echo "package the extension first so the allowed origin list exists" >&2
  exit 1
fi

mkdir -p "${DATA_DIR}" "${ROOT}/var/run" "${ROOT}/var/package"
cp "${ORIGINS_FILE}" "${DATA_DIR}/allowed-origins.txt"
cp "${ORIGINS_FILE}" "${ROOT}/var/allowed-origins.txt"

cat > "${WRAPPER}" <<EOF
#!/bin/bash
export ADBLOCK_DATA_DIR="${DATA_DIR}"
export ADBLOCK_CONTROL_SOCKET="${SOCKET}"
export ADBLOCK_UPDATER="${ROOT}/packaging/chromium/refresh-lists.sh"
exec "${ROOT}/bin/adblock-nmh" "\$@"
EOF
chmod 755 "${WRAPPER}"

write_manifest() {
  local dest="$1"
  mkdir -p "${dest}"
  python3 - <<PY
import json, pathlib
origins = [line.strip() for line in pathlib.Path("${ORIGINS_FILE}").read_text().splitlines() if line.strip() and not line.startswith("#")]
manifest = {
  "name": "com.adblock.host",
  "description": "Adblock native messaging host",
  "path": "${WRAPPER}",
  "type": "stdio",
  "allowed_origins": origins
}
pathlib.Path("${dest}/${HOST_JSON_NAME}").write_text(json.dumps(manifest, indent=2) + "\n")
PY
}

write_manifest "${HOME}/Library/Application Support/Google/Chrome/NativeMessagingHosts"
write_manifest "${HOME}/Library/Application Support/Chromium/NativeMessagingHosts"
write_manifest "${HOME}/Library/Application Support/Microsoft Edge/NativeMessagingHosts"

echo "The development native messaging host is installed for the packaged extension origins"
