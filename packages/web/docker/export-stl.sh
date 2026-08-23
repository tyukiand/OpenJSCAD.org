#!/bin/bash
#
# One-shot STL export. Runs inside the Docker container:
# bundles the mounted design with esbuild, then renders it to
# /io/out/<name>.stl with the JSCAD CLI.
#
# Invoked from the host by 'scripts/jscad stl <dir>':
#   docker run --rm -v <dir>:/io --entrypoint /docker/export-stl.sh jscad-ui:latest <name>
#
# Expected environment:
#   - /jscad-cli contains the JSCAD CLI with installed dependencies
#   - /io contains the mounted user project (src/index.ts or index.js)

set -e

OUT_NAME="${1:-model}"

if [ -f /io/src/index.ts ]; then
    ENTRY=/io/src/index.ts
elif [ -f /io/index.js ]; then
    ENTRY=/io/index.js
else
    echo "ERROR: /io contains neither index.js nor src/index.ts" >&2
    exit 1
fi

# Bundle with the CLI's own @jscad/modeling so the design and the renderer
# agree on geometry structures. The project's node_modules/@jscad/modeling
# is a symlink into the host repo and dangles inside the container, so it
# cannot be used here.
esbuild "$ENTRY" --bundle --outfile=/tmp/design.js \
    --format=cjs --platform=node \
    --alias:@jscad/modeling=/jscad-cli/node_modules/@jscad/modeling

mkdir -p /io/out
node /jscad-cli/cli.js /tmp/design.js -o "/io/out/${OUT_NAME}.stl"
