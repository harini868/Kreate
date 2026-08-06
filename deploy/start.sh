#!/bin/sh
set -e

echo "[start] launching daemon on internal port..."
node apps/daemon/dist/cli.js --no-open &
DAEMON_PID=$!

echo "[start] launching auth proxy on public port..."
node apps/daemon/dist/auth-proxy.js &
PROXY_PID=$!

wait -n $DAEMON_PID $PROXY_PID
exit $?
