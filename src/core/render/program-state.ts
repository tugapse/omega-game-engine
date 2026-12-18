// What is known of a linked GL program: where its uniforms and attributes are,
// and the values its uniforms last got. Asking the driver for a location by
// name on every draw, and sending values it already has, costs more CPU than
// the draws themselves. Uniform values belong to the program, so every shader
// sharing it shares this too.

type UniformValue = number | ArrayLike<number>;

const states = new WeakMap<WebGLProgram, ProgramState>();

/** The locations and last uniform values of one linked program. */
export class ProgramState {
  private readonly uniforms = new Map<string, WebGLUniformLocation | null>();
  private readonly attributes = new Map<string, number>();
  private readonly values = new Map<string, number | Float32Array>();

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
}
