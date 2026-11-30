## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **index** | [entities/lights/index.ts](/entities/lights/index.ts) |

This component serves as a barrel file, aggregating and exporting all related light entity definitions from the `entities/lights` module. Its primary responsibility is to provide a unified, single entry point for consumers wishing to access various light types and related light utilities within the application.

It functions as a central aggregation point within the application's data model layer. By exporting specific implementations like [directional-light](/entities/lights/directional-light.md), [point-light](/entities/lights/point-light.md), and [spot-light](/entities/lights/spot-light.md), it simplifies dependency management for other parts of the engine that interact with lighting systems.

## 2. Public API & Interfaces
This file contains no public exports.

## 3. Implementation Details & Side Effects
Structural definitions only; no complex logic or side effects.

## 4. Dependencies & Configuration
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [directional-light](/entities/lights/directional-light.md), [light-attenuation](/entities/lights/light-attenuation.md), [light-cone](/entities/lights/light-cone.md), [light](/entities/lights/light.md), [point-light](/entities/lights/point-light.md), [spot-light](/entities/lights/spot-light.md)