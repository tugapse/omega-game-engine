## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Primitives Index** | [primitives/index.ts](/primitives/index.ts) |

This component serves as a central barrel file, aggregating and exporting all fundamental geometric primitives available within the engine. Its primary responsibility is to provide a unified public interface for accessing various shape definitions, such as cubes, spheres, and triangles, without requiring consumers to know the specific subdirectory for each primitive type.

Architecturally, this file acts as a high-level aggregation point within the engine's geometry subsystem. It consolidates the exports from specific primitive modules—including [cube-primitive](/primitives/cube-primitive.md), [quad-primitive](/primitives/quad-primitive.md), [sphere-primitive](/primitives/sphere-primitive.md), and others—making them available through a single, predictable entry point for the rest of the application.

## 2. Public API & Interfaces
This file contains no public exports.

## 3. Implementation Details & Side Effects
Structural definitions only; no complex logic or side effects.

## 4. Dependencies & Configuration
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [cube-primitive](/primitives/cube-primitive.md), [quad-primitive](/primitives/quad-primitive.md), [skybox-primitive](/primitives/skybox-primitive.md), [sphere-primitive](/primitives/sphere-primitive.md), [triangle-primitive](/primitives/triangle-primitive.md), [plane-primitive](/primitives/plane-primitive.md), [lathe-primitive](/primitives/lathe-primitive.md)