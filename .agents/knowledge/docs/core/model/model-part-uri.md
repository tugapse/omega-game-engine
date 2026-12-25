# ModelPartUri (`core/model/model-part-uri.ts`)

This file provides static methods for parsing and constructing URIs that point to specific parts (like meshes or animations) within a larger model asset.

## Look here to
- How do I parse a model URI fragment like `asset://id#mesh/0` into its components?
- How do I construct a full model URI fragment string given a base URI, kind, and index?
- Where is the definition for `ModelPartKind` used in this URI structure?

## Not here
- The definition of `ModelPartKind` itself is located in [core/model/model-data.md](/core/model/model-data.md).

## How it works
### Parsing a Model URI Fragment
1. The input `uri` is checked for the presence of a '#' character to locate the fragment.
2. The substring following '#' is tested against the regex `/^(mesh|skin|anim|image)\/(\d+)$/`.
3. If the regex matches, the function extracts the base URI (everything before '#'), the kind (group 1), and the index (group 2, converted to a number).
4. If any step fails, `null` is returned.

### Constructing a Model URI Fragment
1. The function concatenates the `modelUri`, a '#' symbol, the `kind`, a '/', and the `index` into a single string.

## Changing it
### Changing the supported model part kinds
1. Modify the regex within `ModelPartUri.parse` to include new allowed kinds (e.g., `texture`).
2. Ensure the corresponding new kind is defined and exported in [core/model/model-data.md](/core/model/model-data.md).

## Contracts & pitfalls
- The `parse` method strictly requires the fragment to follow the pattern `<kind>/<index>` where `<kind>` is one of `mesh`, `skin`, `anim`, or `image`, and `<index>` is a positive integer.
- The `parse` method returns `null` if the URI structure is invalid, which calling code must handle.
- The `of` method assumes `modelUri` is a valid base URI string.

## Configuration
No configuration.
