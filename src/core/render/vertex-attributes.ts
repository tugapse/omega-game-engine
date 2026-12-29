import { ShaderUniformsEnum } from '../../enums/shader-uniforms.enum';
import type { MeshBuffers } from './mesh-buffers';
import { ProgramState } from './program-state';

/** Points a program's attributes at the buffers of a mesh. */
export class VertexAttributes {
  /** Every attribute the program has, and the indices. */
  static bind(gl: WebGL2RenderingContext, program: WebGLProgram, b: MeshBuffers): void {
    const l = b.interleaved, stride = l?.stride ?? 0;
    const floats = (name: string, buffer: WebGLBuffer | null | undefined, size: number, stride = 0, offset = 0) =>
      VertexAttributes.floats(gl, program, name, buffer, size, stride, offset);
    floats(ShaderUniformsEnum.A_POSITION, b.position, 3, stride, l?.position);
    floats(ShaderUniformsEnum.A_NORMAL, b.normal, 3, stride, l?.normal);
    floats(ShaderUniformsEnum.A_UV, b.uv, 2, stride, l?.uv);
    floats(ShaderUniformsEnum.A_TANGENT, b.tangent, 3);
    floats(ShaderUniformsEnum.A_BITANGENT, b.bitangent, 3);
    floats(ShaderUniformsEnum.A_COLOR, b.color, 4);
    floats(ShaderUniformsEnum.A_UV2, b.uv2, 2);
    floats(ShaderUniformsEnum.A_EXTRA, l && l.extra >= 0 ? b.position : null, 4, stride, l?.extra);
    VertexAttributes.bindSkin(gl, program, b);
    if (b.indices) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.indices);
  }

  /** The joints and weights of a skinned mesh; turned off for one that is not. */
  static bindSkin(gl: WebGL2RenderingContext, program: WebGLProgram, b: MeshBuffers): void {
    const joints = ProgramState.of(gl, program).attribute(ShaderUniformsEnum.A_JOINTS);
    if (joints !== -1) {
      if (b.joints) {
        gl.bindBuffer(gl.ARRAY_BUFFER, b.joints);
        gl.vertexAttribIPointer(joints, 4, gl.UNSIGNED_SHORT, 0, 0);
        gl.enableVertexAttribArray(joints);
      } else gl.disableVertexAttribArray(joints);
    }
    VertexAttributes.floats(gl, program, ShaderUniformsEnum.A_WEIGHTS, b.weights, 4, 0, 0);
  }

  private static floats(
    gl: WebGL2RenderingContext, program: WebGLProgram, name: string, buffer: WebGLBuffer | null | undefined, size: number, stride: number, offset: number,
  ): void {
    const location = ProgramState.of(gl, program).attribute(name);
    if (location === -1) return;
    if (!buffer) {
      gl.disableVertexAttribArray(location);
      return;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset);
    gl.enableVertexAttribArray(location);
  }
}
