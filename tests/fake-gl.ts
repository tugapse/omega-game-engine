/** A WebGL2 stand-in for tests: records buffer uploads and attribute pointers, draws nothing. */
export interface FakeGl {
  gl: WebGL2RenderingContext;
  /** Buffers created, and the bytes last uploaded to each. */
  created: object[];
  deleted: object[];
  uploads: { target: number; bytes: number }[];
  /** vertexAttribPointer calls: location, size, stride, offset. */
  pointers: { location: number; size: number; stride: number; offset: number }[];
  /** The attribute names the fake program has, in location order. */
  attributes: string[];
}

/**
 * A fake context whose program has the given attributes.
 * @param attributes Attribute names; their index is their location.
 */
export function fakeGl(attributes: string[] = ['a_position', 'a_normal', 'a_uv', 'a_extra']): FakeGl {
  const f: FakeGl = { gl: null as never, created: [], deleted: [], uploads: [], pointers: [], attributes };
  const gl: Record<string, unknown> = {
    ARRAY_BUFFER: 34962, ELEMENT_ARRAY_BUFFER: 34963, STATIC_DRAW: 35044, DYNAMIC_DRAW: 35048, FLOAT: 5126,
    UNSIGNED_SHORT: 5123, UNSIGNED_INT: 5125, TRIANGLES: 4,
    createBuffer: () => { const b = { id: f.created.length }; f.created.push(b); return b; },
    deleteBuffer: (b: object) => f.deleted.push(b),
    bindBuffer: () => {},
    bufferData: (target: number, data: ArrayBufferView) => f.uploads.push({ target, bytes: data.byteLength }),
    getAttribLocation: (_p: unknown, name: string) => f.attributes.indexOf(name),
    vertexAttribPointer: (location: number, size: number, _t: number, _n: boolean, stride: number, offset: number) => f.pointers.push({ location, size, stride, offset }),
    vertexAttribIPointer: () => {},
    enableVertexAttribArray: () => {},
    disableVertexAttribArray: () => {},
    deleteProgram: () => {},
    // No shaders: a program asked for never gets ready.
    createShader: () => null,
    enable: () => {}, disable: () => {}, depthFunc: () => {}, blendFunc: () => {}, blendFuncSeparate: () => {}, cullFace: () => {}, depthMask: () => {}, frontFace: () => {},
  };
  f.gl = gl as unknown as WebGL2RenderingContext;
  return f;
}
