# SeededRandom (`src/core/seeded-random.ts`)

This file provides a utility class for generating deterministic, repeatable pseudo-random numbers based on an initial seed.

## Look here to
- How to generate a sequence of random numbers that always produces the same result given a specific starting seed.
- Where to find the implementation of the mulberry32 pseudo-random number generator.
- How to initialize a random number generator instance using a seed value.

## Not here
No relevant external dependencies or flows are present in this file.

## How it works
### Creating a seeded random generator
1. `SeededRandom.create(seed)` is called with an initial `seed` number.
2. The internal state `a` is initialized from the seed (`a = seed >>> 0`).
3. A closure is returned, which contains the logic for generating subsequent random numbers.
4. Each time the returned function is called, the state `a` is updated using the mulberry32 algorithm steps: `a = (a + 0x6d2b79f5) >>> 0`, followed by complex bitwise manipulations involving `Math.imul` to derive `t`.
5. The final pseudo-random float between 0 and 1 is calculated by normalizing the resulting 32-bit integer `t`.

## Changing it
### Modifying the PRNG algorithm
1. Change the internal logic within the returned function in `SeededRandom.create`.
2. Ensure the new logic still produces a value that can be correctly normalized to a float between 0 and 1.
3. No other files need to change as this is a self-contained utility.

## Contracts & pitfalls
- The generator relies on the input `seed` being a standard JavaScript number that can be treated as an unsigned 32-bit integer via `>>> 0`.
- The output is strictly a float between 0 and 1, derived from a 32-bit integer calculation.
- The sequence of numbers generated is entirely dependent on the initial `seed` and the internal state updates.

## Configuration
No configuration.
