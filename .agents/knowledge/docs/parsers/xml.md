# XML Parser (`src/parsers/xml.ts`)

This file provides a small, forgiving parser for XML structures, specifically designed to handle COLLADA files by building a tree representation (`XmlElement`) without requiring a full DOM implementation.

## Look here to
- how to parse a raw XML string into an `XmlElement` tree structure
- find the function to locate all descendant elements matching a specific tag name
- implement custom entity decoding logic for XML content
- understand the structure of the `XmlElement` interface used throughout the parsing process

## Not here
- Logic for handling other file formats (e.g., JSON, YAML) is not present here.
- The entry point for file processing is likely in `index.ts` ([index.md](/index.md)).

## How it works
### Parsing a full XML document
1. Initialization: A root element (`#document`) is created, and a stack (`stack`) and text buffer (`texts`) are initialized.
2. Iteration: The source string is scanned character by character (`while (i < n)`).
3. Content Handling: Text segments between tags are appended to the current text buffer. Comments (`<!--...-->`) and CDATA sections (`<![CDATA[...]]>`) are skipped or captured directly into the text buffer.
4. Tag Detection: When a tag starts (`<`), the parser checks for closing tags (`</tag>`) or opening tags.
5. Closing Tag: If a closing tag is found, the parser pops elements from the `stack` until the matching tag is found, calling `closeTop()` on each popped element to finalize its text content.
6. Opening/Self-Closing Tag: If an opening tag is found, its name and attributes are extracted. If it's not self-closing, the element is pushed onto the `stack`, and a new text buffer is started for its children.
7. Finalization: After scanning the entire source, any remaining elements on the stack are closed via `while (stack.length > 1) closeTop()`.
8. Result: The root element containing the entire parsed structure is returned.

### Finding a specific child element
1. The `xmlChild` function takes an `XmlElement` and a `tag` string.
2. It searches the `children` array of the provided element for the first child whose `tag` matches the input `tag`.

### Finding all child elements by tag
1. The `xmlChildren` function takes an `XmlElement` and a `tag` string.
2. It filters the `children` array of the provided element, returning all children whose `tag` matches the input `tag`.

### Finding all descendant elements by tag
1. The `xmlDescendants` function performs a depth-first search starting from the provided element.
2. It iterates over the element's children, adding any matching tags to the `out` array, and recursively calls itself on each child.

## Changing it
### Modifying how text content is decoded
1. Locate the `decode` function.
2. Update the `ENTITIES` constant to include new character entity mappings.
3. Adjust the regular expression within `decode` if new entity formats need support.

### Changing the XML parsing logic (e.g., handling attributes differently)
1. Modify the tag parsing section within `parseXml` where `nameMatch` and `attrRe` are used.
2. Adjust the logic that iterates over `rest` to correctly capture attributes based on the new parsing rules.
3. Ensure that the `findTagEnd` function still correctly identifies the end of a tag, especially if attribute quoting rules change.

## Contracts & pitfalls
- The parser is forgiving regarding unclosed children when encountering a closing tag (it closes up to the matching tag).
- The `findTagEnd` function assumes that the closing `>` is not escaped within quoted attributes; if it is, the parser may fail to find the correct tag boundary.
- The `decode` function relies on the predefined `ENTITIES` map; any entity not listed will be returned as is (`m`).
- The `xmlDescendants` function performs a depth-first traversal and relies on the `XmlElement` structure being correctly populated by `parseXml`.

## Configuration
No configuration.
