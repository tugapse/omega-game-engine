## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| SceneEntityBehaviour | [interfaces/scene-behaviour.ts](/interfaces/scene-behaviour.ts) |

This interface defines the contract for any behaviour component that needs to hook into the core lifecycle stages of a scene entity. It extends `EntityBehaviour` and mandates specific methods to allow custom logic to execute precisely before and after the main update, drawing, and post-update phases of the game loop.

This component serves as a structural definition within the application's behaviour system. It dictates how behaviours interact with the engine's main loop, ensuring that custom logic can be injected at critical points, such as before physics calculations (`beforeUpdate`) or rendering (`beforeDraw`), thereby fitting into the core execution pipeline alongside other components like [EntityBehaviour](/behaviours/entity-behaviour.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| SceneEntityBehaviour | Interface | Extends `EntityBehaviour` and requires lifecycle methods: `beforeUpdate(ellapsed: number): void`, `afterUpdate(): void`, `beforeDraw(): void`, and `afterDraw(): void`. |

## 3. Implementation Details & Side Effects
Structural definitions only; no complex logic or side effects.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [EntityBehaviour](/behaviours/entity-behaviour.md)