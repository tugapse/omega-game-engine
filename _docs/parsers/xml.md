## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **XML Parser Module** | [src/parsers/xml.ts](/src/parsers/xml.ts) |

This component provides a lightweight, forgiving parser for XML-like structures, specifically designed to handle formats such as COLLADA files without requiring a full Document Object Model (DOM). Its primary responsibility is to transform a raw XML string into a structured, traversable tree representation defined by the `XmlElement` interface.

This module functions as a core data ingestion utility within the application's parsing layer. It takes raw XML input and produces the hierarchical `XmlElement` structure, which can then be consumed by other services or components that require structured data from XML sources, such as those found in the data loading pipeline.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `XmlElement` | Interface | Defines the structure of a parsed XML element, including its tag name, attributes, children, and text content. |
| `parseXml` | Function | Parses a raw XML string into the root `XmlElement` object. |
| `xmlChild` | Function | Finds the first child element within a given element that matches a specific tag name. |
| `xmlChildren` | Function | Retrieves all direct child elements within a given element that match a specific tag name. |
| `xmlDescendants` | Function | Recursively finds all descendant elements matching a specific tag name, performing a depth-first traversal. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `parseXml` function uses a stack-based approach to manage element nesting. It iterates through the source string, identifying tags, attributes, and text nodes. It handles special XML constructs like comments (`<!-- -->`), CDATA sections (`<![CDATA[...]]>`), and processing instructions. Text content is extracted and decoded using the `decode` helper function, which handles both named entities (e.g., `&amp;`) and numeric character references (e.g., `&#123;`).
- **Side Effects:** None. The function operates purely on the input string and constructs in-memory data structures.
- **Error Handling:** The parser is designed to be forgiving. When closing tags are encountered, it attempts to close elements up to the matching tag, tolerating unclosed children. The `findTagEnd` function provides a fallback return value if the closing `>` is not found.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** None.