#!/bin/bash
#
# JSCAD Web UI Startup Script
# Runs inside the Docker container: serves the web app with live reload,
# and for TypeScript projects also runs esbuild in watch mode.
#
# Expected environment:
#   - /app contains the built JSCAD web application
#   - /io contains the mounted user project:
#       TypeScript project: src/index.ts (bundled to /io/index.js by esbuild)
#       JavaScript project: index.js
#

set -e

echo "=================================================="
echo "  JSCAD Web UI - Containerized Development Server"
echo "=================================================="
echo ""

# Sanity checks
for required in /app/server/server.js /app/demo.html /app/dist/jscad-web.min.js; do
    if [ ! -f "$required" ]; then
        echo "ERROR: $required not found — the image was not built correctly" >&2
        exit 1
    fi
done

cd /app/server

if [ -f /io/src/index.ts ]; then
    echo "TypeScript project detected: bundling src/index.ts -> index.js (watch mode)"
    # @jscad/modeling stays external: the browser-side require() provides it
    # from the bundled web app. The bundle lands at /io top level, which is
    # exactly what the server's non-recursive watcher sees for live reload.
    esbuild /io/src/index.ts --bundle --outfile=/io/index.js \
        --format=cjs --platform=browser --external:@jscad/modeling \
        --sourcemap=inline --watch=forever &
    ESBUILD_PID=$!

    node server.js --watch=/io &
    SERVER_PID=$!

    shutdown() { kill -TERM "$ESBUILD_PID" "$SERVER_PID" 2>/dev/null; }
    trap shutdown TERM INT

    # If either child dies, take the container down instead of half-running
    wait -n || true
    shutdown
    wait || true
elif [ -f /io/index.js ]; then
    echo "JavaScript project detected: serving /io/index.js"
    exec node server.js --watch=/io
else
    echo "ERROR: /io contains neither index.js nor src/index.ts" >&2
    echo "  Mount a project:    ./scripts/jscad view <dir>" >&2
    echo "  Or scaffold one:    ./scripts/jscad new <dir>" >&2
    exit 1
fi
