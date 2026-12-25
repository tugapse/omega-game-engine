# UiLayout (`src/ui/ui-layout.ts`)

This file defines the `UiLayout` class, which manages the arrangement and sizing of child elements within a container based on specified layout directions (row, column, grid).

## Look here to
- How to calculate the total required size of a layout containing children (`contentSize`).
- How to determine the final position and dimensions (`UiBox`) for each child element (`arrange`).
- How to configure the layout behavior, such as setting `direction` to 'grid' or adjusting `gap` and `padding`.
- Where the logic for calculating the number of columns in a grid is located (`columnsIn`).

## Not here
- The definition of the base class `UiBehaviour` or its instance creation (`UiBehaviour.instanciate()`).
- The specific structure or definition of `UiPoint` or `UiSides` beyond their usage in configuration.

## How it works
### Calculating Content Size
1. Check if `direction` is 'grid'.
2. If 'grid', calculate `columns` using `columnsIn(width)` and determine `rows` based on `items.length`.
3. Calculate the total required size (`x`, `y`) based on cell dimensions, gaps, and padding.
4. If not 'grid', calculate the sum of dimensions and the maximum dimension across all items.
5. Return the calculated size based on whether `direction` is 'row' or 'column'.

### Arranging Children Boxes
1. Check if `direction` is 'grid'.
2. If 'grid', calculate the number of columns using `columnsIn(width)`.
3. Calculate the starting offset based on `justify` alignment relative to the available width.
4. Map over items to return `UiBox` objects, positioning them based on row/column index and cell size.
5. If not 'grid', determine the main and cross axes based on `direction`.
6. Calculate available room and free space based on item sizes and gaps.
7. Calculate the starting position (`at`) based on `justify` alignment.
8. Map over items, calculating the final `length` (considering `grow` if space is available) and `thick` (considering `align` if 'stretch' is set).
9. Construct the `UiBox` for the item, then advance the position marker (`at`) by the item's length plus the gap.

## Changing it
### Changing Grid Behavior
1. Modify the logic within `contentSize` or `arrange` when `this.direction === 'grid'` to alter how cell placement or total size is calculated.
2. If changing how columns are determined, update the logic in `columnsIn(width)` or ensure the calling context provides appropriate width constraints.

### Modifying Row/Column Distribution Logic
1. Adjust the calculation of `free` space or how `shares` are aggregated within `arrange` for non-grid layouts.
2. If changing how alignment affects positioning, modify the calculation of `at` or `side` within the non-grid mapping logic.

## Contracts & pitfalls
- The `contentSize` method assumes that if `direction` is 'grid', `width` is sufficient to calculate columns via `columnsIn(width)`.
- The `arrange` method's calculation for `length` relies on `shares` being zero if `grow` is not used, which is handled by the `shares ? ... : 0` ternary.
- The `columnsIn` method uses a small epsilon (`1e-3`) for floating-point safety when calculating column count.
- The `arrange` method's handling of `justify` for non-grid layouts assumes `spare` space is distributed evenly or entirely to one side.

## Configuration
No configuration.
