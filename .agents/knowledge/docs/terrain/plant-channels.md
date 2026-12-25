# PlantChannels (`src/terrain/plant-channels.ts`)

This file defines constants and a class for managing the bitmask channels used to represent plant types (trees, grass, stones, rocks) within a terrain chunk.

## Look here to
- How to determine the bit index for a specific plant type like 'trees' or 'rocks'?
- What is the formula for calculating the final plant growth factor from layer fit and paint values?
- Where are the constants defining the number of plant channels located?
- How do I reference the different plant types ('trees', 'grass', 'stones', 'rocks')?

## Not here
- Logic for reading or writing terrain chunk data: This file only defines the mask structure.
- High-level terrain generation flow: This is a low-level data structure definition.

## How it works
### Calculating Plant Growth Factor
1. Call `PlantChannels.fit(fit, paint)` with the automatic layer fit (`fit`) and the hand-painted value (`paint`).
2. If `paint` is negative, the result is `fit * (1 + paint)`.
3. If `paint` is zero or positive, the result is `fit + (1 - fit) * paint`.

## Changing it
### Altering Plant Channel Definitions
1. Modify the `PLANT_CHANNELS` constant if the number of plant types changes.
2. Update `PLANT_CHANNEL_NAMES` to include or remove plant types.
3. If the structure of older saves needs support, adjust `OLD_PLANT_CHANNELS`.

## Contracts & pitfalls
- The `PlantChannels.index` method assumes the input `PlantChannel` is present in `PLANT_CHANNEL_NAMES`; otherwise, it returns 0.
- The `fit` method relies on `fit` being between 0 and 1, and `paint` being between -1 and 1 for expected behavior.
- `PLANT_CHANNELS` (4) is the current standard; `OLD_PLANT_CHANNELS` (2) relates to legacy save formats.

## Configuration
No configuration.
