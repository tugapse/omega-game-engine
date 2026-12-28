# Input Actions Types (`src/input/input-actions-types.ts`)

This file defines the complete set of TypeScript interfaces and types used to structure, bind, and configure logical input actions from various physical devices.

## Look here to
- define a new physical input device type for binding actions
- modify the structure of a `ControllerButtonBinding` or `KeyboardAxisBinding`
- understand the structure of a complete `InputMapConfig` for persistence
- find the canonical names for controller buttons and axes
- determine the structure required for a `ButtonActionDefinition`

## Not here
- the actual runtime logic for reading input from hardware (e.g., Gamepad API polling)
- the implementation details of `SwitchCalibrationConfig` ([./switch-calibration.md](input/switch-calibration.md))
- the specific enumeration values for `DefaultJoyConMode` ([./switch-types.md](input/switch-types.md))

## How it works
### Defining a Button Action
1. An action is defined using `ButtonActionDefinition`, which requires a `name` and `type: 'button'`.
2. The action is associated with one or more physical inputs via the `bindings` array, which must contain elements of type `ButtonBinding` (Keyboard, Mouse, or Controller).

### Defining a 1D Axis Action
1. An action is defined using `AxisActionDefinition`, requiring a `name` and `type: 'axis'`.
2. The action is associated with one or more physical inputs via the `bindings` array, which must contain elements of type `AxisBinding` (Keyboard, Controller, Mouse).

### Defining a 2D Vector Action
1. An action is defined using `Vector2ActionDefinition`, requiring a `name` and `type: 'vector2'`.
2. The action is associated with one or more physical inputs via the `bindings` array, which must contain elements of type `Vector2Binding` (Keyboard, Controller, Mouse).

### Constructing the Full Input Map
1. The system uses `InputActionMapConfig` to group related actions under a named map (e.g., 'gameplay').
2. The top-level `InputMapConfig` aggregates these maps into the `maps` record, alongside global settings like `keyboardSlot` and optional `calibration`.

## Changing it
### Adding a new physical input type (e.g., a new sensor)
1. Define a new interface matching the structure of existing binding types (e.g., `KeyboardButtonBinding`).
2. Update the corresponding union type (`ButtonBinding`, `AxisBinding`, or `Vector2Binding`) to include the new interface.
3. Update the relevant action definition type (`ButtonActionDefinition`, etc.) if necessary to accommodate the new binding type.

### Modifying default slot behavior
1. Change the default value or logic for `keyboardSlot` within `InputMapConfig`.
2. Ensure any consuming logic respects the updated default behavior for un-slotted bindings.

## Contracts & pitfalls
- `CanonicalButtonName` and `CanonicalAxisName` define the exhaustive set of supported controller inputs; adding new hardware inputs requires updating these types.
- `ButtonBinding`, `AxisBinding`, and `Vector2Binding` are unions; any logic consuming these must handle all possible device types (`keyboard`, `mouse`, `controller`).
- `InputMapConfig` version is hardcoded to `1`; changes to the structure of `maps` or global settings require incrementing this version.
- Slot overrides (`slot?: number`) are optional; if omitted, the system defaults to `Input.keyboardSlot` (or equivalent context default).

## Configuration
No configuration.
