# Text Module Index (`src/text/index.ts`)

This file serves as the public entry point for the entire text processing module, re-exporting all related components.

## Look here to
- access the primary text layout logic
- find definitions for text styles and behaviors
- import the glyph atlas or glyph source components
- get access to text block structures

## Not here
- specific implementation details of text layout algorithms (see individual modules)
- configuration settings for text rendering (these are likely in other modules)

## How it works
Definitions only: no runtime flow. This file aggregates exports from `./distance-field`, `./font`, `./glyph-atlas`, `./glyph-source`, `./text-behaviour`, `./text-block`, `./text-layout`, and `./text-style`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
