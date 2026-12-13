# EventEmitter (`src/core/event-emitter.ts`)

This file provides a basic implementation of an event emitter class used to allow components within the system to subscribe to and broadcast custom events.

## Look here to
- How do I register a listener for a specific event name?
- Where should I call `emit` to signal that a certain action has occurred?
- How can I ensure a new event type is recognized by the system?

## Not here
- Logic for handling specific event payloads or data validation.
- Definitions for the events themselves; this class only manages the subscription mechanism.

## How it works
### Subscribing to an event
1. Call `on(event, callback)`: The system checks if the `event` key exists in `this.listeners`. If not, it initializes an empty array for that event.
2. The provided `callback` function is then pushed into the array associated with the `event`.

### Emitting an event
1. Call `emit(event, data)`: The system checks if the `event` key exists in `this.listeners`.
2. If listeners exist, `forEach` iterates over all registered `callback` functions for that `event`.
3. Each `callback` is executed, receiving the optional `data` argument.

## Changing it
### Adding a new event type
1. Define the new event string name.
2. Call `emitterInstance.on('new_event_name', handlerFunction)` in the component that needs to listen.
3. Call `emitterInstance.emit('new_event_name', payload)` in the component that triggers the event.

## Contracts & pitfalls
- The `listeners` map is internal and should not be accessed directly.
- Callbacks passed to `on` must be prepared to receive an optional `data` argument.
- If `emit` is called for an event with no subscribers, no error is thrown, and no action occurs.

## Configuration
No configuration.
