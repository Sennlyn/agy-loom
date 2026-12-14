#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
PID_FILE="${TMPDIR:-/tmp}/agy-loom-injector.pid"
LOG_FILE="${TMPDIR:-/tmp}/agy-loom.log"

case "${1:-start}" in
  start)
    if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
      echo "AgyLoom injector already running (PID $(cat "$PID_FILE"))"
      exit 0
    fi
    nohup node "$DIR/injector.mjs" >"$LOG_FILE" 2>&1 &
    echo "Started AgyLoom injector (PID $!), log: $LOG_FILE"
    ;;
  stop)
    if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
      kill "$(cat "$PID_FILE")"
      rm -f "$PID_FILE"
      echo "Stopped AgyLoom injector"
    else
      echo "Not running"
    fi
    ;;
  restart)
    "$0" stop || true
    sleep 0.4
    "$0" start
    ;;
  clean)
    "$0" stop || true
    node "$DIR/injector.mjs" --cleanup
    ;;
  status)
    if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
      echo "Running (PID $(cat "$PID_FILE")), log: $LOG_FILE"
    else
      echo "Stopped"
    fi
    ;;
  *)
    echo "Usage: $0 {start|stop|restart|clean|status}"
    exit 1
    ;;
esac
