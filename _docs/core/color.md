## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Color** | [src/core/color.ts](/src/core/color.ts) |

This component defines the `Color` class, which encapsulates color information using RGBA values stored internally as a `gl-matrix` `vec4`. Its primary responsibility is to provide a type-safe, mathematically sound representation of color, allowing for standard operations like component access, modification, and linear interpolation.

The `Color` class serves as a core data model within the application's rendering or graphics pipeline. It implements `JsonSerializable` to allow colors to be persisted and loaded from structured data, fitting into the system's serialization layer alongside other data structures like [JsonSerializedData](/../interfaces/json-serialized-data.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `Color` | Class | Represents an RGBA color, inheriting from `JsonSerializable`. |
| `Color.className` | Static Property | Returns the string identifier "Color" for serialization purposes. |
| `Color.createFromJsonData` | Static Method | Constructs a new `Color` instance by deserializing data from a `JsonSerializedData` object. |
| `r` | Getter/Setter | Retrieves or sets the red component (index 0) of the color vector. |
| `g` | Getter/Setter | Retrieves or sets the green component (index 1) of the color vector. |
| `b` | Getter/Setter | Retrieves or sets the blue component (index 2) of the color vector. |
| `a` | Getter/Setter | Retrieves or sets the alpha component (index 3) of the color vector. |
| `constructor` | Constructor | Initializes a new `Color` instance, defaulting to white (1, 1, 1, 1) if no arguments are provided. |
| `toJsonObject` | Method | Serializes the current color state (r, g, b, a) into a `JsonSerializedData` object. |
| `fromJson` | Method | Updates the color's internal state by parsing values from a provided `JsonSerializedData` object. |
| `toVec3` | Method | Converts the color's RGBA representation into a `gl-matrix` `vec3`, discarding the alpha channel. |
| `toVec4` | Method | Returns the internal `gl-matrix` `vec4` containing the full RGBA components. |
| `clone` | Method | Creates and returns a new `Color` instance with identical values to the current instance. |
| `set` | Method | Sets all four RGBA components of the color instance using provided values, defaulting to white if none are supplied. |
| `lerp` | Static Method | Performs linear interpolation between two `Color` instances using a factor $t$ (0 to 1), returning a new interpolated `Color`. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class manages color state using a private `vec4` from `gl-matrix`. Component accessors (`r`, `g`, `b`, `a`) provide direct read/write access to the vector indices. Serialization is handled by overriding `toJsonObject` and `fromJson` to map the internal vector components to the `JsonSerializedData` structure. Interpolation (`lerp`) utilizes `vec4.lerp` from `gl-matrix` to calculate the weighted average between two colors.
- **Side Effects:** None. The class operates purely on its internal state (`this.vector`) and returns new instances or copies.
- **Error Handling:** None. The class assumes valid numeric inputs for color components and relies on the integrity of the `gl-matrix` library for vector operations.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [./json-serializable.md](/src/core/json-serializable.md), [../interfaces/json-serialized-data.md](/src/interfaces/json-serialized-data.md)