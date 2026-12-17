/**
 * @file fbx-reader.ts
 * @description Provides utilities to read FBX files, supporting both binary (version 7.x)
 * and ASCII formats, parsing the structure into a hierarchical node tree.
 */
/**
 * A node of a binary FBX file: a name, a list of properties and child nodes.
 *
 * Array properties are typed arrays; 64-bit integers are read as numbers
 * (FBX ids and times fit in a double); `R` (raw) properties are Uint8Arrays.
 */
export interface FbxNode {
  name: string;
  props: FbxProp[];
  children: FbxNode[];
}

/**
 * Defines the possible types for properties within an FBX node.
 * @typedef {number | boolean | string | Uint8Array | Int32Array | Float32Array | Float64Array | boolean[]} FbxProp
 */
export type FbxProp =
  | number
  | boolean
  | string
  | Uint8Array
  | Int32Array
  | Float32Array
  | Float64Array
  | boolean[];

/** The magic signature for a binary FBX file. */
const MAGIC = 'Kaydara FBX Binary  ';

/** Reads an FBX file, binary or text, into its tree of nodes. */
export class FbxReader {
  /**
   * Determines the FBX version from the file buffer.
   * @param {ArrayBuffer} buffer The buffer containing the FBX file data.
   * @returns {number | null} The FBX version (e.g., 7400 for 7.4), or null if it's not a binary FBX file.
   */
  static version(buffer: ArrayBuffer): number | null {
    if (buffer.byteLength < 27) return null;
    const head = new TextDecoder('ascii').decode(new Uint8Array(buffer, 0, MAGIC.length));
    if (head !== MAGIC) return null;
    return new DataView(buffer).getUint32(23, true);
  }

  /**
   * Checks if the provided buffer contains an FBX file, either binary or ASCII.
   * @param {ArrayBuffer} buffer The buffer to check.
   * @returns {boolean} True if the buffer is recognized as an FBX file.
   */
  static isFbx(buffer: ArrayBuffer): boolean {
    return FbxReader.version(buffer) !== null || FbxReader.isAscii(buffer);
  }

  /**
   * Reads an FBX file (version 7.x, binary or ASCII) into its node tree. Both
   * give the same tree, so the converter does not care which it was.
   *
   * Binary arrays compressed with zlib are inflated with `DecompressionStream`,
   * which the browser and Node 18+ provide, hence the Promise.
   *
   * @param {ArrayBuffer} buffer The buffer containing the FBX file data.
   * @returns {Promise<{ version: number; nodes: FbxNode[] }>} A promise that resolves with the FBX version and the parsed node tree.
   * @throws {Error} If the file is not recognized as an FBX file or if the version is unsupported.
   */
  static async read(buffer: ArrayBuffer): Promise<{ version: number; nodes: FbxNode[] }> {
    if (FbxReader.version(buffer) === null && FbxReader.isAscii(buffer)) return FbxReader.readAscii(new TextDecoder('utf-8').decode(buffer));
    const version = FbxReader.version(buffer);
    if (version === null) throw new Error('Not an FBX file.');
    if (version < 7000) {
      throw new Error(`FBX ${version / 1000} is not supported: export as FBX 7.x binary (Mixamo: "FBX Binary").`);
    }
    const reader = new Reader(buffer, version >= 7500);
    const nodes = reader.readNodes(27, buffer.byteLength);
    await Promise.all(reader.pending.map(FbxReader.inflateInto));
    return { version, nodes };
  }

  /**
   * Reads an ASCII FBX file (7.x) into the same node tree as the binary reader:
   * `Name: value, value { children }`, arrays as `*N { a: 1,2,3 }`, `;` comments.
   * Embedded files (`Content`) are base64 strings and become bytes.
   *
   * @param {string} text The full content of the ASCII FBX file as a string.
   * @returns {{ version: number; nodes: FbxNode[] }} An object containing the FBX version and the parsed node tree.
   * @throws {Error} If the FBX version is not supported.
   */
  static readAscii(text: string): { version: number; nodes: FbxNode[] } {
    const tokens = new AsciiTokens(text);
    const nodes = FbxReader.parseAsciiNodes(tokens, false);
    const header = nodes.find((n) => n.name === 'FBXHeaderExtension');
    const version = Number(FbxReader.value(header, 'FBXVersion') ?? 7000);
    if (version < 7000) {
      throw new Error(`FBX ${version / 1000} is not supported: export as FBX 7.x (Mixamo: "FBX Binary").`);
    }
    return { version, nodes };
  }

  /**
   * Finds the first child node matching a given name within a parent node.
   * @param {FbxNode | undefined} node The parent node.
   * @param {string} name The name of the child to find.
   * @returns {FbxNode | undefined} The matching child node, or undefined if not found.
   */
  static child(node: FbxNode | undefined, name: string): FbxNode | undefined {
    return node?.children.find((c) => c.name === name);
  }

  /**
   * Retrieves the first property value associated with a specific child node name.
   * @template T extends FbxProp
   * @param {FbxNode | undefined} node The parent node.
   * @param {string} name The name of the child node whose property is sought.
   * @returns {T | undefined} The first property value of the child, cast to type T, or undefined.
   */
  static value<T extends FbxProp>(node: FbxNode | undefined, name: string): T | undefined {
    return FbxReader.child(node, name)?.props[0] as T | undefined;
  }

  /**
   * Copies the bytes into an aligned typed array of the property's type.
   * @param {string} type The type identifier ('f', 'd', 'l', 'i', 'b').
   * @param {Uint8Array} data The raw byte data.
   * @param {number} length The expected number of elements.
   * @returns {FbxProp} The decoded typed array or boolean array.
   * @throws {Error} If the type is unknown.
   */
  static decodeArray(type: string, data: Uint8Array, length: number): FbxProp {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    switch (type) {
      case 'f': { const a = new Float32Array(length); for (let i = 0; i < length; i++) a[i] = view.getFloat32(i * 4, true); return a; }
      case 'd': { const a = new Float64Array(length); for (let i = 0; i < length; i++) a[i] = view.getFloat64(i * 8, true); return a; }
      case 'i': { const a = new Int32Array(length); for (let i = 0; i < length; i++) a[i] = view.getInt32(i * 4, true); return a; }
      // int64 arrays hold FBX times and ids: doubles keep them exact.
      case 'l': { const a = new Float64Array(length); for (let i = 0; i < length; i++) a[i] = Number(view.getBigInt64(i * 8, true)); return a; }
      case 'b': { const a: boolean[] = []; for (let i = 0; i < length; i++) a.push(data[i] !== 0); return a; }
    }
    throw new Error(`Unknown FBX array type '${type}'.`);
  }

  /**
   * Checks if the buffer contains an ASCII FBX file by inspecting the header.
   * @param {ArrayBuffer} buffer The buffer to inspect.
   * @returns {boolean} True if the buffer appears to be an ASCII FBX file.
   */
  private static isAscii(buffer: ArrayBuffer): boolean {
    const head = new TextDecoder('utf-8').decode(new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 1024)));
    return /^\s*;\s*FBX\s/.test(head) || head.includes('FBXHeaderExtension:');
  }

  /**
   * Inflates a pending compressed array using zlib decompression.
   * @param {PendingArray} item The array item to inflate.
   * @returns {Promise<void>} A promise that resolves when inflation is complete.
   */
  private static async inflateInto(item: PendingArray): Promise<void> {
    const stream = new Blob([item.bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
    const raw = new Uint8Array(await new Response(stream).arrayBuffer());
    item.props[item.index] = FbxReader.decodeArray(item.type, raw, item.length);
  }

  /**
   * Parses the sequence of tokens into a list of FBX nodes.
   * @param {AsciiTokens} tokens The token stream.
   * @param {boolean} nested If true, parsing stops when a closing brace '}' is encountered.
   * @returns {FbxNode[]} An array of parsed nodes.
   */
  private static parseAsciiNodes(tokens: AsciiTokens, nested: boolean): FbxNode[] {
    const nodes: FbxNode[] = [];
    for (;;) {
      const t = tokens.peek();
      if (!t) break;
      if (t.kind === '}') { if (nested) tokens.next(); break; }
      tokens.next();
      if (t.kind !== 'key') continue; // tolerate stray values
      nodes.push(FbxReader.parseAsciiNode(t.value, tokens));
    }
    return nodes;
  }

  /**
   * Parses a single FBX node definition from the token stream.
   * @param {string} name The name of the node.
   * @param {AsciiTokens} tokens The token stream.
   * @returns {FbxNode} The fully constructed node.
   */
  private static parseAsciiNode(name: string, tokens: AsciiTokens): FbxNode {
    const props: FbxProp[] = [];
    let children: FbxNode[] = [];
    let expectValue = true;
    for (;;) {
      const t = tokens.peek();
      if (!t || t.kind === 'key' || t.kind === '}') break;
      if (t.kind === ',') { tokens.next(); expectValue = true; continue; }
      if (t.kind === '{') { tokens.next(); children = FbxReader.parseAsciiNodes(tokens, true); break; }
      if (!expectValue) break; // a value on the next line without a comma: a new node starts
      tokens.next();
      expectValue = false;
      if (t.kind === 'count') {
        props.push(FbxReader.parseAsciiArray(name, Number(t.value), tokens));
        break;
      }
      props.push(t.kind === 'number' ? Number(t.value) : t.value);
    }
    if (name === 'Content') {
      // Embedded file: several quoted base64 strings, each encoded on its own.
      const parts = props.filter((p): p is string => typeof p === 'string' && p.length > 0).map(FbxReader.decodeBase64);
      const bytes = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
      let offset = 0;
      for (const part of parts) { bytes.set(part, offset); offset += part.length; }
      return { name, props: bytes.length ? [bytes] : [], children };
    }
    return { name, props, children };
  }

  /**
   * Parses an array definition from the token stream.
   * @param {string} name The name of the array (used to determine type).
   * @param {number} count The expected number of elements.
   * @param {AsciiTokens} tokens The token stream.
   * @returns {FbxProp} The constructed typed array.
   */
  private static parseAsciiArray(name: string, count: number, tokens: AsciiTokens): FbxProp {
    const out = INT_ARRAYS.test(name) ? new Int32Array(count) : new Float64Array(count);
    if (tokens.peek()?.kind !== '{') return out;
    tokens.next();
    let k = 0;
    for (;;) {
      const t = tokens.next();
      if (!t || t.kind === '}') break;
      if (t.kind === 'number' && k < count) out[k++] = Number(t.value);
    }
    return out;
  }

  /**
   * Decodes a base64 string into a Uint8Array.
   * @param {string} base64 The base64 encoded string.
   * @returns {Uint8Array} The decoded byte array.
   */
  private static decodeBase64(base64: string): Uint8Array {
    const binary = atob(base64.replace(/[^A-Za-z0-9+/=]/g, ''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
}

/**
 * Represents an array that was compressed (e.g., with zlib) and needs to be inflated later.
 * @interface PendingArray
 */
interface PendingArray {
  props: FbxProp[];
  index: number;
  type: string;
  length: number;
  bytes: Uint8Array;
}

/**
 * Handles the parsing of binary FBX data structure.
 * @class Reader
 */
class Reader {
  private readonly view: DataView;
  private readonly bytes: Uint8Array;
  private readonly text = new TextDecoder('utf-8');
  readonly pending: PendingArray[] = [];

  /**
   * @param {ArrayBuffer} buffer The raw buffer data.
   * @param {boolean} wide Whether to use 64-bit (wide) data types.
   */
  constructor(buffer: ArrayBuffer, private readonly wide: boolean) {
    this.view = new DataView(buffer);
    this.bytes = new Uint8Array(buffer);
  }

  /**
   * Recursively reads the node structure from a specified range within the buffer.
   * @param {number} start The starting byte offset for reading nodes.
   * @param {number} end The ending byte offset (exclusive) for reading nodes.
   * @returns {FbxNode[]} An array of nodes found in the specified range.
   */
  readNodes(start: number, end: number): FbxNode[] {
    const nodes: FbxNode[] = [];
    let p = start;
    const headerSize = this.wide ? 25 : 13;
    while (p + headerSize <= end) {
      const endOffset = this.wide ? Number(this.view.getBigUint64(p, true)) : this.view.getUint32(p, true);
      const propCount = this.wide ? Number(this.view.getBigUint64(p + 8, true)) : this.view.getUint32(p + 4, true);
      const propBytes = this.wide ? Number(this.view.getBigUint64(p + 16, true)) : this.view.getUint32(p + 8, true);
      const nameLength = this.bytes[p + headerSize - 1];
      if (endOffset === 0) break; // the null record that closes a list
      const nameStart = p + headerSize;
      const name = this.text.decode(this.bytes.subarray(nameStart, nameStart + nameLength));
      const propsStart = nameStart + nameLength;
      const props = this.readProps(propsStart, propCount);
      const childrenStart = propsStart + propBytes;
      const children = childrenStart < endOffset ? this.readNodes(childrenStart, endOffset) : [];
      nodes.push({ name, props, children });
      p = endOffset;
    }
    return nodes;
  }

  /**
   * Reads the properties associated with a node.
   * @param {number} start The starting byte offset for properties.
   * @param {number} count The number of properties to read.
   * @returns {FbxProp[]} An array of parsed properties.
   */
  private readProps(start: number, count: number): FbxProp[] {
    const props: FbxProp[] = [];
    const v = this.view;
    let p = start;
    for (let i = 0; i < count; i++) {
      const type = String.fromCharCode(this.bytes[p++]);
      switch (type) {
        case 'Y': props.push(v.getInt16(p, true)); p += 2; break;
        case 'C': props.push(this.bytes[p] !== 0); p += 1; break;
        case 'I': props.push(v.getInt32(p, true)); p += 4; break;
        case 'F': props.push(v.getFloat32(p, true)); p += 4; break;
        case 'D': props.push(v.getFloat64(p, true)); p += 8; break;
        case 'L': props.push(Number(v.getBigInt64(p, true))); p += 8; break;
        case 'S':
        case 'R': {
          const length = v.getUint32(p, true);
          const data = this.bytes.subarray(p + 4, p + 4 + length);
          props.push(type === 'S' ? this.text.decode(data) : data.slice());
          p += 4 + length;
          break;
        }
        case 'f': case 'd': case 'l': case 'i': case 'b': {
          const length = v.getUint32(p, true);
          const encoding = v.getUint32(p + 4, true);
          const byteLength = v.getUint32(p + 8, true);
          const data = this.bytes.subarray(p + 12, p + 12 + byteLength);
          p += 12 + byteLength;
          if (encoding === 1) {
            props.push(new Uint8Array(0)); // filled by inflateInto
            this.pending.push({ props, index: props.length - 1, type, length, bytes: data.slice() });
          } else {
            props.push(FbxReader.decodeArray(type, data.slice(), length));
          }
          break;
        }
        default:
          throw new Error(`Unknown FBX property type '${type}' at byte ${p - 1}.`);
      }
    }
    return props;
  }
}

// --- ASCII FBX ------------------------------------------------------------------

/** Regular expression to identify array names that should be read as Int32Array (indices). */
const INT_ARRAYS = /(Index|Indexes|Indices)$/;

/**
 * Represents a token parsed from the ASCII FBX text stream.
 * @typedef {object} AsciiToken
 * @property {'key' | 'string' | 'number' | 'word' | 'count' | '{' | '}' | ','} kind The type of the token.
 * @property {string} value The string value associated with the token.
 */
type AsciiToken = { kind: 'key' | 'string' | 'number' | 'word' | 'count' | '{' | '}' | ','; value: string };

/**
 * A tokenizer responsible for breaking down the raw ASCII FBX text into discrete tokens.
 * @class AsciiTokens
 */
class AsciiTokens {
  private i = 0;
  private peeked: AsciiToken | null = null;
  /**
   * @param {string} s The source string to tokenize.
   */
  constructor(private readonly s: string) {}

  /**
   * Returns the next token without advancing the internal pointer.
   * @returns {AsciiToken | null} The next token, or null if the end of the stream is reached.
   */
  peek(): AsciiToken | null {
    if (!this.peeked) this.peeked = this.read();
    return this.peeked;
  }

  /**
   * Consumes the current peeked token and returns it.
   * @returns {AsciiToken | null} The consumed token, or null.
   */
  next(): AsciiToken | null {
    const t = this.peek();
    this.peeked = null;
    return t;
  }

  /**
   * Reads the next token from the source string, skipping whitespace and comments.
   * @returns {AsciiToken | null} The newly read token, or null if the end of the stream is reached.
   */
  private read(): AsciiToken | null {
    const s = this.s;
    for (;;) {
      while (this.i < s.length && s.charCodeAt(this.i) <= 32) this.i++;
      if (this.i >= s.length) return null;
      if (s[this.i] !== ';') break;
      while (this.i < s.length && s[this.i] !== '\n') this.i++; // comment
    }
    const c = s[this.i];
    if (c === '{' || c === '}' || c === ',') { this.i++; return { kind: c, value: c }; }
    if (c === '"') {
      const end = s.indexOf('"', this.i + 1);
      const value = s.slice(this.i + 1, end < 0 ? s.length : end).replace(/&quot;/g, '"');
      this.i = end < 0 ? s.length : end + 1;
      return { kind: 'string', value };
    }
    if (c === '*') {
      let j = this.i + 1;
      while (j < s.length && /[0-9]/.test(s[j])) j++;
      const value = s.slice(this.i + 1, j);
      this.i = j;
      return { kind: 'count', value };
    }
    let j = this.i;
    while (j < s.length && /[^\s,{}":;]/.test(s[j])) j++;
    if (j === this.i) j++; // a stray character: skip it as a word
    const value = s.slice(this.i, j);
    this.i = j;
    if (s[j] === ':') { this.i++; return { kind: 'key', value }; }
    return { kind: /^[-+]?(\d|\.\d)/.test(value) ? 'number' : 'word', value };
  }
}

