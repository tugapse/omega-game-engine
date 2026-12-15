# XML Parser (`src/parsers/xml.ts`)

This file provides a self-contained, forgiving parser for XML strings, specifically designed to handle structures like COLLADA files by building a tree representation of elements, attributes, and text content.

## Look here to
- How to parse a raw XML string into an `XmlElement` tree structure.
- Find the function to extract all descendant elements matching a specific tag name.
- Locate the mechanism for decoding XML character entities within text content.
- Determine how to find the first or all child elements matching a given tag name.

## Not here
- General XML schema validation or DTD processing.
- Logic for handling complex XML namespaces beyond simple tag matching.
- The overall application routing or execution flow ([index](/index.md)).

## How it works
### Parsing the XML Source
1. The `parseXml` function initializes a root element and a stack to track element nesting.
2. It iterates through the source string, identifying tags, text segments, comments (`<!-- -->`), and CDATA sections (`<![CDATA[ ]]>`).
3. When a tag is found, `findTagEnd` is used to locate its closing delimiter, respecting quotes within attributes.
4. If the tag is a closing tag (`</tag>`), the parser pops elements off the stack until the matching tag is found, calling `closeTop` for each popped element to finalize its text content.
5. If the tag is an opening tag, attributes are extracted using regex, and the element is pushed onto the stack if it is not self-closing.
6. Text segments between tags are accumulated in `texts`, and when an element is closed, `closeTop` joins these text segments and decodes entities into the element's `text` property.
7. After parsing, any remaining elements on the stack are closed sequentially.

### Finding Descendants
1. `xmlDescendants` performs a depth-first traversal starting from the provided element.
2. For each child, it checks if the tag matches the target tag and adds it to the accumulator array (`out`).
3. It then recursively calls itself on the child element.

## Changing it
### Modifying Entity Decoding
1. Update the `ENTITIES` constant in `src/parsers/xml.ts` to include new entity mappings.
2. If new entity types require different decoding logic, modify the replacement function within `decode`.

### Changing Parsing Robustness
1. Adjust the logic within `parseXml` to handle specific XML constructs (e.g., different comment styles or attribute quoting).
2. If the parser needs to handle namespaces, the regex matching for tags and attributes must be updated in `parseXml`.

## Contracts & pitfalls
- The parser is forgiving and tolerates unclosed children during closing tag processing.
- The `decode` function handles standard named entities and numeric character references (`&#...;` or `&#x...;`).
- `findTagEnd` relies on finding the first `>` character outside of quotes to correctly delimit a tag.
- The `xmlChild` and `xmlChildren` functions rely on the structure built by `parseXml` being correct.

## Configuration
No configuration.
