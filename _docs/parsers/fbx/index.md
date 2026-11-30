## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **index** | [parsers/fbx/index.ts](/parsers/fbx/index.ts) |

This component serves as the primary entry point and aggregation layer for all FBX parsing functionalities within the system. Its main responsibility is to consolidate and expose the necessary interfaces for reading and parsing FBX data structures by re-exporting specific modules.

It functions as a facade within the data ingestion and parsing service layer. By exporting from [fbx-reader](/parsers/fbx/fbx-reader.md) and [fbx-parser](/parsers/fbx/fbx-parser.md), it allows consumers to access the complete suite of FBX handling capabilities without needing to know the internal structure of the sub-modules.

## 2. Public API & Interfaces
This file contains no public exports.

## 3. Implementation Details & Side Effects
Structural definitions only; no complex logic or side effects.

## 4. Dependencies & Configuration
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [fbx-reader](/parsers/fbx/fbx-reader.md), [fbx-parser](/parsers/fbx/fbx-parser.md)