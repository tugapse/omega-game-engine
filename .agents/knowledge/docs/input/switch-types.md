# Switch Types (`src/input/switch-types.ts`)

This file defines the core data structures, constants, and utility functions for representing and managing the state of Nintendo Switch controllers, including raw HID reports and canonical game logic states.

## Look here to
- determine the specific Product ID for a Joy-Con L, Joy-Con R, or Pro Controller.
- find the structure for the canonical state consumed by game logic (`CanonicalControllerState`).
- check the raw input structure (`SwitchRawDeviceState`) received directly from a HID report.
- see how to initialize or reset controller state objects without memory allocation.
- understand the mapping between physical device IDs and logical device kinds.

## Not here
- The high-level routing logic for processing controller inputs ([index.md](/index.md)).
- The implementation details of WebHID or Gamepad API interaction (represented by mock interfaces like `HidLike`).

## How it works
### Device Kind Identification
1. Call `getSwitchDeviceKind(vendorId, productId)`: Checks if `vendorId` matches `NINTENDO_VENDOR_ID`. If so, it checks `productId` against `SWITCH_PRODUCT_IDS` to return the corresponding `SwitchDeviceKind` or `null`.

### State Initialization/Reset
1. To create a neutral state: Call `createEmptyControllerState(slotIndex)` to get a `CanonicalControllerState` or `createEmptyRawDeviceState()` to get a `SwitchRawDeviceState`.
2. To clear a state: Call `resetControllerState(state)` or `resetRawDeviceState(state)` to reset the provided object in-place.
3. To create a neutral motion state: Call `createEmptyMotionState()`.

## Changing it
### Adding a new supported controller type
1. Define a new entry in `SWITCH_PRODUCT_IDS` with its corresponding Product ID.
2. Update the logic within `getSwitchDeviceKind` to recognize the new Product ID and return the appropriate `SwitchDeviceKind`.

### Adjusting default state initialization
1. Modify the default values within `createEmptyControllerState` or `createEmptyRawDeviceState` to reflect new required neutral states.

## Contracts & pitfalls
- `CanonicalControllerState` assumes stick coordinates follow X-right (+1 right) and Y-down (+1 down).
- `SwitchRawDeviceState` uses native Switch HID orientation (X-right, Y-up). Conversion logic must handle this difference.
- `resetMotionState` and `resetControllerState` modify objects in-place; external references must be aware of this mutation.
- `getSwitchDeviceKind` strictly requires `vendorId` to match `NINTENDO_VENDOR_ID` to proceed.

## Configuration
No configuration.
