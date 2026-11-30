## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **fbx-reader** | [src/parsers/fbx/fbx-reader.ts](/src/parsers/fbx/fbx-reader.ts) |

This component is responsible for parsing FBX file formats, supporting both binary and ASCII representations. Its primary responsibility is to convert the raw byte or text data of an FBX file into a structured, navigable tree representation defined by the `FbxNode` interface. It handles the complexities of binary data structures, including reading various primitive types and managing compressed arrays via decompression streams.

This module acts as a core data ingestion service within the application's parsing layer. It takes an `ArrayBuffer` and returns a structured object containing the file's version and an array of root `FbxNode`s. It relies on internal logic like `readAsciiFbx` for text-based parsing and utilizes asynchronous operations for handling zlib decompression in binary mode.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `FbxNode` | Interface | Represents a node within the FBX hierarchy, containing a name, properties, and child nodes. |
| `FbxProp` | Type | A union type representing the various data types a property can hold (number, boolean, string, typed arrays). |
| `fbxVersion` | Function | Checks the initial bytes of an `ArrayBuffer` to determine the FBX version, returning the version number or `null` if it's not a recognized binary FBX file. |
| `isFbx` | Function | Determines if the provided `ArrayBuffer` is a valid FBX file by checking for binary or ASCII markers. |
| `readFbx` | Function | Asynchronously reads an FBX file from an `ArrayBuffer`, returning a promise that resolves to the file's version and node tree. |
| `readAsciiFbx` | Function | Synchronously reads an ASCII FBX file provided as a string and returns the version and node tree. |
| `fbxChild` | Function | Searches a given `FbxNode` for a child node matching the specified name. |
| `fbxValue` | Function | Retrieves the first property value associated with a specific child node name. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The binary parsing uses a `Reader` class which iteratively reads node headers, determines the scope of the node (including children), and delegates property parsing to `readProps`. Property parsing involves type-switching based on a single-byte type identifier. Compressed arrays trigger the `pending` queue, which is resolved asynchronously via `inflateInto` using `DecompressionStream`. The ASCII parser uses a custom `AsciiTokens` class to tokenize the input string, followed by recursive parsing functions (`parseAsciiNodes`, `parseAsciiNode`) to build the tree.
- **Side Effects:** The `readFbx` function involves asynchronous operations (`Promise.all` and `DecompressionStream`) which can interact with browser/Node APIs for decompression. The ASCII parsing involves string manipulation and base64 decoding (`atob`).
- **Error Handling:** `fbxVersion` and `readFbx` throw errors if the buffer does not match the expected FBX signature or if the version is unsupported (less than 7000). `readProps` throws an error upon encountering an unknown FBX property type.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `TextDecoder`, `Uint8Array`, `DataView`, `Blob`, `DecompressionStream`, `Response` (Browser/Node APIs).
- **Internal:** None.