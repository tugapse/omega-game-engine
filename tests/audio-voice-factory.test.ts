import { describe, expect, it, vi } from 'vitest';
import { computeEnvelopeTiming, VoiceFactory } from '../src/audio/voice-factory';
import { SequencerClock } from '../src/audio/sequencer-clock';

function createMockParam() {
  return {
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  };
}

function createMockAudioContext() {
  const createdNodes: Array<{ disconnect: ReturnType<typeof vi.fn>; kind: string }> = [];

  const makeNode = (kind: string, extra: Record<string, unknown> = {}) => {
    const listeners = new Map<string, Array<() => void>>();
    const node = {
      kind,
      connect: vi.fn(),
      disconnect: vi.fn(),
      addEventListener: vi.fn((event: string, cb: () => void) => {
        if (!listeners.has(event)) listeners.set(event, []);
        listeners.get(event)!.push(cb);
      }),
      emit(event: string) {
        for (const cb of listeners.get(event) ?? []) cb();
      },
      ...extra,
    };
    createdNodes.push(node);
    return node;
  };

  const ctx = {
    currentTime: 1.0,
    sampleRate: 44100,
    createGain: () => makeNode('gain', { gain: createMockParam() }),
    createBiquadFilter: () => makeNode('filter', { type: 'lowpass', frequency: createMockParam(), Q: createMockParam() }),
    createStereoPanner: () => makeNode('panner', { pan: createMockParam() }),
    createWaveShaper: () => makeNode('shaper', { curve: null, oversample: 'none' }),
    createOscillator: () =>
      makeNode('osc', {
        type: 'sine',
        frequency: createMockParam(),
        start: vi.fn(),
        stop: vi.fn(),
        onended: null as null | (() => void),
      }),
    createBufferSource: () =>
      makeNode('bufferSource', {
        buffer: null,
        loop: false,
        playbackRate: createMockParam(),
        start: vi.fn(),
        stop: vi.fn(),
        onended: null as null | (() => void),
      }),
    createBuffer: (_ch: number, len: number) => ({
      getChannelData: () => new Float32Array(len),
    }),
  };

  return { ctx: ctx as unknown as AudioContext, createdNodes };
}

describe('VoiceFactory', () => {
  it('computes non-inverting click-free envelope timings for short notes', () => {
    const env = computeEnvelopeTiming(1.0, 0.02, false);
    expect(env.attackEnd).toBeGreaterThan(1.0);
    expect(env.sustainEnd).toBeGreaterThanOrEqual(env.attackEnd);
    expect(env.noteEnd).toBeGreaterThan(env.sustainEnd);
    expect(env.stopTime).toBeGreaterThan(env.noteEnd);
  });

  it('disconnects every created audio node (including FX sends, shaper, LFO) when ended fires', () => {
    const { ctx, createdNodes } = createMockAudioContext();
    const dest = {} as AudioNode;
    const reverb = {} as AudioNode;
    const delay = {} as AudioNode;
    const factory = new VoiceFactory(ctx, {} as any, dest, reverb, delay);

    const osc = factory.triggerSynthVoice(
      'sawtooth',
      {
        frequency: 440,
        duration: 0.25,
        cutoff: 1800,
        pan: 0.2,
        reverbMix: 0.4,
        delayMix: 0.3,
        distortionMix: 0.5,
        lfoRate: 6,
        lfoDepth: 12,
      },
      1.0,
    ) as unknown as { emit: (e: string) => void; onended: (() => void) | null };

    // Envelope + filter + panner + revSend + delSend + shaper + distSend + osc + lfo + lfoGain = 10 nodes
    expect(createdNodes.length).toBe(10);
    // Verify envelope gain ramps to exact 0 at noteEnd (no non-zero stop click)
    const envelopeGain = createdNodes[0] as unknown as { gain: ReturnType<typeof createMockParam> };
    const rampCalls = envelopeGain.gain.linearRampToValueAtTime.mock.calls;
    expect(rampCalls[rampCalls.length - 1][0]).toBe(0);

    // Trigger ended event and confirm ALL 10 nodes are disconnected
    osc.emit('ended');
    for (const node of createdNodes) {
      expect(node.disconnect).toHaveBeenCalledTimes(1);
    }
  });
});

describe('SequencerClock', () => {
  it('schedules the initial lookahead window immediately on start()', () => {
    const ctx = { currentTime: 2.0 } as AudioContext;
    const clock = new SequencerClock(ctx, { bpm: 120, ticksPerBeat: 4, lookaheadMs: 200, overlapMs: 100 });
    const scheduled: number[] = [];

    clock.start((tick) => scheduled.push(tick));
    clock.stop();

    expect(scheduled.length).toBeGreaterThan(0);
    expect(scheduled[0]).toBe(0);
  });
});
