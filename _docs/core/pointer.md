## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Pointer** | [src/core/pointer.ts](/src/core/pointer.ts) |

This component defines the data structures and logic necessary to track and process input from various pointing devices, such as mice, pens, and touchscreens. Its primary responsibility is to maintain the state of every active pointer held on the canvas, including its current position, starting point, and a short history of recent movements.

The `Pointer` class acts as a centralized, static service layer for input handling. It manages listeners for pointer down, move, and up events, allowing other parts of the application to subscribe to input changes. It integrates with the engine's `InputManager` to provide gesture-ready data by calculating velocity based on historical samples.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `PointerSample` | Interface | Defines a single recorded position of a pointer, including its X, Y coordinates, and the time of the sample in milliseconds. |
| `PointerState` | Interface | Represents the complete state of a single active pointer, including its ID, type, current coordinates, start coordinates, start time, and an array of recent `PointerSample` history. |
| `PointerListener` | Type | A function signature defining a callback that accepts a `PointerState` object when an event occurs. |
| `Pointer.historyMs` | Static Property | Constant defining the duration (in ms) for which pointer history samples are retained. |
| `Pointer.active` | Static Property | A read-only Map storing all currently active pointers, keyed by their unique ID. |
| `Pointer.primary` | Static Getter | Returns the `PointerState` of the first active pointer, if any. |
| `Pointer.onDown(listener)` | Static Method | Registers a listener for when a pointer begins interaction. Returns an unsubscribe function. |
| `Pointer.onMove(listener)` | Static Method | Registers a listener for when an active pointer moves. Returns an unsubscribe function. |
| `Pointer.onUp(listener)` | Static Method | Registers a listener for when a pointer is lifted or cancelled. Returns an unsubscribe function. |
| `Pointer.velocity(pointer, windowMs)` | Static Method | Calculates the velocity (in CSS pixels per second) of a given pointer over a specified time window. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class maintains state via `active` map and sets of listeners. Input events (`_down`, `_move`, `_up`) update the state, pushing new samples into the `history` array while pruning old samples based on `historyMs`. The `velocity` function calculates the rate of change between the oldest and newest samples within the specified window.
- **Side Effects:** Mutates the static state (`active`, `downListeners`, `moveListeners`, `upListeners`). It triggers callbacks (`PointerListener`) when state changes occur, effectively notifying subscribers.
- **Error Handling:** The `velocity` method explicitly checks if fewer than two samples exist or if the time difference (`dt`) is zero or negative, returning `{ x: 0, y: 0 }` in these cases to prevent division by zero or invalid calculations.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** None