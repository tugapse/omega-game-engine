# Switch HID Protocol Parser (`src/input/switch-hid-protocol.ts`)

This file provides utility functions for parsing raw Nintendo Switch HID input reports (Standard Full Mode 0x30 and Simple Mode 0x3f) and for constructing output reports used to control Switch device features like LEDs and IMU.

## Look here to
- How do I parse a Standard Full Mode (0x30) input report payload into `SwitchRawDeviceState`?
- Where is the logic to convert raw 12-bit stick data into normalized [-1, 1] values?
- How do I build the output report 0x01 to set player lights or enable the IMU?
- What are the specific byte offsets for buttons in the Standard Full Mode report?
- How is the IMU data aggregated and scaled from the raw input report?

## Not here
- The overall device state management or event dispatching is handled elsewhere (e.g., potentially in [index.md](/index.md)).
- The definition of `SwitchDeviceKind` or `SwitchRawDeviceState` is in `./switch-types`.

## How it works
### Parsing Standard Full Mode Report (0x30)
1. `parseSwitchInputReport` checks the `reportId` against `SWITCH_REPORT_IDS.standardFull`.
2. If matched, `parseInputReport30` is called, which first checks `data.byteLength` against 11.
3. It extracts button states from bytes 2, 3, and 4, mapping them to fields in `out`.
4. It calculates stick values by reading 3 bytes for Left Stick (bytes 5-7) and 3 bytes for Right Stick (bytes 8-10), calling `normalizeSwitchStickAxis` on the raw 12-bit values.
5. It checks for IMU data availability (bytes 12 onwards). If present, it iterates up to 3 samples, summing the 6-axis data, and calculates the final scaled values using `SWITCH_ACCEL_G_PER_LSB` and `SWITCH_GYRO_DPS_PER_LSB`.
6. The function returns `true` upon successful parsing.

### Parsing Simple HID Mode Report (0x3f)
1. `parseSwitchInputReport` checks the `reportId` against `SWITCH_REPORT_IDS.simpleHid`.
2. If matched, `parseInputReport3f` is called, which first checks `data.byteLength` against 3.
3. It extracts button states from bytes 0 and 1.
4. It reads the hat switch value from byte 2 and uses `SIMPLE_HAT_X`/`SIMPLE_HAT_Y` to convert it to axis values, applying specific rotations based on whether the device is `joycon-l` or `joycon-r`.
5. The function returns `true` upon successful parsing.

### Building Subcommand Report (Output 0x01)
1. `buildSubcommandReport` constructs the payload by setting the packet counter, inserting the fixed `NEUTRAL_RUMBLE` bytes, setting the `subcommandId`, and appending the provided `args`.
2. Specific builders like `buildSetPlayerLightsCommand` wrap the necessary arguments (e.g., the result of `playerSlotToLedMask`) into the generic `buildSubcommandReport`.

## Changing it
### Modifying Stick Range for a Specific Controller Type
1. Locate `normalizeSwitchStickAxis`.
2. Adjust the `halfRange` constant used when `kind` matches the target controller type.
3. Verify that `STICK_CENTER` remains appropriate for the 12-bit input range.

### Adding a New Subcommand to Output Report 0x01
1. Define a new constant in `SWITCH_SUBCOMMANDS` for the new command ID.
2. Create a new builder function following the pattern of `buildEnableImuCommand`, utilizing `buildSubcommandReport`.
3. Ensure the required arguments for the new command are correctly passed to the builder.

## Contracts & pitfalls
- `parseInputReport30` assumes that if `data.byteLength` is sufficient, the subsequent bytes (like IMU data) are structured correctly for the available samples.
- `normalizeSwitchStickAxis` relies on `JOYCON_STICK_HALF_RANGE` (1400) or `PRO_STICK_HALF_RANGE` (1600) being accurate for the device kind.
- `parseInputReport3f` assumes the hat switch value (byte 2) is between 0 and 15, and uses `SIMPLE_HAT_X`/`SIMPLE_HAT_Y` arrays which are fixed mappings.
- `buildSubcommandReport` expects `args` to contain values that fit within a single byte (`& 0xff`).

## Configuration
No configuration.
