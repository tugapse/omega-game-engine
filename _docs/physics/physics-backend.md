## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| PhysicsBackend | [physics/physics-backend.ts](/physics/physics-backend.ts) |

This component defines the abstract contract for integrating a specific physics engine (like Rapier) into the Omega engine architecture. It establishes a set of interfaces and data structures that decouple the core simulation logic from the underlying physics implementation details. By adhering to these interfaces, the engine can swap out its physics backend without requiring changes to the rest of the application logic.

This file serves as the primary service definition layer for physics simulation. It acts as the bridge between the high-level engine systems and the concrete physics engine implementation. Consumers interact with these interfaces to create worlds, define bodies, apply forces, and query collision data, ensuring a consistent API regardless of whether the backend is Rapier or another potential engine.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `PhysicsBackend` | Interface | Defines the contract for initializing a physics world, including the `name` and `createWorld` method. |
| `PhysicsBackendWorld` | Interface | Represents a single simulated physics world, providing methods to step the simulation, create/destroy bodies and colliders, and query physical states. |
| `RigidBodyType` | Enum | Defines the physical behavior type of a rigid body: `Dynamic` (force-driven), `Fixed` (static), or `Kinematic` (code-driven movement). |
| `ColliderShape` | Type | A discriminated union defining all possible geometric shapes for collision detection, including sphere, box, capsule, cylinder, convexHull, trimesh, and heightfield. |
| `BackendBodyDesc` | Interface | A data structure describing the initial properties of a rigid body to be created in the physics world. |
| `BackendColliderDesc` | Interface | A data structure describing the properties of a collider, including its shape, physical material properties (friction, restitution), and sensor status. |
| `BackendRaycastHit` | Interface | A structure returned by raycasting, containing the hit collider ID, distance, world point, and surface normal. |

## 3. Implementation Details & Side Effects
Structural definitions only; no complex logic or side effects.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** None