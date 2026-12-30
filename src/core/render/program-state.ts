// What is known of a linked GL program: where its uniforms and attributes are,
// and the values its uniforms last got. Asking the driver for a location by
// name on every draw, and sending values it already has, costs more CPU than
// the draws themselves. Uniform values belong to the program, so every shader
// sharing it shares this too.

type UniformValue = number | ArrayLike<number>;

/** How a uniform is sent: a float, an integer, vectors (arrays of them, for the longest) and matrices. */
export type UniformKind = 'float' | 'int' | 'vec2' | 'vec3' | 'vec4' | 'mat3' | 'mat4';

/** What is known of one uniform. */
interface Uniform {
  /** Undefined: not asked for yet; null: the program does not use it. */
  location: WebGLUniformLocation | null | undefined;
  /** What it got last. */
  value: number | Float32Array | undefined;
  /** Of the scene (`sendCommon`), not of who draws. */
  common?: boolean;
}

/** What the scene's uniforms in a program were sent for: the view, and what else they depend on. */
type Common = readonly [view: number, scene: object, way: boolean];

const states = new WeakMap<WebGLProgram, ProgramState>();

/** The locations and last uniform values of one linked program. */
export class ProgramState {
  private readonly uniforms = new Map<string, Uniform>();
  private readonly attributes = new Map<string, number>();
  private readonly kinds = new Map<string, UniformKind>();
  private common: Common | null = null;
  /** Who set the uniforms last, of those who share the program and may leave some of them out (see `claim`). */
  private user: object | null = null;

  /** Whether this is who set the uniforms last. */
  isUsedBy(user: object): boolean {
    return this.user === user;
  }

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
    return this.locate(name, this.known(name));
  }

  private known(name: string): Uniform {
    let uniform = this.uniforms.get(name);
    if (!uniform) this.uniforms.set(name, (uniform = { location: undefined, value: undefined }));
    return uniform;
  }

  private locate(name: string, uniform: Uniform): WebGLUniformLocation | null {
    if (uniform.location === undefined) uniform.location = this.gl.getUniformLocation(this.program, name);
    return uniform.location;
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
    return ProgramState.keep(this.known(name), value);
  }

  private static keep(uniform: Uniform, value: UniformValue): boolean {
    const last = uniform.value;
    if (typeof value === 'number') {
      if (last === value) return false;
      uniform.value = value;
      return true;
    }
    if (last instanceof Float32Array && last.length === value.length) {
      let i = 0;
      while (i < last.length && last[i] === Math.fround(value[i])) i++;
      if (i === last.length) return false;
      last.set(value);
      return true;
    }
    uniform.value = Float32Array.from(value);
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
    const uniform = this.known(name), location = this.locate(name, uniform);
    if (location === null || !ProgramState.keep(uniform, value)) return;
    // Someone who draws has a value of their own for it: the next one needs the scene's again.
    if (uniform.common) this.common = null;
    this.kinds.set(name, kind);
    use();
    this.upload(location, kind, value);
  }

  /**
   * Whether the program has the scene's uniforms for this already; from now on it counts as having them.
   * @param view A number for each view that is drawn; 0 when what is drawn is in none: never.
   */
  hasCommon(view: number, scene: object, way: boolean): boolean {
    const last = this.common;
    if (view && last && last[0] === view && last[1] === scene && last[2] === way) return true;
    this.common = view ? [view, scene, way] : null;
    return false;
  }

  /** Sends a uniform that is the same for everything drawn in a view: those who share the program all keep it (see `claim`). */
  sendCommon(name: string, kind: UniformKind, value: UniformValue, use: () => void): void {
    const uniform = this.known(name), location = this.locate(name, uniform);
    if (location === null) return;
    uniform.common = true;
    if (!ProgramState.keep(uniform, value)) return;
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
      const last = this.known(name).value!;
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
