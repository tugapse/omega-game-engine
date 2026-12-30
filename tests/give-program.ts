import type { Shader } from '../src';
import { UniformNames } from '../src/core/render/program-state';
import { ShaderVariant } from '../src';

/** Gives a shader a program that was never compiled, for a variant. */
export function giveProgram(shader: Shader, variant = ShaderVariant.plain, program: WebGLProgram = {}): WebGLProgram {
  const slot = { program, shared: true, uniforms: new UniformNames(), building: null, again: false };
  const programs = (shader as any).programs;
  programs.slots.set(variant, slot);
  programs._current = slot;
  return program;
}
