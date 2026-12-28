# core/loading/index.ts

This file serves as an aggregation point, re-exporting modules related to loading mechanisms such as frame-to-frame transitions, background loading tasks, and program queue management.

## Look here to
- Access the `between-frames` loading logic.
- Use the `loading-work` functionality for background loading tasks.
- Interact with the `program-queue` for ordered execution of loading operations.

## Not here
- Detailed implementation of frame-to-frame transitions (see [core/loading/between-frames.md](/core/loading/between-frames.md)).
- Specific logic for executing background loading tasks (see [core/loading/loading-work.md](/core/loading/loading-work.md)).
- The internal state or execution logic of the program queue (see [core/loading/program-queue.md](/core/loading/program-queue.md)).

## How it works
Definitions only: no runtime flow. This file aggregates exports from `./between-frames`, `./loading-work`, and `./program-queue`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
