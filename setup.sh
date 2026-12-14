#!/usr/bin/env bash
# Replicates all bundled AI_Use_Enhancer plugins, skills, rules & hooks onto this machine.
# Usage: ./setup.sh [--dry-run | --apply | --verify] [--target auto|antigravity|claude|both] [--allow-write-root ~/Dev]
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ $# -eq 0 ]; then
  exec node "$SCRIPT_DIR/scripts/sync-env.mjs" --apply
else
  exec node "$SCRIPT_DIR/scripts/sync-env.mjs" "$@"
fi
