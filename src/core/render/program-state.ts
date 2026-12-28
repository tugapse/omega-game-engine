// What is known of a linked GL program: where its uniforms and attributes are,
// and the values its uniforms last got. Asking the driver for a location by
// name on every draw, and sending values it already has, costs more CPU than
// the draws themselves. Uniform values belong to the program, so every shader
// sharing it shares this too.

type UniformValue = number | ArrayLike<number>;

/** How a uniform is sent: a float, an integer, vectors (arrays of them, for the longest) and matrices. */
export type UniformKind = 'float' | 'int' | 'vec2' | 'vec3' | 'vec4' | 'mat3' | 'mat4';

const states = new WeakMap<WebGLProgram, ProgramState>();

/** The locations and last uniform values of one linked program. */
export class ProgramState {
  private readonly uniforms = new Map<string, WebGLUniformLocation | null>();
  private readonly attributes = new Map<string, number>();
  private readonly values = new Map<string, number | Float32Array>();
  private readonly kinds = new Map<string, UniformKind>();
  /** Who set the uniforms last, of those who share the program and may leave some of them out (see `claim`). */
  private user: object | null = null;

  private constructor(private readonly gl: WebGL2RenderingContext, private readonly program: WebGLProgram) {}

  /**
   * The state of a program, the same object every time.
   * @param gl The context the program belongs to.
   * @param program A linked program (linking it again needs a new program object).
   */
  static of(gl: WebGL2RenderingContext, program: WebGLProgram): ProgramState {
    let state = states.get(program);
    if (!state) states.set(program, (state = new ProgramState(gl, program)));
    return state;
  }

  /**
   * Where a uniform is, or null when the program does not use it.
   * @param name The uniform's name.
   */
  uniform(name: string): WebGLUniformLocation | null {
    let location = this.uniforms.get(name);
    if (location === undefined) this.uniforms.set(name, (location = this.gl.getUniformLocation(this.program, name)));
    return location;
  }

  /**
   * Where an attribute is, or -1 when the program does not use it.
   * @param name The attribute's name.
   */
  attribute(name: string): number {
    let location = this.attributes.get(name);
    if (location === undefined) this.attributes.set(name, (location = this.gl.getAttribLocation(this.program, name)));
    return location;
  }

  /**
   * Remembers a uniform's value and tells whether it has to be sent: false when
   * the program already has it. A uniform asked about here must always be set
   * through here, or the remembered value goes stale.
   * @param name The uniform's name.
   * @param value The value about to be sent.
   */
  changes(name: string, value: UniformValue): boolean {
    const last = this.values.get(name);
    if (typeof value === 'number') {
      if (last === value) return false;
      this.values.set(name, value);
      return true;
    }
    if (last instanceof Float32Array && last.length === value.length) {
      let i = 0;
      while (i < last.length && last[i] === Math.fround(value[i])) i++;
      if (i === last.length) return false;
      last.set(value);
      return true;
    }
    this.values.set(name, Float32Array.from(value));
    return true;
  }

  /**
   * Sends a uniform's value, when the program has it and not that value already.
   * @param name The uniform's name.
   * @param kind What it is.
   * @param value Its value.
   * @param use Puts the program in use; called only when there is something to send.
   */
  send(name: string, kind: UniformKind, value: UniformValue, use: () => void): void {
    const location = this.uniform(name);
    if (location === null || !this.changes(name, value)) return;
    this.kinds.set(name, kind);
    use();
    this.upload(location, kind, value);
  }

  private upload(location: WebGLUniformLocation, kind: UniformKind, value: UniformValue): void {
    const gl = this.gl, list = value as Float32Array;
    switch (kind) {
      case 'float': return gl.uniform1f(location, value as number);
      case 'int': return gl.uniform1i(location, value as number);
      case 'vec2': return gl.uniform2fv(location, list);
      case 'vec3': return gl.uniform3fv(location, list);
      case 'vec4': return gl.uniform4fv(location, list);
      case 'mat3': return gl.uniformMatrix3fv(location, false, list);
      case 'mat4': return gl.uniformMatrix4fv(location, false, list);
    }
  }

  /**
   * One of those who share the program is about to draw. The uniforms that it never set, and another did, go back
   * to zero: what they would be in a program of its own.
   * @param user Who draws.
   * @param own The names of the uniforms it has set so far.
   * @param use Puts the program in use; called only when there is something to send.
   */
  claim(user: object, own: UniformNames, use: () => void): void {
    if (this.user === user) return;
    this.user = user;
    for (const name of own.missingFrom(this.kinds)) {
      const last = this.values.get(name)!;
      this.send(name, this.kinds.get(name)!, typeof last === 'number' ? 0 : new Float32Array(last.length), use);
    }
  }
}

/** The uniforms that one shader has set. */
export class UniformNames {
  private readonly names = new Set<string>();
  private missing: string[] = [];
  private known = -1;

  add(name: string): void {
    if (this.names.has(name)) return;
    this.names.add(name);
    this.known = -1;
  }

  /** Those of a program that are not here; worked out again only when either has more. */
  missingFrom(kinds: ReadonlyMap<string, unknown>): readonly string[] {
    if (this.known !== kinds.size) {
      this.known = kinds.size;
      this.missing = [...kinds.keys()].filter((name) => !this.names.has(name));
    }
    return this.missing;
  }

  /** For another program. */
  clear(): void {
    this.names.clear();
    this.known = -1;
  }
}
