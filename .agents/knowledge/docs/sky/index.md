# Sky Component (`sky/index.ts`)

This file acts as a barrel export, aggregating all sub-modules related to sky rendering features into a single public interface.

## Look here to
- access all sky-related components like `cloud-colors` or `sun-path`
- find the entry point for any sky rendering feature
- see what modules are bundled under the `sky` namespace

## Not here
- implementation details of specific sky features (e.g., `cloud-noise` logic)
- configuration settings for individual sky components (check specific module docs)

## How it works
Definitions only: no runtime flow. This file exports all contents from `./air`, `./atmosphere`, `./atmosphere-texture`, `./cloud-colors`, `./cloud-dome`, `./cloud-map`, `./cloud-noise`, `./fog-sky`, `./cloud-shadow-map`, `./hdr-image`, `./panorama`, `./sky-motion`, `./sky-noise`, `./sky-settings`, `./sun-path`, and `./sun-rays-effect`.

## Changing it
### Adding a new sky feature module
1. Create the new module file (e.g., `sky/new-feature.ts`).
2. Add `export * from './new-feature'` to `sky/index.ts`.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
