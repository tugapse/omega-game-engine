## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **NumberRange** | [src/core/range.ts](/src/core/range.ts) |

This component defines the `NumberRange` class, which encapsulates a numeric value constrained by defined minimum and maximum bounds. Its primary responsibility is to enforce data integrity by ensuring that the stored value never falls outside the specified range, using clamping logic upon setting or modification.

This class serves as a core data model element within the application, specifically managing bounded numeric state. It inherits from [JsonSerializable](/src/core/json-serializable.md), allowing instances of `NumberRange` to be seamlessly serialized to and deserialized from JSON structures, fitting into the application's persistent state management layer.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `NumberRange` | Class | Represents a numeric value constrained within a defined range. |
| `value` | Getter/Setter | Gets or sets the current value, automatically clamping the input between `min` and `max`. |
| `min` | Getter/Setter | Gets or sets the minimum bound. If set higher than `max`, `max` is adjusted, and the value is re-clamped. |
| `max` | Getter/Setter | Gets or sets the maximum bound. If set lower than `min`, `min` is adjusted, and the value is re-clamped. |
| `step` | Getter/Setter | Gets or sets the increment step used for range operations. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class manages four protected internal fields: `_value`, `_min`, `_max`, and `_step`. The setter logic for `value`, `min`, and `max` implements clamping logic using `Math.max` and `Math.min` to maintain boundary constraints. The `min` and `max` setters exhibit interdependent logic: changing one boundary automatically adjusts the other if the constraint is violated, followed by re-clamping the current `value`.
- **Side Effects:** None. The class operates purely on its internal state.
- **Error Handling:** No explicit exception handling is present; boundary violations are managed internally by clamping or adjusting bounds.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** [JsonSerializable](/src/core/json-serializable.md).