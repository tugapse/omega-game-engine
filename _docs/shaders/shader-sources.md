## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| ShaderSources | [src/shaders/shader-sources.ts](/src/shaders/shader-sources.ts) |

This component serves as a centralized registry for all shader source file paths used within the rendering pipeline. It encapsulates predefined static maps, `frag` and `vertex`, which map descriptive shader names (like `entity_picker` or `default_lit`) to their corresponding file paths within the asset structure. This abstraction prevents hardcoding paths throughout the rendering logic.

It functions as a configuration utility within the rendering subsystem. By centralizing these paths, it allows the engine to easily load the correct shader program based on a high-level rendering state or material type, ensuring consistency across all rendering passes that rely on specific shader implementations.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `ShaderSources.frag` | Object | A static read-only object containing key-value pairs mapping fragment shader names to their asset paths. |
| `ShaderSources.vertex` | Object | A static read-only object containing key-value pairs mapping vertex shader names to their asset paths. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component defines two public static read-only objects, `frag` and `vertex`. These objects act as dictionaries, storing string literals representing the relative paths to various shader files.
- **Side Effects:** None.
- **Error Handling:** None.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** None.