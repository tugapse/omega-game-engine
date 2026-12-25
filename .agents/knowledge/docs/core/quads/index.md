# Quad Index (`core/quads/index.ts`)

This file serves as a barrel export, aggregating the public interfaces from specific quad-related implementations like affine transformations, batch processing, and rendering.

## Look here to
- Access the primary entry points for affine quad operations.
- Use the batch processing logic for quads.
- Utilize the quad rendering functionality.

## Not here
- Detailed implementation logic for `affine`, `quad-batch`, or `quad-renderer`. These are in their respective files.

## How it works
Definitions only: no runtime flow. This file exports all contents from `./affine`, `./quad-batch`, and `./quad-renderer`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
