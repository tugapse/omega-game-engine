# VoicePool (`src/audio/voice-pool.ts`)

This file defines the `VoiceClaim` interface and the `VoicePool` class, which implements logic to select the loudest voices from a set of competing claims up to a specified limit.

## Look here to
- How to implement the selection logic for the loudest voices in `VoicePool.choose`.
- What the `SILENCE` threshold is used for when filtering claims.
- How the `KEEP` multiplier affects the ranking when a voice is already marked as `live`.
- Where to find the definition for `VoiceClaim<V>`.

## Not here
- Audio playback implementation details.
- Logic for generating or receiving `VoiceClaim` objects.

## How it works
### Selecting the Loudest Voices
1. Input: An array of `VoiceClaim<V>` objects (`claims`) and an integer `limit`.
2. Filter: Claims with `loudness` less than or equal to `SILENCE` are filtered out.
3. Check Limit: If the remaining `heard` claims exceed `limit`:
    a. Ranking: A ranking function is defined using `loudness` multiplied by `KEEP` if `live` is true, or by 1 otherwise.
    b. Sorting: The `heard` array is sorted descending based on this rank.
    c. Truncation: The `heard` array is truncated to `limit` elements.
4. Output: A `Set<V>` containing the `voice` from the top-ranked claims.

## Changing it
### Adjusting the Loudness Threshold
1. Modify the constant `SILENCE` to change the minimum loudness required for a voice to be considered.
2. Verify that downstream systems correctly handle the resulting set of voices.

### Changing the Competition Multiplier
1. Modify the constant `KEEP` to alter how much a currently `live` voice is favored during selection.
2. Test edge cases where the limit is exactly met versus when it is exceeded.

## Contracts & pitfalls
- The `VoicePool.choose` method assumes that the `loudness` property in `VoiceClaim<V>` is the definitive metric for priority.
- The `KEEP` multiplier is applied multiplicatively to the loudness only if `c.live` is true during sorting.
- The output is a `Set<V>`, meaning duplicate voices in the input claims will only appear once in the output.

## Configuration
No configuration.
