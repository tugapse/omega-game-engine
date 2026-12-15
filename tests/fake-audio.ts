/** A Web Audio graph without sound: nodes remember their connections, and the test moves the clock. */
import { AudioEngine } from '../src/audio/audio-engine';

export class FakeParam {
  /** The last value asked for (glides arrive at once). */
  value = 0;
  jumps = 0;
  setValueAtTime = (v: number) => { this.value = v; this.jumps++; };
  setTargetAtTime = (v: number) => { this.value = v; };
  linearRampToValueAtTime = (v: number) => { this.value = v; };
  cancelScheduledValues = () => undefined;
}

export class FakeNode {
  [key: string]: any;
  readonly to = new Set<FakeNode>();
  constructor(readonly kind: string, readonly context: FakeContext) {
    context.nodes.push(this);
  }
  connect(node: FakeNode) {
    this.to.add(node);
    return node;
  }
  disconnect(node?: FakeNode) {
    if (node) this.to.delete(node);
    else this.to.clear();
  }
  /** Whether sound that goes in here comes out at `node`. */
  reaches(node: FakeNode, seen = new Set<FakeNode>()): boolean {
    if ((this as FakeNode) === node) return true;
    if (seen.has(this)) return false;
    seen.add(this);
    return [...this.to].some((n) => n.reaches(node, seen));
  }
}

export class FakeContext {
  currentTime = 0;
  sampleRate = 100;
  state = 'running';
  readonly nodes: FakeNode[] = [];
  readonly destination = new FakeNode('destination', this);
  private make(kind: string, params: string[], extra: object = {}) {
    const node = new FakeNode(kind, this);
    for (const name of params) node[name] = new FakeParam();
    return Object.assign(node, extra);
  }
  createGain = () => this.make('gain', ['gain']);
  createDynamicsCompressor = () => this.make('compressor', ['threshold', 'knee', 'ratio', 'attack', 'release']);
  createAnalyser = () => this.make('analyser', []);
  createConvolver = () => this.make('convolver', [], { buffer: null });
  createDelay = () => this.make('delay', ['delayTime']);
  createBiquadFilter = () => this.make('biquad', ['frequency', 'Q']);
  createWaveShaper = () => this.make('shaper', []);
  createPanner = () => this.make('panner', ['positionX', 'positionY', 'positionZ']);
  createBufferSource = () => {
    const source = this.make('source', ['playbackRate'], { started: null as number | null, stopped: false, onended: null });
    source.start = (_when: number, offset = 0) => { source.started = offset; };
    source.stop = () => { source.stopped = true; };
    return source;
  };
  createBuffer = (channels: number, length: number, sampleRate: number) => ({
    numberOfChannels: channels, length, sampleRate, duration: length / sampleRate,
    getChannelData: () => new Float32Array(length),
  });
  /** Nodes of a kind that still reach the output. */
  heard(kind: string): FakeNode[] {
    return this.nodes.filter((n) => n.kind === kind && n.reaches(this.destination));
  }
}

export function fakeClip(seconds = 2): AudioBuffer {
  return new FakeContext().createBuffer(1, seconds * 100, 100) as unknown as AudioBuffer;
}

export function fakeAudio() {
  const ctx = new FakeContext();
  return { ctx, engine: new AudioEngine({ context: ctx as unknown as BaseAudioContext }) };
}
