// Clouds with a volume. Going through them for every pixel of every frame
// costs too much: they are drawn over the whole sky into a picture of their
// own, a strip a frame, and the sky shows the last two, one going into the
// other, moved to where the wind and the camera have them by now. What it
// costs does not depend on the size of the screen.
import { FullscreenProgram } from '../core/render/fullscreen-program';
import { GlStateGuard } from '../props/impostor/gl-state-guard';
import { ShaderSources } from '../shaders/shader-sources';
import { CLOUD_MAP_UNIT, CloudMap } from './cloud-map';
import { CLOUD_NOISE_UNIT, CloudNoise } from './cloud-noise';
import { PANORAMA_UNIT } from './panorama';

/** The texture unit the pictures are bound to while the sky is drawn: a sky has these or a panorama. */
export const CLOUD_DOME_UNIT = PANORAMA_UNIT;

/** The pictures: two shown and one being drawn. */
const LAYERS = 3;

/** Frames a picture takes, a small one and a fine one; and when what shows is no longer so. */
const FRAMES = 32, FINE_FRAMES = 64, HURRY = 8;

/** How far (km) the clouds may go between two pictures before the last ones are no longer good. */
const STRAY = 1;

/** @type {Array<number>} */
type Vec4 = [number, number, number, number];

/**
 * @interface CloudVolume
 * @description What the clouds are like and what lights them.
 */
export interface CloudVolume {
  /** `SkyMotion.cloudShape`. */
  shape: Vec4;
  /** `SkyMotion.cloudDrift`, with the camera's place (km) added. */
  move: Vec4;
  /** From their base to their tops (km). */
  height: number;
  /** How wide they are, 1 with the default settings (`SkyMotion.cloudSize`). */
  size: number;
  /** Towards what lights them. */
  sun: ArrayLike<number>;
}

/**
 * @interface CloudDomeView
 * @description Which pictures to show, and where.
 */
export interface CloudDomeView {
  moved: Vec4;
  shown: [number, number, number];
}

/**
 * @class CloudDome
 * @description The pictures of one sky's clouds. Manages the rendering and state of the cloud dome effect.
 */
export class CloudDome {
  private texture: WebGLTexture | null = null;
  private target: WebGLFramebuffer | null = null;
  private program: FullscreenProgram | null = null;
  private size = 0;
  /** What each layer was drawn with; null: not yet. */
  private drawn: (CloudVolume | null)[] = [null, null, null];
  private shown = [0, 0];
  private drawing = 1;
  /** What the one being drawn is drawn with, and how much of it there is, from 0 to 1. */
  private now: CloudVolume | null = null;
  private done = 0;
  private hurried = false;
  private turn = 0;
  private frame = -1;

  /**
   * @constructor
   * @param {WebGL2RenderingContext} gl The WebGL 2 rendering context.
   */
  constructor(private readonly gl: WebGL2RenderingContext) {}

  /**
   * @getter ready
   * @description Whether there is something to show.
   * @returns {boolean} True if the currently shown layer has been drawn.
   */
  get ready(): boolean {
    return !!this.drawn[this.shown[1]];
  }

  /**
   * Draws the next strip, once a frame.
   * @param {CloudVolume} volume The cloud volume data for the current frame.
   * @param {number} size The pictures' side (texels).
   * @param {number} frame A number that is another each frame.
   */
  step(volume: CloudVolume, size: number, frame: number): void {
    if (frame === this.frame) return;
    this.frame = frame;
    if (size !== this.size) this.create(size);
    const last = this.now ?? this.drawn[this.shown[1]];
    if (last && CloudDome.changed(last, volume)) this.hurried = true;
    if (!this.now) this.begin(volume);
    const frames = this.hurried || !this.ready ? HURRY : size > 1024 ? FINE_FRAMES : FRAMES;
    const from = Math.round(this.done * size);
    this.done = Math.min(this.done + 1 / frames, 1);
    this.draw(this.now!, from, Math.round(this.done * size) - from);
    if (this.done >= 1) this.finish(volume);
  }

  /**
   * Which pictures show now, for clouds that are at `move`.
   * @param {ArrayLike<number>} move The camera's movement data.
   * @returns {CloudDomeView} The view information including relative movement and layer indices.
   */
  view(move: ArrayLike<number>): CloudDomeView {
    const [a, b] = this.shown, moved = [a, b].flatMap((layer) => {
      const from = this.drawn[layer]!.move;
      return [move[0] - from[0], move[1] - from[1]];
    }) as Vec4;
    return { moved, shown: [a, b, a === b ? 1 : this.done] };
  }

  /**
   * Binds the pictures to CLOUD_DOME_UNIT. Leaves unit 0 active.
   */
  bind(): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + CLOUD_DOME_UNIT);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texture);
    gl.activeTexture(gl.TEXTURE0);
  }

  /**
   * Disposes of all associated WebGL resources (texture, framebuffer, program).
   */
  dispose(): void {
    if (this.texture) this.gl.deleteTexture(this.texture);
    if (this.target) this.gl.deleteFramebuffer(this.target);
    this.program?.dispose();
    this.texture = this.target = this.program = null;
    this.size = 0;
    this.drawn = [null, null, null];
    this.now = null;
  }

  /**
   * Whether the clouds are other ones, and not the same a while later.
   * @param {CloudVolume} a The first cloud volume.
   * @param {CloudVolume} b The second cloud volume.
   * @returns {boolean} True if the cloud parameters have changed significantly.
   */
  static changed(a: CloudVolume, b: CloudVolume): boolean {
    return a.height !== b.height || a.shape.some((v, i) => v !== b.shape[i])
      || Math.hypot(a.move[0] - b.move[0], a.move[1] - b.move[1]) > STRAY
      || a.sun[0] * b.sun[0] + a.sun[1] * b.sun[1] + a.sun[2] * b.sun[2] < 0.999;
  }

  /**
   * Initializes the current drawing state with the provided volume data.
   * @param {CloudVolume} volume The volume data to start drawing with.
   */
  private begin(volume: CloudVolume): void {
    const { shape, move, height, size, sun } = volume;
    this.now = { shape: [...shape], move: [...move], height, size, sun: [sun[0], sun[1], sun[2]] };
    this.done = 0;
    this.turn = (this.turn + 1) % 8;
  }

  /**
   * Finalizes the current drawing layer, updates the shown layers, and begins the next layer.
   * @param {CloudVolume} latest The latest cloud volume data.
   */
  private finish(latest: CloudVolume): void {
    const drawn = this.now!, before = this.ready ? this.shown[1] : this.drawing;
    this.drawn[this.drawing] = drawn;
    this.shown = [before, this.drawing];
    this.drawing = [0, 1, 2].find((layer) => !this.shown.includes(layer))!;
    // Also while what it goes from is another sky.
    this.hurried = [before, this.shown[1]].some((layer) => CloudDome.changed(this.drawn[layer]!, latest));
    this.begin(latest);
  }

  /**
   * Creates or recreates the necessary WebGL resources (texture, framebuffer) based on the required size.
   * @param {number} size The desired side length for the texture array.
   */
  private create(size: number): void {
    const { gl } = this;
    if (this.texture) gl.deleteTexture(this.texture);
    this.size = size;
    this.drawn = [null, null, null];
    this.now = null;
    this.done = 0;
    this.texture = gl.createTexture()!;
    this.bind();
    gl.activeTexture(gl.TEXTURE0 + CLOUD_DOME_UNIT);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, size, size, LAYERS);
    for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, name, gl.LINEAR);
    for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, name, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE0);
  }

  /**
   * Renders a specific strip of the cloud dome texture.
   * @param {CloudVolume} volume The cloud volume data to use for rendering.
   * @param {number} from The starting row index for the scissor test.
   * @param {number} rows The number of rows (strip height) to render.
   */
  private draw(volume: CloudVolume, from: number, rows: number): void {
    if (rows <= 0) return;
    const { gl, size } = this;
    CloudNoise.bind(gl);
    CloudMap.bind(gl);
    const guard = new GlStateGuard(gl), program = (this.program ??= new FullscreenProgram(gl, ShaderSources.frag.cloud_volume));
    gl.bindFramebuffer(gl.FRAMEBUFFER, (this.target ??= gl.createFramebuffer()));
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.texture, 0, this.drawing);
    gl.viewport(0, 0, size, size);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, from, size, rows);
    program.use();
    gl.uniform1i(program.uniform('u_cloudMap'), CLOUD_MAP_UNIT);
    gl.uniform1i(program.uniform('u_cloudNoise'), CLOUD_NOISE_UNIT);
    gl.uniform4fv(program.uniform('u_cloudShape'), volume.shape);
    gl.uniform4fv(program.uniform('u_cloudMove'), volume.move);
    gl.uniform3f(program.uniform('u_cloudSun'), volume.sun[0], volume.sun[1], volume.sun[2]);
    gl.uniform1f(program.uniform('u_cloudHeight'), volume.height);
    gl.uniform1f(program.uniform('u_cloudSize'), volume.size);
    gl.uniform1f(program.uniform('u_turn'), this.turn);
    program.draw();
    guard.restore();
  }
}