# Xml Parser (`src/parsers/xml.ts`)

This file provides a self-contained, forgiving parser for XML strings, capable of extracting elements, attributes, and text content suitable for structured data like COLLADA files.

## Look here to
- How to parse a raw XML string into an `XmlElement` structure?
- Where is the logic for handling XML entities like `&lt;` or `&amp;`?
- How can I find all elements matching a specific tag name, including nested ones?
- What is the difference between `Xml.child` and `Xml.children`?
- How is the parser designed to handle comments (`<!-- -->`) and CDATA sections?

## Not here
- The overall application routing logic: handled by [index.ts](/index.md).
- Specific configuration settings for parsing: No configuration is read by this file.

## How it works
### Parsing a document
1. Initialize a root `XmlElement` (`tag: '#document'`) and a stack structure to manage element nesting and text accumulation.
2. Iterate through the source string, looking for the next `<`.
3. If text precedes `<` (and it's not part of a special tag), append it to the current text buffer.
4. If `<!--` is found, skip until `-->`.
5. If `<![CDATA[` is found, consume content until `]]>` and append it to the text buffer.
6. If a tag starts (`<`), determine if it's a closing tag (`</tag>`) or an opening tag.
7. If it's a closing tag, pop elements from the stack, calling `closeTop()` until the matching tag is found, finalizing the text content of the popped elements.
8. If it's an opening tag, parse the tag name and attributes, create an `XmlElement`, and push it onto the parent's children list.
9. If the tag is not self-closing (`/>`), push the new element onto the stack and start a new text buffer for its children.
10. After parsing, finalize the text content of any remaining elements on the stack by calling `closeTop()` repeatedly.

### Finding descendants
1. Call `Xml.descendants(el, tag)` to initiate a depth-first traversal starting at `el`.
2. For each child `c` of the current element, check if `c.tag === tag` and add it to the accumulator.
3. Recursively call `Xml.descendants(c, tag, out)` on the child.

## Changing it
### Modifying entity decoding
1. Update the `ENTITIES` constant map in `src/parsers/xml.ts` to include new entity mappings.
2. If the decoding logic needs to change (e.g., handling new numeric entity formats), modify the replacement function within `Xml.decode`.

### Changing parsing tolerance for unclosed tags
1. Modify the loop condition or the logic within the closing tag handling section of `Xml.parse` to alter how it tolerates mismatched or unclosed elements on the stack.

## Contracts & pitfalls
- The parser assumes that the structure is generally well-formed, tolerating some nesting errors by stopping at the first matching closing tag.
- The `findTagEnd` method relies on correctly identifying the closing `>` while respecting quotes within attributes; failure here can lead to incorrect parsing boundaries.
- `Xml.decode` uses a predefined map (`ENTITIES`) and falls back to the original string if an entity is unrecognized.
- The `parse` method returns a root element with tag `#document`, which serves as the entry point for all document accessors.

## Configuration
No configuration.
