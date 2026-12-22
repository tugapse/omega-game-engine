// What is known of a linked GL program: where its uniforms and attributes are,
// and the values its uniforms last got. Asking the driver for a location by
// name on every draw, and sending values it already has, costs more CPU than
// the draws themselves. Uniform values belong to the program, so every shader
// sharing it shares this too.

/**
 * @typedef {number | ArrayLike<number>} UniformValue
 */
type UniformValue = number | ArrayLike<number>;


/**
 * Stores the state information for linked WebGL programs, keyed by the program object.
 * This map prevents redundant lookups of uniform and attribute locations.
 * @type {WeakMap<WebGLProgram, ProgramState>}
 */
const states = new WeakMap<WebGLProgram, ProgramState>();

/**
 * The state of a program, tracking uniform locations, attribute locations, and the last set values.
 * This class ensures that uniform and attribute lookups are performed only once per program.
 */
export class ProgramState {
  private readonly uniforms = new Map<string, WebGLUniformLocation | null>();
  private readonly attributes = new Map<string, number>();
  private readonly values = new Map<string, number | Float32Array>();

  /**
   * @private
   * @param {WebGL2RenderingContext} gl The rendering context associated with the program.
   * @param {WebGLProgram} program The linked shader program.
   */
  private constructor(private readonly gl: WebGL2RenderingContext, private readonly program: WebGLProgram) {}

  /**
   * Retrieves or creates the ProgramState instance for a given program.
   * This static method ensures that a single state object is shared across all uses of the same program.
   * @param {WebGL2RenderingContext} gl The context the program belongs to.
   * @param {WebGLProgram} program A linked program.
   * @returns {ProgramState} The shared state object for the program.
   */
  static of(gl: WebGL2RenderingContext, program: WebGLProgram): ProgramState {
    let state = states.get(program);
    if (!state) states.set(program, (state = new ProgramState(gl, program)));
    return state;
  }

  /**
   * Retrieves the location of a uniform within the program.
   * If the location has not been queried before, it queries it from the GL context and caches the result.
   * @param {string} name The uniform's name.
   * @returns {WebGLUniformLocation | null} The location handle, or null if the program does not use the uniform.
   */
  uniform(name: string): WebGLUniformLocation | null {
    let location = this.uniforms.get(name);
    if (location === undefined) this.uniforms.set(name, (location = this.gl.getUniformLocation(this.program, name)));
    return location;
  }

  /**
   * Retrieves the location of an attribute within the program.
   * If the location has not been queried before, it queries it from the GL context and caches the result.
   * @param {string} name The attribute's name.
   * @returns {number} The attribute location index, or -1 if the program does not use the attribute.
   */
  attribute(name: string): number {
    let location = this.attributes.get(name);
    if (location === undefined) this.attributes.set(name, (location = this.gl.getAttribLocation(this.program, name)));
    return location;
  }

  /**
   * Records a uniform's value and determines if it needs to be sent to the GPU.
   * If the value is identical to the last recorded value, this method returns false, avoiding unnecessary CPU/driver overhead.
   * Note: The value must always be set through this method to maintain state consistency.
   * @param {string} name The uniform's name.
   * @param {UniformValue} value The value about to be sent.
   * @returns {boolean} True if the value has changed and needs to be sent, false otherwise.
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