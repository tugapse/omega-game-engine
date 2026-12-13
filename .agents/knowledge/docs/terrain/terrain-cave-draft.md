# CaveDraft (`src/terrain/terrain-cave-draft.ts`)

This file defines the data structures and logic for representing a cave as a draft—a set of nodes and connections that can be modified before being finalized into a permanent `TerrainCave`.

## Look here to
- How do I start a new, empty cave draft?
- What is the process for converting an existing `TerrainCave` into an editable `CaveDraft`?
- How should I add a new node to the draft, ensuring it connects correctly to the selected node?
- Where is the logic for calculating the path points between two nodes that follow the terrain?
- How do I modify the type of a node within the draft, such as changing a tunnel to an entrance?
- How is a draft linked to an already existing `TerrainCave`?

## Not here
- The final, applied cave structure: this is handled by `draftToCave` which produces a `TerrainCave` structure.
- The definition of the final cave structure: `TerrainCave` is imported from `./terrain-cave`.
- The general entry point for cave operations: this file provides the core logic, but the overall system flow is in `index.ts` ([index.md](/index.md)).

## How it works
### Creating an empty draft
1. Call `emptyCaveDraft()` to initialize a `CaveDraft` with empty arrays and default roughness/seed values.

### Adding a new node
1. Call `addCaveNode(d, x, z)` using the current draft `d`.
2. If `d.selected` is invalid, a new node is created as an 'entrance' at the given world coordinates.
3. Otherwise, the new node is created as a 'tunnel', calculating its depth based on the selected node's depth plus `CAVE_STEP_DOWN`, and its radius based on the selected node's radius or `CAVE_KIND_DEFAULTS.tunnel.r`.
4. The new node is pushed to `d.nodes`, and an edge is added connecting the old selected node to the new node.
5. `d.selected` is updated to the index of the newly added node.

### Converting Draft to Cave
1. Call `draftToCave(d, space)` to generate a `{ cave: TerrainCave, replaces: TerrainCave[] }`.
2. The primary `TerrainCave` nodes are created by mapping `d.nodes` and converting their world coordinates using `space.toLocal` from their calculated world positions via `caveNodeWorld`.
3. Edges are created by iterating over `d.edges` and calling `join(a, d.nodes[a], b, d.nodes[b])`.
4. The `join` function iterates over `cavePathBetween` for each edge, creating intermediate 'path' nodes and connecting them sequentially to form the tunnel segments in the resulting `TerrainCave`.
5. If `d.editing` is present, the draft's links (`d.links`) are processed:
    a. For each linked `TerrainCave`, if it hasn't been processed, it is added to the resulting cave, and its nodes/edges are offset by a calculated index (`at`).
    b. A new tunnel is created by calling `join` between the draft's selected node and the linked cave's node, using the terrain space to find the connection points.

### Converting Cave to Draft
1. Call `caveToDraft(cave, space)` to generate a `CaveDraft`.
2. Nodes in the input `TerrainCave` that are not 'path' nodes are retained and mapped into the draft's nodes.
3. The draft's nodes are positioned by converting the input cave's world coordinates back into the draft's local coordinate system using `space.toWorld`.
4. The node kind is inferred: if present and not 'path', it is kept; otherwise, it is guessed as 'entrance', 'chamber', or 'tunnel' based on depth relative to radius and a minimum radius (`narrow`).
5. Edges are reconstructed by traversing the input cave's edges. For each edge, the function traces the path through the 'path' nodes using the adjacency list (`around`) and adds the corresponding edge to the draft's `d.edges`.

## Changing it
### Modifying the path interpolation between two nodes
1. Modify the `cavePathBetween` function in `src/terrain/terrain-cave-draft.ts`.
2. Adjust the calculation for `side` or `up` within the loop to change the wandering behavior.
3. If the path step size needs changing, update the constant `CAVE_PATH_STEP`.
4. If the minimum rock cover needs adjustment, update `CAVE_MIN_COVER`.

### Changing how a new node is initialized
1. Modify the logic inside `addCaveNode` in `src/terrain/terrain-cave-draft.ts`.
2. Change the conditional logic to determine if the new node is an 'entrance' or 'tunnel' based on `d.nodes.length`.
3. Adjust the default radius or depth calculation when the new node is created from an existing node.

### Altering the conversion from Cave to Draft
1. Modify the node kind inference logic within `caveToDraft` in `src/terrain/terrain-cave-draft.ts`.
2. Change the conditions used to assign 'entrance', 'chamber', or 'tunnel' based on `depth` and `r` relative to `narrow`.
3. If the method of tracing tunnels needs to change (e.g., prioritizing one direction over another), modify the traversal logic in `caveToDraft` using `around`.

## Contracts & pitfalls
- `CaveDraftNode.depth` is defined as meters below ground (0 for mouth), which must be respected by `caveRoofOpens` and `caveNodeWorld`.
- `d.selected` must be a valid index into `d.nodes` for `addCaveNode` to function correctly as a continuation.
- When calling `removeCaveNode`, the index `i` must be valid, as subsequent indices in `d.edges` and `d.links` are shifted.
- `cavePathBetween` relies on `d.rough` and `d.seed` to generate deterministic path wandering; changing these will alter the tunnel shape.
- `caveToDraft` assumes that if a node kind is missing, the depth relative to radius is a sufficient heuristic to guess the kind.
- `linkCaveDraft` prevents linking to the cave currently being edited (`d.editing`).

## Configuration
No configuration.
