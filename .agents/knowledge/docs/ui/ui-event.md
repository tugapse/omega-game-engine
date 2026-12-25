# UiEvent (`src/ui/ui-event.ts`)

This class provides a publish-subscribe mechanism for broadcasting UI events to registered listeners.

## Look here to
- How to register a callback for a specific UI event?
- How to trigger an event and notify all subscribed functions?
- How to unsubscribe a listener from a `UiEvent` instance?
- What happens if one of the registered listeners throws an error during `emit`?

## Not here
- Specific UI element definitions or event types: These are handled by the consumers of this class.
- The application logic that instantiates and uses `UiEvent`: This file only provides the mechanism.

## How it works
### Subscribing to an event
1. A consumer calls `UiEvent.subscribe(listener)` to add a callback to the internal `listeners` set.
2. `subscribe` returns an unsubscribe function, which, when called, removes the listener from the set.

### Emitting an event
1. A consumer calls `UiEvent.emit(value)` to trigger the event.
2. The method iterates over a copy of the `listeners` set.
3. For each listener, it executes the callback with the provided `value`.
4. If any listener throws an error, `console.error` logs the failure, but the iteration continues to notify other listeners.

## Changing it
### Modifying error handling during emission
1. Change the `catch` block inside `UiEvent.emit` to handle errors differently (e.g., rethrow, log to a different service).
2. No other files must change as this is an internal mechanism.

## Contracts & pitfalls
- Listeners are executed sequentially, but failures in one listener do not halt the execution of subsequent listeners.
- The `subscribe` method returns a function that must be used to explicitly remove the listener; otherwise, the listener remains active.
- The internal `listeners` set is modified by `subscribe` and `clear`.

## Configuration
No configuration.
