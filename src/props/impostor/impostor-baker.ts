// Makes a prop's impostor when it is first needed: photographs each variant from
// several sides and from above into an atlas (colours and normals), for the
// planes that replace its meshes far away. Nothing is stored in the prop's
// file, so props baked before have one too.
import { Color } from '../../core/color';
import { PackedMeshData } from '../../core/packed-mesh';
import { FallbackTextures } from '../../core/render/fallback-textures';
import { FullscreenProgram } from '../../core/render/fullscreen-program';
import { LitMaterial } from '../../materials/lit-material';
import { ShaderSources } from '../../shaders/shader-sources';
import { Texture } from '../../textures/texture';
import type { PropSet } from '../prop-set';
import { IMPOSTOR_VIEWS, ImpostorPlanes } from './impostor-planes';
import { GlStateGuard } from './gl-state-guard';

/** What stands in for a prop far away. */
export interface PropImpostor {
  /** The distance (m) from which it replaces the meshes, dissolving until `end`. */
  start: number;
  end: number;
  /** Its planes, by variant. */
  meshes: PackedMeshData[];
  /** The photographs: colours as main texture, the prop's own normals as normal map. */
  material: LitMaterial;
}

/** Texels with less alpha are not drawn. */
export const IMPOSTOR_CUTOFF = 0.4;

/** A photograph's side in the atlas (texels), and how many times bigger it is taken (a power of two). */
const CELL = 192, OVERSIZE = 4;

/** The mip levels of the atlas: in smaller ones the photographs would run into each other. */
const LAST_MIP = 4;

/** Simpler meshes are drawn as they are. */
const MIN_TRIANGLES = 24;

/** How far past the start the dissolve ends. */
const FADE = 0.15;

/** A photograph's texture, already on the GPU. */
class BakedTexture extends Texture {
  /**
   * Creates a BakedTexture wrapper around an existing WebGLTexture.
   * @param gl The WebGL2RenderingContext.
   * @param texture The underlying WebGLTexture.
   * @param name The name to assign to the texture.
   */
  constructor(gl: WebGL2RenderingContext, texture: WebGLTexture, name: string) {
    super(gl, name);
    this._glTexture = texture;
    this.isLoaded = true;
  }
}

/** Takes the photographs. */
export class ImpostorBaker {
  /**
   * A prop's impostor, made the first time it is asked for. Not while drawing.
   * @param gl The context.
   * @param set The prop, its textures loaded.
   * @returns Null when it has none: its meshes are drawn at every distance.
   */
  static of(gl: WebGL2RenderingContext, set: PropSet): PropImpostor | null {
    if (set.impostor !== undefined) return set.impostor;
    try {
      return (set.impostor = ImpostorBaker.bake(gl, set));
    } catch (error) {
      console.warn(`Prop ${set.uri}: no impostor could be made; its meshes are drawn at every distance.`, error);
      return (set.impostor = null);
    }
  }

  /**
   * A prop's impostor, or null when it needs none: it has no levels of detail
   * (nothing says from where it is far), or its meshes are simple already.
   * @param gl The context.
   * @param set The prop, its textures loaded.
   * @returns The calculated PropImpostor, or null if baking is skipped.
   */
  static bake(gl: WebGL2RenderingContext, set: PropSet): PropImpostor | null {
    const start = set.header.lod[0];
    if (!start || !set.lods.length || !set.lods.every((levels) => levels[0])) return null;
    const coarsest = set.lods[0].filter(Boolean).pop()!;
    if (coarsest.packedIndices.length / 3 < MIN_TRIANGLES) return null;
    const guard = new GlStateGuard(gl);
    try {
      const atlas = ImpostorBaker.photograph(gl, set);
      if (!atlas) return null;
      const material = new LitMaterial();
      material.color = new Color(1, 1, 1, 1);
      material.specularStrength = set.material.specularStrength;
      material.roughness = set.material.roughness;
      material.mainTex = new BakedTexture(gl, atlas.color, `${set.uri}#impostor`);
      material.normalTex = new BakedTexture(gl, atlas.normal, `${set.uri}#impostor-normal`);
      const meshes = set.lods.map((levels, row) => ImpostorPlanes.mesh(ImpostorPlanes.frame(levels[0]), row, set.lods.length));
      return { start, end: start * (1 + FADE), meshes, material };
    } finally {
      guard.restore();
    }
  }

  /**
   * Takes the photographs for the impostor atlas.
   * @param gl The WebGL2RenderingContext.
   * @param set The prop set containing mesh and texture data.
   * @returns An object containing the color and normal WebGLTextures of the atlas, or null if setup fails.
   */
  private static photograph(gl: WebGL2RenderingContext, set: PropSet): { color: WebGLTexture; normal: WebGLTexture } | null {
    const rows = set.lods.length, size = CELL * OVERSIZE;
    const levels = Math.floor(Math.log2(size)) + 1;
    const photo = [ImpostorBaker.texture(gl, size, size, levels), ImpostorBaker.texture(gl, size, size, levels)];
    const atlas = [0, 1].map(() => ImpostorBaker.texture(gl, CELL * IMPOSTOR_VIEWS, CELL * rows, LAST_MIP + 1));
    const depth = gl.createRenderbuffer(), camera = gl.createFramebuffer(), target = gl.createFramebuffer();
    const bake = new FullscreenProgram(gl, ShaderSources.frag.impostor_bake, ShaderSources.vertex.impostor_bake);
    const resolve = new FullscreenProgram(gl, ShaderSources.frag.impostor_resolve);
    const vao = gl.createVertexArray(), vertices = gl.createBuffer(), indices = gl.createBuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, size, size);
    gl.bindFramebuffer(gl.FRAMEBUFFER, camera);
    photo.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    for (let row = 0; complete && row < rows; row++) {
      const mesh = set.lods[row][0], frame = ImpostorPlanes.frame(mesh);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.packedVertices as Float32Array<ArrayBuffer>, gl.STREAM_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.packedIndices as Uint16Array<ArrayBuffer>, gl.STREAM_DRAW);
      ImpostorBaker.point(gl, bake, mesh);
      for (let view = 0; view < IMPOSTOR_VIEWS; view++) {
        ImpostorBaker.take(gl, bake, camera, vao, set, mesh, ImpostorPlanes.matrix(frame, view) as Float32Array);
        photo.forEach((t, i) => {
          gl.bindTexture(gl.TEXTURE_2D, t);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.bindFramebuffer(gl.FRAMEBUFFER, target);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, atlas[i], 0);
          gl.viewport(view * CELL, row * CELL, CELL, CELL);
          gl.disable(gl.DEPTH_TEST);
          resolve.use();
          resolve.bindTexture('u_photo', t, 0);
          gl.uniform1f(resolve.uniform('u_level'), Math.log2(OVERSIZE));
          gl.uniform1f(resolve.uniform('u_lastLevel'), levels - 1);
          resolve.draw();
        });
      }
    }
    for (const t of atlas) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    for (const t of photo) gl.deleteTexture(t);
    for (const f of [camera, target]) gl.deleteFramebuffer(f);
    for (const b of [vertices, indices]) gl.deleteBuffer(b);
    gl.deleteRenderbuffer(depth);
    gl.deleteVertexArray(vao);
    bake.dispose();
    resolve.dispose();
    if (complete) return { color: atlas[0], normal: atlas[1] };
    for (const t of atlas) gl.deleteTexture(t);
    return null;
  }

  /**
   * One photograph, into the camera's framebuffer.
   * @param gl The WebGL2RenderingContext.
   * @param bake The fullscreen program used for baking.
   * @param camera The framebuffer to render into (the camera view).
   * @param vao The vertex array object containing mesh data.
   * @param set The prop set containing texture and configuration data.
   * @param mesh The packed mesh data for the current LOD.
   * @param matrix The view matrix for the current camera angle.
   */
  private static take(gl: WebGL2RenderingContext, bake: FullscreenProgram, camera: WebGLFramebuffer | null, vao: WebGLVertexArrayObject | null, set: PropSet, mesh: PackedMeshData, matrix: Float32Array): void {
    const size = CELL * OVERSIZE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, camera);
    gl.viewport(0, 0, size, size);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    bake.use();
    gl.uniformMatrix4fv(bake.uniform('u_view'), false, matrix);
    const texture = set.texture?.glTexture ?? null;
    bake.bindTexture('u_mainTex', texture ?? FallbackTextures.get(gl, 'white'), 0);
    gl.uniform1f(bake.uniform('u_textured'), texture ? 1 : 0);
    gl.uniform1f(bake.uniform('u_alphaCutoff'), set.header.alphaCutoff ?? 0);
    gl.bindVertexArray(vao);
    gl.drawElements(gl.TRIANGLES, mesh.packedIndices.length, mesh.packedIndices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
  }

  /**
   * Points the bake program's attributes at the prop's interleaved vertices.
   * @param gl The WebGL2RenderingContext.
   * @param bake The fullscreen program.
   * @param mesh The packed mesh data.
   */
  private static point(gl: WebGL2RenderingContext, bake: FullscreenProgram, mesh: PackedMeshData): void {
    const l = mesh.layout;
    for (const [name, size, at] of [['a_position', 3, l.position], ['a_normal', 3, l.normal], ['a_uv', 2, l.uv], ['a_extra', 4, l.extra]] as const) {
      const location = gl.getAttribLocation(bake.program, name);
      if (location < 0) continue;
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, l.floats * 4, at * 4);
    }
  }

  /**
   * Creates a new WebGLTexture object configured for storage.
   * @param gl The WebGL2RenderingContext.
   * @param width The width of the texture.
   * @param height The height of the texture.
   * @param levels The number of mipmap levels.
   * @returns The created WebGLTexture.
   */
  private static texture(gl: WebGL2RenderingContext, width: number, height: number, levels: number): WebGLTexture {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
}