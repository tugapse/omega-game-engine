# Props Index (`src/props/index.ts`)

This file acts as a barrel export, aggregating access to various property-related modules within the `props` directory.

## Look here to
- access the `prop-bin-reader` functionality
- use the `prop-set` module
- interact with impostor planes definitions
- use the `impostor-baker` functionality

## Not here
- detailed implementation of `prop-bin-reader` logic (see [props/prop-bin-reader.md](/src/props/prop-bin-reader.md))
- specifics of `prop-set` operations (see [props/prop-set.md](/src/props/prop-set.md))
- detailed impostor plane definitions (see [props/impostor/impostor-planes.md](/src/props/impostor/impostor-planes.md))
- impostor baking process details (see [props/impostor/impostor-baker.md](/src/props/impostor/impostor-baker.md))

## How it works
Definitions only: no runtime flow. This file exports all public symbols from the modules `./prop-bin-reader`, `./prop-set`, `./impostor/impostor-planes`, and `./impostor/impostor-baker`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
