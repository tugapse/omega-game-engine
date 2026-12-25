# SortingLayers (`src/sprites/sorting-layers.ts`)

This class manages the ordered list of named 2D rendering layers, controlling the drawing sequence from back to front.

## Look here to
- change the default layer name used if a layer is not explicitly defined
- adjust the maximum capacity (`SPAN`) for orders within a layer
- modify how the layer list is initialized or updated via `set`
- determine the drawing index for a specific layer and internal order using `drawOrder`

## Not here
- The actual rendering logic: this file only calculates the drawing order.
- Project-specific layer configurations: these are set externally before calling `SortingLayers.set`.

## How it works
### Setting the Layer Order
1. Call `SortingLayers.set(names)` with a list of layer names.
2. The input names are trimmed and filtered for empty strings.
3. A unique list is created, ensuring `SortingLayers.DEFAULT` is present and placed first if it wasn't in the input.
4. `SortingLayers._names` is updated to this ordered, unique list.

### Determining Drawing Index
1. Call `SortingLayers.indexOf(layer)` to find the layer's position in the list, defaulting to the index of `SortingLayers.DEFAULT` if the layer name is not found.
2. Call `SortingLayers.drawOrder(layer, orderInLayer)` to calculate the final drawing order.
3. `drawOrder` first clamps `orderInLayer` to be within the range of `[-SPAN/2, SPAN/2 - 1]`.
4. The final order is calculated as `(layer index) * SPAN + clamped order`.

## Changing it
### Modifying the Layer Capacity
1. Change the value of `SortingLayers.SPAN` static property.
2. If changing `SPAN` affects existing rendering logic, ensure all consumers of `drawOrder` are aware of the new range limits.

### Altering Default Layer Behavior
1. Change the value of `SortingLayers.DEFAULT` static property.
2. If the default layer name is changed, ensure any external systems relying on the old default name are updated.

## Contracts & pitfalls
- `SortingLayers.DEFAULT` is always present in the internal layer list, even if the input to `set` is empty.
- `indexOf` returns the index of `SortingLayers.DEFAULT` if the provided `layer` string is not found in `_names`.
- `drawOrder` clamps the input `orderInLayer` to the range defined by `SPAN` before calculation.
- The layer list order is strictly back-to-front (index 0 is drawn last/first depending on interpretation, but `indexOf` dictates the multiplier).

## Configuration
No configuration.
