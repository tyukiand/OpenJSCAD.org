# JSCAD local viewer — Docker architecture

Everything runs in a single container (image `jscad-ui:latest`, built from
`packages/web/Dockerfile` with build context `packages/`). The host needs only
Docker; all npm dependencies and the TypeScript toolchain live in the image.

Entry point: `./scripts/jscad` at the repo root (`install` / `new` / `view` /
`stl`).

## What runs inside the container

`docker/start.sh` (the image entrypoint) inspects the mounted project at `/io`:

- **TypeScript project** (`/io/src/index.ts` exists): starts two processes —
  - `esbuild src/index.ts --bundle --outfile=/io/index.js --format=cjs
    --external:@jscad/modeling --watch=forever` — recursive watch over the
    sources, rebundles on every save. `@jscad/modeling` stays external because
    the browser-side `require()` provides it from the bundled web app.
  - `node server/server.js --watch=/io` — see below.

  If either process dies, the container exits (no silently stale bundle).
- **JavaScript project** (`/io/index.js` exists): only the server runs.
- Neither: the container exits with an error.

## The server (`server/server.js`)

A small Express + `ws` server, everything on **port 8081** (hardcoded — also
baked into the built web app via `data/localFsOptions.json` and
`src/ui/flow/design.js`, so the host port cannot be remapped):

- serves the built web app (`dist/jscad-web.min.js`, `demo.html`; `/` redirects
  to `/demo.html`)
- serves the mounted project under `/io/*` with no-cache headers
- `GET /api/io/files` — recursive file listing of the project
- LiveReload-protocol WebSocket at `ws://localhost:8081/livereload`
- watches the **top level** of `/io` with two deduped mechanisms — `fs.watch`
  (inotify, instant, but blind to host-side edits coming through macOS Docker
  volume mounts) plus a ~1s mtime poll that catches exactly those — and pushes
  `{command: 'reload'}` to all clients on any change

## The reload chain

edit `src/index.ts` → esbuild (recursive watch) writes `/io/index.js` →
server's top-level watcher fires → reload over `/livereload` → browser
refetches `http://localhost:8081/io/index.js` and re-renders.

Note: for plain-JS projects only **top-level** file edits trigger a reload
(both watch mechanisms cover just the top level of `/io`). TypeScript projects
don't suffer from this, since esbuild's own watcher is recursive and its output
lands at the top level.

## Headless STL export (`jscad stl <dir>`)

`docker/export-stl.sh` runs as a one-shot container (same image, alternate
entrypoint, no port). It bundles the design (`src/index.ts` or `index.js`)
with esbuild — aliasing `@jscad/modeling` to the copy under `/jscad-cli`,
because the project's own `node_modules` symlink dangles inside the container —
and feeds the bundle to the in-repo JSCAD CLI (`packages/cli`, copied to
`/jscad-cli` at image build time). Output: `<dir>/out/<name>.stl`, with
parameters at their `initial` values.
