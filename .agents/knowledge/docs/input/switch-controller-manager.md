# SwitchControllerManager (`src/input/switch-controller-manager.ts`)

This file manages the state, connection lifecycle, and input mapping for multiple Nintendo Switch controllers, supporting WebHID, Gamepad API fallback, and runtime grip mode switching.

## Look here to
- How do I change the default number of player slots?
- Where is the logic for automatically assigning newly connected WebHID devices?
- How can I force a specific transport preference (e.g., 'gamepad') for a slot?
- What steps are required to switch a slot from 'dual' mode to 'single' mode?
- How is the calibration profile refreshed when the main calibration settings are updated?
- Where is the code that handles device connection/disconnection events?

## Not here
- The core signal implementation: ([core/signal.md](/core/signal.md)).
- The primary entry point for the application: ([index.md](/index.md)).
- The main engine loop or state management: ([engine.md](/engine.md)).

## How it works
### Initialization Flow
1. The `SwitchControllerManager` constructor is called with `SwitchControllerManagerOptions`.
2. `maxSlots`, `autoAssign`, and `defaultJoyConMode` are set from options, defaulting to 4, true, and 'horizontal' respectively.
3. `calibration` is initialized either from provided options or by calling `createDefaultCalibrationConfig()`.
4. `SwitchWebHidTransport` is instantiated, potentially using provided `hid` or `isSecureContext` overrides.
5. An array of `InternalSlot` objects is created up to `maxSlots`, initializing state and resolving initial `cachedProfile` for each slot.
6. Event listeners for `onDeviceConnected` and `onDeviceDisconnected` from `transport` are registered and stored in `unsubscribers`.

### Device Connection Flow (`handleDeviceConnected`)
1. If the connected device is already assigned, player LEDs are updated, and `onSlotChanged` is emitted.
2. If `autoAssign` is false, the process stops.
3. If the device is a 'pro' controller, the manager finds the first free slot and calls `assignPro`.
4. If `defaultJoyConMode` is 'dual', the manager attempts to find a complementary standalone slot and calls `assignDual`.
5. Otherwise, the manager finds the first free slot and calls `assignSingle` using the `defaultJoyConMode` to determine orientation.

### Input Update Flow (`update`)
1. The manager iterates through all slots.
2. If `transportPreference` is not 'gamepad' and `updateSlotFromWebHid` returns true, the slot state is updated from WebHID.
3. If `transportPreference` is not 'webhid' and the slot is not updated by WebHID:
    a. The manager ensures `gamepads` array is fetched once.
    b. It checks if the slot's associated gamepad is connected.
    c. If connected, `mapGamepadToCanonical` updates the slot state using the `cachedProfile`.
4. If neither WebHID nor Gamepad API updates the state, the slot state is reset via `resetControllerState`.

### Rumble Execution Flow (`rumbleSlot`)
1. The slot's rumble timer is cleared.
2. If `transportPreference` is not 'gamepad' and the slot has an assignment:
    a. If 'dual' mode, rumble is sent to both left and right device IDs based on `target`.
    b. If 'pro' mode, rumble is sent to the single device ID, applying different parameters for left/right targets.
    c. If single mode, rumble is sent to the device ID for both left and right effects.
3. If no WebHID rumble was sent and `transportPreference` is not 'webhid':
    a. The manager retrieves the relevant gamepad via `getGamepads()`.
    b. It attempts to call `actuator.playEffect('dual-rumble')` on the gamepad.
4. If vibration was successfully sent (`sent` is true) and `params.durationMs` is positive, a `setTimeout` is set to call `stopRumble`.

## Changing it
### Changing Default Slot Count
1. Modify the `maxSlots` parameter passed to the `SwitchControllerManager` constructor.
2. If changing the default, update the fallback value in the constructor: `this.maxSlots = Math.max(1, options.maxSlots ?? 4);`.

### Modifying Auto-Assignment Logic
1. Locate `handleDeviceConnected`.
2. Adjust the conditions within `handleDeviceConnected` to change when `autoAssign` triggers assignment (e.g., modifying the logic for finding free slots or checking `defaultJoyConMode`).

### Altering Grip Switching Behavior
1. Modify the `setSlotGripMode` method.
2. To change how a dual split works, adjust the logic inside the `targetMode === 'single' || targetMode === 'vertical'` block, specifically where `assignSingle` is called for the detached device.

## Contracts & pitfalls
- Slot indices must remain within the bounds $[0, \text{maxSlots}-1]$; calling `getSlotOrThrow` with invalid indices will throw a `RangeError`.
- When calling `setSlotGripMode` to switch from 'dual' to 'single', the logic relies on `findFirstFreeSlotIndex` to locate a target slot for the detached Joy-Con R, or it fails to assign the detached device.
- The `update()` method assumes that if `transportPreference` is 'gamepad', the slot's `gamepadIndex` (or `slotIndex`) corresponds to a valid, connected gamepad in the array returned by `getGamepads()`.
- When calling `assignDual`, the manager expects the provided `leftDeviceId` and `rightDeviceId` to correspond to devices of kind 'joycon-l' and 'joycon-r' respectively, or the assignment will fail.

## Configuration
No configuration.
