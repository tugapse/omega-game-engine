# CaveDrafts (`src/terrain/terrain-cave-draft.ts`)

This file defines the data structures and logic for creating, modifying, and converting cave drafts—intermediate representations of caves before they are finalized into `TerrainCave` structures.

## Look here to
- how to create an empty cave draft structure
- how to add a new node to an existing cave draft, ensuring proper depth and connection
- how to convert a finalized `TerrainCave` back into an editable `CaveDraft`
- how to generate the intermediate path points between two nodes while following terrain contours
- what the `CaveDrafts.toCave` method does when linking a draft to an existing cave
- how to determine if a node's roof opens to the ground using `CaveDrafts.roofOpens`

## Not here
- The definition of `TerrainCave` itself, which is used as the final output format ([terrain/terrain-cave.md](/terrain/terrain-cave.md)).
- The implementation of spatial transformations, which are provided by the `CaveDraftSpace` interface.
- The definition of `CaveNodeKind`, which is imported from `./terrain-cave`.

## How it works
### Creating an empty draft
1. Call `CaveDrafts.empty(rough, seed)` to initialize a `CaveDraft` with empty arrays and provided generation parameters.

### Adding a new node
1. Call `CaveDrafts.addNode(d, x, z)` on the draft `d`.
2. If the draft has no nodes, the new node is created as an 'entrance' node at the given coordinates.
3. If the draft has nodes, the new node is created as a 'tunnel' node, calculating its depth based on the selected node's depth plus `CAVE_STEP_DOWN`, ensuring it meets `CAVE_MIN_COVER`.
4. The new node is added to `d.nodes`, and an edge is created connecting the previously selected node to the new node.
5. `d.selected` is updated to the index of the newly added node.

### Converting draft to cave (`CaveDrafts.toCave`)
1. The draft nodes are mapped to `TerrainCave` nodes using `CaveDrafts.nodeWorld` and the provided `CaveDraftSpace`.
2. For every edge in the draft, `CaveDrafts.pathBetween` is called to generate intermediate `PathEnd` points, which are then converted to 'path' nodes and edges are created connecting the start node, all path points, and the end node.
3. If `d.editing` is set, the draft's existing cave is added to the `replaces` list.
4. For every link in `d.links`, the linked cave is added to `replaces`, and its nodes/edges are appended to the new cave structure, adjusting indices based on the `offsets` map.
5. The final `TerrainCave` and the list of replaced caves are returned.

### Converting cave to draft (`CaveDrafts.fromCave`)
1. The input `TerrainCave` nodes are filtered to exclude 'path' nodes, and a map (`index`) is created to track the original index to the new draft index.
2. A new `CaveDraft` is created, and its nodes are populated by converting world coordinates back to local terrain space, guessing the `CaveNodeKind` based on node properties or depth.
3. The edges of the original cave are traversed to reconstruct the draft's edges, ensuring that path segments are correctly identified and linked between the main nodes.
4. The draft is set to be editing the original cave (`d.editing = cave`).

## Changing it
### Modifying node properties (kind, radius, depth)
1. Use `CaveDrafts.setNodeKind(d, i, kind)` to change the node type at index `i`.
2. If changing to 'entrance', `n.depth` is explicitly set to 0.
3. If changing to 'chamber', `n.r` is enforced to be at least `CAVE_KIND_DEFAULTS.chamber.r`.
4. Ensure that if the kind is not 'entrance', the depth is updated to be at least `n.r + CAVE_MIN_COVER`.

### Adding a link between draft and existing cave
1. Call `CaveDrafts.link(d, cave, node)` where `d.selected` is the target node index in the draft.
2. This requires the `cave` object to be a valid `TerrainCave` and not the one currently being edited (`d.editing`).
3. The link is recorded in `d.links`, connecting the draft's selected node (`d.selected`) to the specified node in the existing cave.

## Contracts & pitfalls
- `CaveDrafts.addNode` assumes that if `d.nodes.length` is 0, the first node must be an 'entrance'.
- `CaveDrafts.pathBetween` relies on `CAVE_PATH_STEP` to segment tunnels; if this value is too large, the path fidelity to the ground may decrease.
- When converting from `TerrainCave` to `CaveDraft` (`CaveDrafts.fromCave`), the kind of a node that was originally a 'path' node in the `TerrainCave` is discarded, and the kind is guessed based on depth/radius, which may not be perfectly accurate.
- `CaveDrafts.link` fails if the draft is editing the cave being linked to (`cave === d.editing`).

## Configuration
No configuration.
