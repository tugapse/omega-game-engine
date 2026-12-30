import { LoadingWork } from '../core/loading/loading-work';
import { ProgramQueue } from '../core/loading/program-queue';
import { ProgramState, UniformNames } from '../core/render/program-state';
import { ProgramLinker } from './program-linker';
import type { ShaderStages } from './shader-code';
import { ShaderVariant } from './shader-variant';

/** Who the programs are for. */
export interface ProgramMaker {
  /** The final code of a variant, or null when it cannot be made. */
  compose(variant: ShaderVariant): Promise<ShaderStages | null>;
  /** Where the code comes from, for the errors. */
  readonly uris: ShaderStages;
  /** Whether others with the same code draw with the same program. */
  readonly shares: boolean;
}

/** A variant's program. While another is being made the one before still draws. */
export interface ProgramSlot {
  program: WebGLProgram | null;
  /** Others draw with it too: it is never deleted. */
  shared: boolean;
  /** The uniforms its shader has set in it. */
  readonly uniforms: UniformNames;
  /** What is known of its program; asked for on every draw. */
  state?: { program: WebGLProgram; of: ProgramState };
  building: Promise<boolean> | null;
  /** Something changed while it was being made. */
  again: boolean;
}

const sharedPrograms = new WeakMap<WebGL2RenderingContext, Map<string, WebGLProgram>>();

/** The programs of one shader, one for each variant its renderers ask for. */
export class ShaderPrograms {
  private readonly slots = new Map<ShaderVariant, ProgramSlot>();
  private _current: ProgramSlot | null = null;

  constructor(private readonly gl: WebGL2RenderingContext, private readonly maker: ProgramMaker) {}

  /** The one that uniforms and draws go to. */
  get current(): ProgramSlot | null {
    return this._current;
  }

  /** What is known of the program in use. */
  get currentState(): ProgramState | null {
    const slot = this._current, program = slot?.program;
    if (!program) return null;
    if (slot.state?.program !== program) slot.state = { program, of: ProgramState.of(this.gl, program) };
    return slot.state!.of;
  }

  /** How many are ready to draw. */
  get ready(): number {
    let ready = 0;
    for (const slot of this.slots.values()) if (slot.program) ready++;
    return ready;
  }

  isReady(variant: ShaderVariant): boolean {
    return !!this.slots.get(variant)?.program;
  }

  /**
   * Makes a variant the current one. One never asked for starts being made.
   * @returns Whether it is ready to draw; if not, the current one stays.
   */
  select(variant: ShaderVariant): boolean {
    const slot = this.slots.get(variant);
    if (!slot) void this.build(variant);
    if (!slot?.program) return false;
    this._current = slot;
    return true;
  }

  /** Makes a variant's program, unless it is there. */
  build(variant: ShaderVariant): Promise<boolean> {
    let slot = this.slots.get(variant);
    if (slot?.program && !slot.building) return Promise.resolve(true);
    if (!slot) this.slots.set(variant, (slot = { program: null, shared: false, uniforms: new UniformNames(), building: null, again: false }));
    return (slot.building ??= this.start(variant, slot));
  }

  /** Makes every program again, after the code changed. */
  async rebuild(): Promise<boolean> {
    const all = [...this.slots].map(([variant, slot]) => {
      if (slot.building) slot.again = true;
      return (slot.building ??= this.start(variant, slot));
    });
    return (await Promise.all(all)).every(Boolean);
  }

  destroy(): void {
    for (const slot of this.slots.values()) this.drop(slot);
    this.slots.clear();
    this._current = null;
  }

  private start(variant: ShaderVariant, slot: ProgramSlot): Promise<boolean> {
    const work = async () => {
      let made: boolean;
      do {
        slot.again = false;
        made = await this.make(variant, slot);
      } while (slot.again);
      return made;
    };
    return LoadingWork.track(work().finally(() => { slot.building = null; }));
  }

  private async make(variant: ShaderVariant, slot: ProgramSlot): Promise<boolean> {
    const code = await this.maker.compose(variant);
    if (!code) return false;
    const link = () => this.link(variant, slot, code);
    return ProgramQueue.spread ? ProgramQueue.run(link) : link();
  }

  private link(variant: ShaderVariant, slot: ProgramSlot, code: ShaderStages): boolean {
    // Destroyed meanwhile.
    if (this.slots.get(variant) !== slot) return false;
    const shared = this.maker.shares, program = shared ? this.sharedProgram(code) : ProgramLinker.link(this.gl, code, this.maker.uris);
    if (!program) return false;
    if (program !== slot.program) {
      this.drop(slot);
      slot.program = program;
      slot.uniforms.clear();
    }
    slot.shared = shared;
    this._current ??= slot;
    return true;
  }

  private sharedProgram(code: ShaderStages): WebGLProgram | null {
    let programs = sharedPrograms.get(this.gl);
    if (!programs) sharedPrograms.set(this.gl, (programs = new Map()));
    const key = `${code.vertex}\u0000${code.fragment}`;
    const program = programs.get(key) ?? ProgramLinker.link(this.gl, code, this.maker.uris);
    if (program) programs.set(key, program);
    return program;
  }

  private drop(slot: ProgramSlot): void {
    if (slot.program && !slot.shared) this.gl.deleteProgram(slot.program);
    slot.program = null;
  }
}
