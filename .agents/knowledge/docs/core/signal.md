# Signal (`core/signal.ts`)

This file defines the generic `Signal` class, which acts as an event mechanism allowing components to broadcast typed events that other parts of the system can subscribe to and react to.

## Look here to
- How to subscribe to a signal event and get an unsubscribe function
- How to ensure a listener only fires once upon signal emission
- Where to find the method to broadcast a value across all registered listeners
- How to check the current number of active listeners on a signal

## Not here
- Logic for how signals are used across different system components (e.g., in a specific service or agent)
- Definitions of the types (`T`) that the signal carries, beyond the generic placeholder

## How it works
### Emitting a signal
1. A component calls `signal.emit(value)` to broadcast the event.
2. The `emit` method iterates over a copy of the internal `_listeners` set.
3. Each listener function in the copy is executed with the provided `value`.

### Subscribing to a signal
1. A consumer calls `signal.on(listener)` to register a callback.
2. The `on` method adds the `listener` to the `_listeners` set.
3. It returns a cleanup function which, when called, removes the listener from the set.

### Listening once
1. A consumer calls `signal.once(listener)`.
2. This internally registers a listener using `on`.
3. The registered listener executes the provided `listener` and then calls its own cleanup function, effectively removing itself from the set.

## Changing it
### Modifying listener cleanup behavior
1. Change the return value of `on()` to return a different type or behavior if the cleanup mechanism needs to change.
2. Update any calling code that relies on the returned unsubscribe function.

### Changing signal emission behavior
1. Modify the iteration in `emit(value: T)` to handle listeners differently (e.g., stopping propagation after the first listener).
2. Ensure any downstream consumers are aware of the potential change in emission order or execution context.

## Contracts & pitfalls
- The `on` method returns a function that must be called to stop listening; failure to call this function results in the listener remaining active indefinitely.
- `emit` iterates over a copy of `_listeners`, meaning listeners added or removed during the execution of `emit` will not affect the current emission cycle.
- `once` guarantees that the listener is removed immediately after it fires, even if other listeners are still present.

## Configuration
No configuration.
