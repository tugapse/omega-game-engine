## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **ObjectInstanciator** | [core/object-instanciator.ts](/core/object-instanciator.ts) |

This component provides a centralized, static mechanism for managing and instantiating objects based on string identifiers (class names). It acts as a service locator and dependency resolver, allowing the application to retrieve constructors or factory functions dynamically without hardcoding instantiation logic throughout the codebase.

It serves as a core utility service within the application architecture, bridging the gap between configuration/data (like JSON) and concrete runtime objects. It interacts with metadata defined in [../interfaces/class-metadata](/../interfaces/class-metadata.md) to provide type context during object retrieval.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `ObjectInstanciator.addDependency` | Method | Registers a class constructor or factory function under a given class name, optionally associating it with metadata. |
| `ObjectInstanciator.getDependency` | Method | Retrieves the registered function associated with a specific class name. |
| `ObjectInstanciator.instanciateObjectFromJsonData` | Method | Instantiates an object by calling the registered factory/constructor for a given class name, optionally passing constructor arguments. |
| `ObjectInstanciator.getMetadata` | Method | Retrieves metadata objects for registered classes, with an option to filter results by one or more [ClassType](/../enums/class-type.enum.md). |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component maintains two static maps: `dependecies` for storing the instantiation functions and `metadata` for storing associated metadata. `addDependency` populates these maps. `instanciateObjectFromJsonData` checks for the dependency and executes the stored function, applying arguments if provided. `getMetadata` iterates over all stored metadata and filters based on the provided `ClassType` array.
- **Side Effects:** It calls `console.warn` when an instantiation request is made for an unregistered class name.
- **Error Handling:** If `instanciateObjectFromJsonData` cannot find a dependency for the given `className`, it logs a warning to the console and returns `undefined`.

## 4. Dependencies & Configuration
**Environment & Configuration:**
- No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:**
- [../enums/class-type.enum](/../enums/class-type.enum.md)
- [../interfaces/class-metadata](/../interfaces/class-metadata.md)