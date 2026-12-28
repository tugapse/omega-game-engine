# InputMapSerializer (`src/input/input-map-serializer.ts`)

This file is responsible for creating a default set of input mappings, parsing input configuration from JSON strings or objects, and serializing the resulting configuration back into formatted JSON.

## Look here to
- how to generate the standard 'gameplay' and 'ui' input map presets
- what structure is expected when loading an `InputMapConfig` from a file
- how to convert a raw input object into a validated `InputMapConfig`
- where to find the default bindings for 'move' or 'jump' actions
- how to save an `InputMapConfig` object as a formatted JSON string

## Not here
- The specific definitions for `AxisBinding`, `ButtonBinding`, `InputActionDefinition`, etc. (See `./input-actions-types.md`).
- The logic for parsing switch calibrations (See `./switch-calibration.md`).

## How it works
### Creating Default Input Map
1. Call `createDefaultInputMap()` to instantiate an `InputMapConfig`.
2. The function returns a hardcoded object containing two maps: 'gameplay' (enabled) and 'ui' (disabled), pre-populated with specific action definitions and bindings.

### Parsing Input Map Configuration
1. `parseInputMapConfig` receives input which can be a string or an object. If a string, it is parsed via `JSON.parse()`.
2. A default `InputMapConfig` structure is initialized.
3. The function checks for and applies `keyboardSlot` and `defaultJoyConMode` from the input object, applying defaults if missing or invalid.
4. If `obj.maps` exists, it iterates over each map name:
    a. For each map, it iterates over `rawActions`.
    b. Each raw action is passed to `cloneAction()` to validate and transform it into an `InputActionDefinition`.
    c. The resulting map is stored in the configuration, with `enabled` defaulting to `true` unless explicitly set to `false`.
5. If `obj.calibration` exists, `parseCalibrationConfig` is called to populate the calibration object.
6. The fully constructed `InputMapConfig` is returned.

### Serializing Input Map Configuration
1. `serializeInputMapConfig` takes an `InputMapConfig` object.
2. It uses `JSON.stringify(config, null, 2)` to produce a JSON string formatted with 2 spaces indentation.

## Changing it
### Modifying Default Bindings
1. Modify the hardcoded structure within `createDefaultInputMap()` to change the default bindings for actions like 'move' or 'jump'.
2. Ensure the structure adheres to the types defined in `./input-actions-types.ts`.

### Adding a New Map Context
1. Update `createDefaultInputMap()` to include a new entry in the `maps` object (e.g., `custom`).
2. Define the structure for the new map, including its `enabled` status and an array of `actions`.
3. If the new map requires custom parsing logic beyond the existing structure, modify `parseInputMapConfig` to handle the new map type.

## Contracts & pitfalls
- `parseInputMapConfig` assumes that if `obj.maps` is present, it contains map names as keys and map objects as values.
- `cloneAction` strictly validates that actions have a `name` string and that bindings contain a `device` string before accepting them.
- The default values for `version`, `keyboardSlot`, and `defaultJoyConMode` are hardcoded in `createDefaultInputMap()` and `parseInputMapConfig()`.
- `parseInputMapConfig` returns a default configuration if the input is null or not an object.

## Configuration
No configuration.
