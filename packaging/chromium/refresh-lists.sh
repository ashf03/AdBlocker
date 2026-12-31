#!/bin/bash
# Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DATA_DIR="${ADBLOCK_DATA_DIR:-${ROOT}/var/daemon}"

mkdir -p "${DATA_DIR}" "${ROOT}/var"
if [ -f "${DATA_DIR}/subscriptions.json" ]; then
  cp "${DATA_DIR}/subscriptions.json" "${ROOT}/var/subscriptions.json"
fi

cd "${ROOT}"
npm run compile-lists

mkdir -p "${DATA_DIR}"
if [ -f "${ROOT}/var/daemon/hostnames.json" ]; then
  cp "${ROOT}/var/daemon/hostnames.json" "${DATA_DIR}/hostnames.json"
fi
if [ -f "${ROOT}/apps/extension/artifacts/manifest.json" ]; then
  python3 - <<PY
import json, pathlib
manifest = json.loads(pathlib.Path("${ROOT}/apps/extension/artifacts/manifest.json").read_text())
pathlib.Path("${DATA_DIR}/generated-at.txt").write_text(str(manifest.get("generatedAt", "")) + "\n")
PY
fi

UNPACKED="${ROOT}/var/package/unpacked"
if [ -d "${UNPACKED}/artifacts" ]; then
  rm -rf "${UNPACKED}/artifacts"
  cp -R "${ROOT}/apps/extension/artifacts" "${UNPACKED}/artifacts"
  python3 - <<PY
import json, pathlib
source = json.loads(pathlib.Path("${ROOT}/apps/extension/manifest.json").read_text())
packaged_path = pathlib.Path("${UNPACKED}/manifest.json")
packaged = json.loads(packaged_path.read_text())
packaged["declarative_net_request"] = source.get("declarative_net_request")
packaged_path.write_text(json.dumps(packaged, indent=2) + "\n")
PY
fi
