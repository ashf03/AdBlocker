#!/bin/bash
# Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

set -euo pipefail

FLAG_PATH="/Library/Application Support/Adblock/dns-switched"
DAEMON="/usr/local/lib/adblock/adblockd"
CONFIG="/Library/Application Support/Adblock/config.json"

if [ ! -f "${FLAG_PATH}" ]; then
  exit 0
fi

if "${DAEMON}" -config "${CONFIG}" -health >/dev/null 2>&1; then
  if python3 - <<'PY'
import json, pathlib, sys
cfg = json.loads(pathlib.Path("/Library/Application Support/Adblock/config.json").read_text())
sys.exit(0 if cfg.get("dnsReady") else 1)
PY
  then
    if nc -z 127.0.0.1 53 >/dev/null 2>&1; then
      exit 0
    fi
  else
    exit 0
  fi
fi

# shellcheck source=/dev/null
source /usr/local/lib/adblock/dns.sh
restore_dns
echo "restored previous DNS servers because the local resolver was unhealthy"
