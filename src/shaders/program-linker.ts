import type { ShaderStages } from './shader-code';

/** Uniform blocks every shader shares, filled once per frame by the pipeline, and their binding points. */
const BLOCKS: readonly (readonly [string, number])[] = [['CameraBlock', 0], ['LightsBlock', 1], ['ShadowsBlock', 2]];

/** Compiles and links programs, and says what is wrong with those that fail. */
export class ProgramLinker {
  /**
   * @param code Both stages.
   * @param uris Where they came from, for the errors.
   * @returns The program, or null when it does not compile or link (the reason is in the console).
   */
  static link(gl: WebGL2RenderingContext, code: ShaderStages, uris: ShaderStages): WebGLProgram | null {
    const vertex = ProgramLinker.compile(gl, gl.VERTEX_SHADER, code.vertex, uris.vertex);
    const fragment = ProgramLinker.compile(gl, gl.FRAGMENT_SHADER, code.fragment, uris.fragment);
    const program = vertex && fragment ? ProgramLinker.join(gl, vertex, fragment, uris) : null;
    // The program keeps what it needs of them.
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    return program;
  }

  private static join(gl: WebGL2RenderingContext, vertex: WebGLShader, fragment: WebGLShader, uris: ShaderStages): WebGLProgram | null {
    const program = gl.createProgram();
    if (!program) return null;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(`[Shader Link Error] ${uris.vertex} with ${uris.fragment}:\n${gl.getProgramInfoLog(program)}`);
      gl.deleteProgram(program);
      return null;
    }
    for (const [name, binding] of BLOCKS) {
      const block = gl.getUniformBlockIndex(program, name);
      if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(program, block, binding);
    }
    return program;
  }

  private static compile(gl: WebGL2RenderingContext, type: number, source: string, uri: string): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    const lines = source.split('\n');
    console.error(`[Shader Compilation Error] ${type === gl.VERTEX_SHADER ? 'Vertex' : 'Fragment'} Shader failed: ${uri}`);
    console.error(`Info Log:\n${gl.getShaderInfoLog(shader)}`);
    console.error(`Source Preview:\n${lines.slice(0, 15).join('\n')}${lines.length > 15 ? '\n...' : ''}`);
    gl.deleteShader(shader);
    return null;
  }
}
