# Cave Draft Editor (`src/terrain/terrain-cave-draft.ts`)

This file defines the structures and logic for creating, modifying, and finalizing a draft representation of a cave before it is permanently applied to the terrain.

## Look here to
- How do I create a new, empty cave draft?
- What are the rules for adding a new node to the draft, especially regarding depth and type?
- How should I convert an existing `TerrainCave` into an editable `CaveDraft`?
- Where is the logic for generating intermediate path points between two tunnel endpoints?
- How do I merge this draft with existing caves via `CaveDraftLink`?
- What is the difference between `caveRoofOpens` and the default node behavior?

## Not here
- The final, applied cave structure: defined in `terrain/terrain-cave.md`.
- The overall system entry point or routing: handled by `index.md`.
- The definition of `TerrainCave` itself: imported from `./terrain-cave`.

## How it works
### Creating an empty draft
1. Call `emptyCaveDraft(rough, seed)` to initialize a `CaveDraft` with empty arrays and specified generation parameters.

### Adding a new node
1. Call `addCaveNode(d, x, z)` using the current draft state.
2. If `d.selected` is invalid, the new node is created as an 'entrance' at the given world coordinates.
3. Otherwise, the new node is created as a 'tunnel', calculating its depth based on the selected node's depth plus `CAVE_STEP_DOWN`, and ensuring it meets `CAVE_MIN_COVER`.
4. The new node index is added to `d.nodes`, and an edge is created connecting the previous selected node to the new node.
5. `d.selected` is updated to the index of the newly added node.

### Converting Draft to Final Cave
1. Call `draftToCave(d, space)` to finalize the structure.
2. Nodes in the draft are mapped to `TerrainCave` nodes, converting world coordinates to local terrain space using `space.toLocal` after calculating the world position via `caveNodeWorld`.
3. Edges are processed: for each edge `[a, b]`, `cavePathBetween` generates intermediate `PathEnd` points based on `d.rough` and `d.seed`.
4. Each intermediate point is converted to a 'path' node and added to `cave.nodes`.
5. The `join` helper function connects the start node, all intermediate path nodes, and the end node to form the final edges in `cave.edges`.
6. If `d.editing` is set, the draft is linked to the existing cave, and `d.links` are processed to merge nodes and edges into the resulting `cave`.

### Converting Cave to Draft
1. Call `caveToDraft(cave, space)` to initialize an editable draft.
2. Nodes in the existing `TerrainCave` are filtered to exclude 'path' nodes and mapped into `CaveDraftNode`s, calculating their world position and depth using `space.toWorld` and `space.ground`.
3. Node kinds are inferred: if the original kind is present, it is used; otherwise, it is guessed based on depth relative to node radius or the minimum radius found (`narrow`).
4. Edges are reconstructed by traversing the path segments between nodes using the adjacency list derived from `cave.edges`, ensuring tunnels are correctly represented as edges between the primary nodes in the draft.

## Changing it
### Modifying node type and size
1. Call `setCaveNodeKind(d, i, kind)` on the draft.
2. If changing to 'entrance', set the node's depth to 0.
3. If changing to 'chamber', ensure the node's radius is at least `CAVE_KIND_DEFAULTS.chamber.r`.
4. Ensure the node's depth is at least `n.r + CAVE_MIN_COVER` unless it is an 'entrance'.

### Adding a new tunnel segment
1. Call `addCaveNode(d, x, z)` to place a new node.
2. If the new node is not the first, the edge connecting the previous node (`d.selected`) to the new node is automatically added to `d.edges`.
3. To finalize this segment, call `draftToCave` which uses `cavePathBetween` to generate path points and edges.

### Linking draft to existing cave
1. Call `linkCaveDraft(d, cave, node)` to establish a connection.
2. This requires the draft's selected node (`d.selected`) to not be the `d.editing` cave.
3. The link is recorded in `d.links`, and during `draftToCave`, the existing cave's nodes and edges are appended to the new cave structure, offset by the starting index determined by `offsets`.

## Contracts & pitfalls
- `CaveDraftNode.depth` must be $\ge$ `CAVE_MIN_COVER` unless `kind` is 'entrance' (where depth is 0).
- `cavePathBetween` relies on `CAVE_PATH_STEP` for segment length; changing this affects path fidelity.
- When converting to draft (`caveToDraft`), the node kind inference logic (`depth < n.r * 0.5 ? 'entrance' : n.r >= narrow * 2 ? 'chamber' : 'tunnel'`) is heuristic and may not perfectly match the original intent.
- When merging links in `draftToCave`, the `offsets` map ensures that nodes from linked caves are appended sequentially without index collision.

## Configuration
No configuration.
