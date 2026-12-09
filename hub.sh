#!/usr/bin/env bash
# Starts (or reuses) the AI_Use_Enhancer Central Control Hub in the background on macOS/Linux,
# or stops it cleanly with --stop.
# Usage: ./hub.sh [--demo] [--port 49390] [--no-browser] [--foreground] [--stop]

set -euo pipefail

PORT=49390
DEMO=0
NO_BROWSER=0
FOREGROUND=0
STOP=0

while [ $# -gt 0 ]; do
  case "$1" in
    --port) PORT="${2:?missing port}"; shift 2 ;;
    --demo) DEMO=1; shift ;;
    --no-browser) NO_BROWSER=1; shift ;;
    --foreground) FOREGROUND=1; shift ;;
    --stop) STOP=1; shift ;;
    -h|--help)
      echo "Usage: ./hub.sh [--port <port>] [--demo] [--no-browser] [--foreground] [--stop]"
      exit 0
      ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HUB_SERVER="$SCRIPT_DIR/hub/server.mjs"
PID_FILE="${TMPDIR:-/tmp}/ai-use-enhancer-hub-${PORT}.pid"
URL="http://127.0.0.1:${PORT}"

if [ "$STOP" -eq 1 ]; then
  if [ -f "$PID_FILE" ]; then
    PID="$(cat "$PID_FILE")"
    if kill -0 "$PID" 2>/dev/null; then
      kill "$PID"
      echo "Control Hub stopped (PID $PID, port $PORT)."
    else
      echo "No Control Hub running on port $PORT (stale PID file cleaned)."
    fi
    rm -f "$PID_FILE"
  else
    echo "No Control Hub PID file found for port $PORT."
  fi
  exit 0
fi

open_browser() {
  [ "$NO_BROWSER" -eq 1 ] && return 0
  if command -v open >/dev/null 2>&1; then
    open "$URL" >/dev/null 2>&1 || true
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$URL" >/dev/null 2>&1 || true
  fi
}

is_ready() {
  node -e "fetch('$URL/').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))" 2>/dev/null
}

ARGS=("$HUB_SERVER" "--port" "$PORT")
[ "$DEMO" -eq 1 ] && ARGS+=("--demo")

if is_ready; then
  echo "Control Hub is already running at $URL"
  open_browser
  exit 0
fi

if [ "$FOREGROUND" -eq 1 ]; then
  echo "Starting Control Hub in foreground ($URL)..."
  open_browser
  exec node "${ARGS[@]}"
fi

nohup node "${ARGS[@]}" >/dev/null 2>&1 &
PID=$!
echo "$PID" > "$PID_FILE"

for _ in $(seq 1 25); do
  sleep 0.2
  if is_ready; then
    echo "Control Hub running in background (PID $PID): $URL"
    open_browser
    exit 0
  fi
done

echo "Control Hub (PID $PID) did not respond at $URL within 5s." >&2
exit 1
