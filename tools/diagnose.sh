#!/bin/bash
# Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-${ROOT}/var/diagnostic-report.txt}"
mkdir -p "$(dirname "${OUT}")"

{
  echo "Adblock local diagnostic report"
  echo "generatedAt=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "This report stays on the machine. It omits request logs and browsing history."
  echo
  echo "node=$(node -v 2>/dev/null || echo missing)"
  echo "chrome=$(/usr/bin/osascript -e 'id of app "Google Chrome"' >/dev/null 2>&1 && echo present || echo missing)"
  echo
  if [ -f "${ROOT}/apps/extension/artifacts/manifest.json" ]; then
    python3 - <<PY
import json, pathlib
manifest = json.loads(pathlib.Path("${ROOT}/apps/extension/artifacts/manifest.json").read_text())
report = manifest.get("report") or {}
print(f"compiledGeneratedAt={manifest.get('generatedAt', '')}")
print(f"acceptedNetwork={report.get('acceptedNetwork', '')}")
print(f"acceptedCosmetic={report.get('acceptedCosmetic', '')}")
print(f"acceptedScriptlets={report.get('acceptedScriptlets', '')}")
print(f"rejectedCount={report.get('rejectedCount', report.get('rejected', ''))}")
PY
  else
    echo "compiled artifacts are missing"
  fi
  echo
  echo "requestLogIncluded=false"
} > "${OUT}"

echo "Wrote ${OUT}"
