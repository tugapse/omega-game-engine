# SwitchWebHidTransport (`src/input/switch-webhid-transport.ts`)

This file manages the connection lifecycle, input report decoding, and control signaling for Nintendo Switch controllers using the WebHID API.

## Look here to
- How do I initiate a user-prompted connection to Nintendo Switch controllers?
- Where is the logic for automatically reconnecting previously paired Switch controllers?
- How should I modify the controller to use a different input report mode (e.g., changing from Standard Full Mode 0x30)?
- What is the flow for processing an incoming `inputreport` packet into a raw state buffer?
- How can I send a specific rumble-only report to a connected device?
- Where is the logic that determines if WebHID is available in the current browser environment?

## Not here
- The specific structure of the raw state buffers: defined in `src/input/switch-types.ts`.
- The protocol definitions for specific commands: found in `./switch-hid-protocol.ts`.
- The implementation details of the underlying HID connection: handled by `HidLike` interface.

## How it works
### Requesting Devices
1. `requestDevices()` checks for `secureContext` and `hid` availability.
2. If valid, it calls `this.hid.requestDevice()` using `SWITCH_WEBHID_FILTERS`.
3. For each returned device, it calls `attachDevice()`.
4. `attachDevice()` opens the device, initializes the state, sets up the `onInputReport` listener, and sends configuration subcommands (`buildSetInputReportModeCommand`, `buildEnableImuCommand`, `buildEnableVibrationCommand`).
5. `onDeviceConnected.emit()` is called upon successful attachment.

### Connecting Authorized Devices
1. `connectAuthorizedDevices()` checks for disposal and context.
2. It calls `this.hid.getDevices()` to retrieve all previously authorized devices.
3. For each authorized device, it calls `attachDevice()` to re-establish the connection and listeners.

### Processing Input Reports
1. The `onInputReport` callback, registered in `attachDevice()`, is triggered by the `inputreport` event.
2. This callback calls `parseSwitchInputReport(event.reportId, event.data, rawState, kind, event.timeStamp ?? 0)` to decode the packet into the device's `rawState`.

### Sending Subcommands (e.g., Setting Lights, IMU)
1. Methods like `setPlayerLights()` retrieve the `ManagedHidDevice` entry.
2. They call `sendSubcommandSafe()`, which increments the packet counter, builds the payload using the provided builder function, and sends the report via `entry.device.sendReport(SWITCH_REPORT_IDS.subcommand, ...)`.

## Changing it
### Changing the supported controller types
1. Modify the `SWITCH_WEBHID_FILTERS` constant by adding or removing entries from `SWITCH_PRODUCT_IDS`.
2. Ensure the corresponding `SwitchDeviceKind` logic in `./switch-types.ts` is updated if new device types are added.

### Modifying the initial device configuration
1. Adjust the subcommands sent in `attachDevice()` to change default settings (e.g., changing `SWITCH_REPORT_IDS.standardFull` to another mode).
2. If a new configuration is needed, implement a new builder function in `./switch-hid-protocol.ts` and call it within `attachDevice()`.

### Implementing a custom HID implementation
1. Instantiate `SwitchWebHidTransport` by passing a custom `HidLike` object via `SwitchWebHidTransportOptions`.
2. If the custom implementation needs to handle connection events, ensure it correctly fires `connect` and `disconnect` events that `SwitchWebHidTransport` listens for.

## Contracts & pitfalls
- `requestDevices()` and `connectAuthorizedDevices()` must be called from a user gesture when `secureContext` is true, or they will throw an error.
- `attachDevice()` assumes that if a device is found, it should be configured to Standard Full Mode (0x30) and have IMU/Vibration enabled.
- `sendRumble()` relies on the device being both connected and `device.opened` being true.
- The packet counter (`entry.packetCounter`) wraps around modulo 16 (`& 0x0f`) for both rumble and subcommands.
- `detachDevice()` must be called to properly clean up listeners and reset the state when a device is no longer needed.

## Configuration
No configuration.
