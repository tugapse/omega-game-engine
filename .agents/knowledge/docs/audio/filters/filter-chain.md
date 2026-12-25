# FilterChain (`src/audio/filters/filter-chain.ts`)

This class manages the sequence and state synchronization of audio filters, connecting an input gain node to an output gain node through a configurable chain of audio processing nodes.

## Look here to
- How to update the sequence of active filters in the audio chain
- What happens when an audio filter fails during node building
- How to calculate the total tail time of the filter chain
- Where to find the internal representation of the connected audio nodes
- How to clean up the resources held by the `FilterChain` instance

## Not here
- The definition of an individual `AudioFilter` or `AudioFilterNodes` structure ([./audio-filter.md](/src/audio/filters/audio-filter.md)).
- The implementation details of `BaseAudioContext` methods like `createGain`.

## How it works
### Initializing the Chain
1. The `FilterChain` constructor creates an `input` `GainNode` and an `output` `GainNode` within the provided `BaseAudioContext`.
2. It immediately connects `input` to `output`.
3. The internal state (`built` map and `order` array) is initialized as empty.

### Synchronizing the Filter Chain (`sync`)
1. The `sync` method first filters the input `filters` list to only include enabled filters (`wanted`).
2. It checks if the length of `wanted` matches `this.order.length` or if the sequence of filters has changed using `wanted.some((f, i) => f !== this.order[i])`. If either is true, `this.rewire(wanted)` is called.
3. For every filter in `wanted`, it checks if the filter's current fields (`FilterChain.fieldsOf(filter)`) differ from the previously applied fields stored in `built.applied`.
4. If fields differ, `built.applied` is updated, and `AudioFilters.apply(filter, built.nodes)` is called within a try/catch block to apply the new settings.

### Rewiring the Chain (`rewire`)
1. The existing connections from `this.input` and the outputs of all previous filters are disconnected.
2. Filters no longer present in `wanted` are removed from `this.built`.
3. The chain is rebuilt starting from `this.input`. For each filter in `wanted`:
    a. If the filter is not in `this.built`, it is built using `this.build(filter)`, and a new entry is added to `this.built`.
    b. The previous node (`from`) is connected to the current filter's input node.
    c. `from` is updated to the current filter's output node.
4. The final node (`from`) is connected to `this.output`.
5. `this.order` is set to `wanted`.

### Building a Filter Node (`build`)
1. It attempts to call `filter.build(this.ctx)` to generate the required `AudioFilterNodes`.
2. If `filter.build` throws an error, it logs the error and returns a fallback structure where both input and output are connected to a new `GainNode` created via `this.ctx.createGain()`.

## Changing it
### Changing the Filter Sequence
1. Modify the list of `AudioFilter` instances passed to `FilterChain.sync()`.
2. If the change involves adding/removing filters, the `rewire` logic will handle the connection changes automatically.
3. Ensure that any external systems calling `sync` are aware that the chain structure might change based on the input list.

### Modifying Filter Parameter Application
1. Change the logic within `FilterChain.fieldsOf(filter)` to extract different properties from the `AudioFilter` object.
2. If the structure of the extracted fields changes, ensure that `FilterChain.same()` correctly compares the new field set against the stored `built.applied` state.

## Contracts & pitfalls
- The `sync` method must be called whenever the set of enabled filters or their order changes.
- If `filter.build(this.ctx)` throws an error, the filter is replaced by a pass-through `GainNode` to prevent the entire audio processing from halting.
- The `tail` property aggregates the `tail` property from every filter in `this.order`.
- The `dispose()` method must be called to disconnect all nodes and clear internal state to prevent resource leaks.

## Configuration
No configuration.
