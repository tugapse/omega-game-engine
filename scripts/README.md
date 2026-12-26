# Scripts

The tools that try, measure and document the engine. Run them from the root of the repository, after `npm install`. They need Node 22 or later, and are not part of the npm package.

**Day to day, `npm run playground` and `npm test` are enough**; the others are for the situations below. The tests are vitest's and have no script here.

## Which one do I need?

| I want to… | Run |
|---|---|
| Try a change to the engine | `npm run playground` |
| See a change to a shader (`src/shaders/glsl/`) | `npm run embed-shaders` |
| Know whether a change made the terrain slower | `npm run bench:terrain` |
| Know whether a change made the sky slower, or made it jump | `npm run bench:sky` |
| Check the guide and the README after changing the public API | `npm run check-guide` |
| Check that the guide's examples run | `npm run run-guide` |
| Build the guide's site | `npm run build-guide` |
| Update the documentation for a release | `npm run build-docs` |
| Allow WebHID access to Nintendo Switch controllers on Linux | `./scripts/setup-switch-webhid-linux.sh` |

## What runs by itself

| Command | Runs |
|---|---|
| `npm run build` | `embed-shaders.mjs`, then the compiler and the typings |
| `npm run build-docs` | `check-guide.mjs`, TypeDoc, `docs-postbuild.mjs`, then `build-guide.mjs` |

`npm test` and `npm run playground` do **not** embed the shaders: after changing one, run `npm run embed-shaders` first.

## Trying

### `playground.mjs`

Serves the demo scenes of `playground/` straight from `src/`, at <http://localhost:8800>, and reloads the page at every save.

**When:** while changing the engine, to see the result without another project.

```bash
npm run playground
PORT=9000 npm run playground    # another port
```

### `embed-shaders.mjs`

Copies the shaders of `src/shaders/glsl/` into `src/shaders/embedded-shaders.ts`, so that a game does not have to fetch them.

**When:** after changing, adding or removing a `.vert`, `.frag` or `.glsl` file. Commit both together, and never edit the generated file: the next run overwrites it.

```bash
npm run embed-shaders
```

### `setup-switch-webhid-linux.sh`

Installs `/etc/udev/rules.d/50-nintendo-switch-webhid.rules` on Linux so browsers can open `/dev/hidraw*` for Nintendo Switch Joy-Con (L/R) and Pro Controllers via WebHID (not needed on Windows or macOS).

**When:** once per Linux machine where you test or use Nintendo Switch controllers in a browser without `steam-devices`.

```bash
./scripts/setup-switch-webhid-linux.sh
```

## Measuring

Both benchmarks open a headless Chrome of their own and need a GPU for times that mean something. To compare two versions, measure them on the same machine, one after the other, with nothing else using the GPU.

`CHROME` names another browser; the default is `google-chrome-stable`.

### `bench-terrain.mjs`

Measures the scenes of `bench/terrain/`: CPU and GPU time, GL calls, and what is drawn, by kind.

**When:** before and after a change to the terrain, its vegetation, its shadows or the way things are drawn.

```bash
npm run bench:terrain                        # every scene
npm run bench:terrain -- walk props          # some of them
npm run bench:terrain -- --frames 60         # more frames (30 by default), for steadier times
npm run bench:terrain -- --shots <folder>    # keeps a picture of each scene
```

### `bench-sky.mjs`

Measures the sky of `bench/sky/`, and looks for sudden changes along a day. The times are of whole frames: take the one of "no sky" from the others.

**When:** before and after a change to the sky, its clouds or the sun's rays.

```bash
npm run bench:sky
npm run bench:sky -- --atmosphere --volume     # choose the sky
npm run bench:sky -- --atmosphere --shots sky.png --night   # also keep a picture
```

| Option | What it does |
|---|---|
| `--atmosphere` | A sky with an atmosphere |
| `--volume` | With `--atmosphere`: clouds that have a volume |
| `--rays` | With `--atmosphere`: the sun's rays |
| `--tiling <n>` | With `--atmosphere`: the size of the clouds, smaller with a larger number (`0.05` by default) |
| `--panorama`, `--png` | A sky from a picture, `.hdr` or `.png`, made by the benchmark |
| `--shots <file>` | Keeps a picture of the sky at several hours |
| `--clouds`, `--night` | With `--atmosphere` and `--shots`: a picture of its clouds, or of its night |

`ENGINE=<folder>` measures another copy of the engine, to compare the two.

## The guide

The pages are Markdown, in `guide/`, listed in `guide/pages.txt`.

After changing a page, or the API it describes:

1. `npm run check-guide` looks for mistakes.
2. `npm run run-guide -- <page>` runs its examples.
3. `npm run build-guide` builds the site into `docs/guide/`. Commit it with the page.

The site is served from `master`: it changes for its readers once `docs/guide/` gets there, which needs no new version of the engine.

### `check-guide.mjs`

Compiles the examples of the guide and of the README against `src/`, and checks that every `Name` or `Name.member` in their text exists in the engine. Writes nothing.

**When:** after renaming or removing something public, too, even if no page changed.

### `run-guide.mjs`

Runs the examples of each page in a real Chrome, and keeps a picture of each page in `node_modules/.cache/guide-pictures/`. Slower than `check-guide`, but finds what only fails when it runs.

```bash
npm run run-guide                       # every page
npm run run-guide -- physics terrain    # some, by the name of their file
```

An example that starts with ` ```ts no-run ` is only compiled.

| Variable | What it is | Default |
|---|---|---|
| `CHROME_BIN` | The Chrome to use | `google-chrome` |
| `GUIDE_MODEL` | An animated `.fbx`, for the pages that load one | none |

### `build-guide.mjs`

Builds the site. The names of the engine become links to the API reference that is in `docs/`; a link to a page or section that does not exist stops it.

## Documenting

### `docs-postbuild.mjs`

A step of `npm run build-docs`; it is not meant to run alone. Adds the links to the guide and to the Knowledge Viewer to the first page of `docs/`, links the names in it to their pages, and removes old files of the viewer.

**When:** `npm run build-docs` at each release, with the result committed. `npm run serve-docs` shows it on this machine.

## Parts of other scripts

These are not run by themselves.

| File | Used by |
|---|---|
| `bench-browser.mjs` | The two benchmarks: starts Chrome and talks to it |
| `docs-links.mjs` | `docs-postbuild.mjs` and `build-guide.mjs`: finds the API page of a name |
| `guide/` | The three guide scripts: reads the pages, and makes their HTML |
