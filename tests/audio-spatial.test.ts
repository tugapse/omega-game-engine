import { describe, expect, it } from 'vitest';
import { defaultEmission } from '../src/audio/emission';
import { coneGain, distanceGain, spatialMix, toListenerSpace } from '../src/audio/spatial';
import { chooseVoices } from '../src/audio/voice-pool';

const listener = { position: [0, 0, 0], forward: [0, 0, 1], up: [0, 1, 0] };
const mixAt = (position: number[], settings = {}, direction = [0, 0, 1]) =>
  spatialMix({ ...defaultEmission(), ...settings }, position, direction, listener);

describe('distanceGain', () => {
  it.each(['natural', 'linear'] as const)('%s: full near, falling, silent at the end', (rolloff) => {
    const at = (d: number) => distanceGain(d, 2, 40, rolloff);
    expect(at(0)).toBe(1);
    expect(at(2)).toBe(1);
    let before = 1;
    for (let d = 3; d < 40; d++) {
      expect(at(d)).toBeLessThan(before);
      expect(at(d)).toBeGreaterThan(0);
      before = at(d);
    }
    expect(at(40)).toBe(0);
    expect(at(500)).toBe(0);
  });
  it('natural falls faster at first than linear', () => {
    expect(distanceGain(10, 1, 50, 'natural')).toBeLessThan(distanceGain(10, 1, 50, 'linear'));
  });
  it('none never falls', () => expect(distanceGain(1e6, 1, 50, 'none')).toBe(1));
  it('survives distances the wrong way round', () => {
    expect(distanceGain(5, 10, 3, 'linear')).toBe(1);
    expect(distanceGain(11, 10, 3, 'linear')).toBe(0);
    expect(distanceGain(1, 0, 0, 'natural')).toBe(0);
  });
});

describe('coneGain', () => {
  it('is full inside, `outside` outside, and between in between', () => {
    expect(coneGain(29, 60, 120, 0.2)).toBe(1);
    expect(coneGain(45, 60, 120, 0.2)).toBeCloseTo(0.6);
    expect(coneGain(61, 60, 120, 0.2)).toBe(0.2);
  });
});

describe('spatialMix', () => {
  it('puts the screen right at +x: looking along +z with y up, that is world -x', () => {
    expect(toListenerSpace([-3, 0, 0], [0, 0, 1], [0, 1, 0])[0]).toBe(3);
    expect(toListenerSpace([0, 0, 5], [0, 0, 1], [0, 1, 0])[2]).toBe(-5);
    expect(toListenerSpace([0, 2, 0], [0, 0, 1], [0, 1, 0])[1]).toBe(2);
  });
  it('goes all through the panner in 3D and all direct in 2D', () => {
    const far = mixAt([0, 0, 10]);
    expect(far.direct).toBe(0);
    expect(far.panned).toBeCloseTo(distanceGain(10, 1, 50, 'natural'));
    const flat = mixAt([0, 0, 1000], { spatial: 0 });
    expect(flat.direct).toBe(1);
    expect(flat.panned).toBe(0);
  });
  it('is centred and at full volume on top of the listener', () => {
    const mix = mixAt([0, 0, 0]);
    expect(mix.direct).toBe(1);
    expect(mix.panned).toBe(0);
  });
  it('is quieter behind a cone than in front of it', () => {
    const cone = { cone: true, coneInner: 60, coneOuter: 120, coneVolume: 0.1 };
    expect(mixAt([0, 0, 5], cone, [0, 0, -1]).panned).toBeCloseTo(mixAt([0, 0, 5]).panned);
    expect(mixAt([0, 0, 5], cone, [0, 0, 1]).panned).toBeCloseTo(mixAt([0, 0, 5]).panned * 0.1);
  });
  it('the reverb send falls more slowly than the sound', () => {
    const mix = mixAt([0, 0, 20]);
    expect(mix.send).toBeGreaterThan(mix.panned);
    expect(mixAt([0, 0, 50]).send).toBe(0);
  });
});

describe('chooseVoices', () => {
  const claim = (voice: string, loudness: number, live = false) => ({ voice, loudness, live });
  it('keeps the loudest and leaves out silence', () => {
    expect([...chooseVoices([claim('a', 0.1), claim('b', 0.9), claim('c', 0.5), claim('d', 0)], 2)].sort()).toEqual(['b', 'c']);
    expect(chooseVoices([claim('d', 0)], 2).size).toBe(0);
  });
  it('does not swap a voice being heard for one barely louder', () => {
    expect([...chooseVoices([claim('old', 0.5, true), claim('new', 0.55)], 1)]).toEqual(['old']);
    expect([...chooseVoices([claim('old', 0.5, true), claim('new', 0.9)], 1)]).toEqual(['new']);
  });
});
