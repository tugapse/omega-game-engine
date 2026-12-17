import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  AUDIO_FILTER_PRESETS,
  AudioFilter,
  DistortionFilter,
  EchoFilter,
  FilterChain,
  HighPassFilter,
  LowPassFilter,
  ReverbFilter,
  UnknownAudioFilter,
  AudioFilterPresets,
  AudioFilters,
} from '../src/audio/filters';
import { FakeContext, FakeNode } from './fake-audio';
import { AudioFilterRegistry } from '../src/audio/filters/register';

beforeAll(() => AudioFilterRegistry.registerAll());

function chain() {
  const ctx = new FakeContext();
  const made = new FilterChain(ctx as any);
  (made.output as unknown as FakeNode).connect(ctx.destination);
  const input = made.input as unknown as FakeNode;
  const live = (kind: string) => ctx.nodes.filter((n) => n.kind === kind && input.reaches(n) && n.reaches(ctx.destination));
  return { ctx, chain: made, input, live };
}

describe('FilterChain', () => {
  it('lets sound through empty, and through filters in order', () => {
    const { ctx, chain: c, input, live } = chain();
    c.sync([]);
    expect(input.reaches(ctx.destination)).toBe(true);
    const low = new LowPassFilter();
    const high = new HighPassFilter();
    c.sync([low, high]);
    const [a, b] = live('biquad');
    expect([a.type, b.type]).toEqual(['lowpass', 'highpass']);
    expect(a.reaches(b)).toBe(true);
    expect(b.reaches(a)).toBe(false);
    c.sync([high, low]);
    expect(b.reaches(a)).toBe(true);
    expect(a.reaches(b)).toBe(false);
  });

  it('switches filters off and back, and takes removed ones out', () => {
    const { ctx, chain: c, input, live } = chain();
    const low = new LowPassFilter();
    c.sync([low]);
    expect(live('biquad')).toHaveLength(1);
    low.enabled = false;
    c.sync([low]);
    expect(live('biquad')).toHaveLength(0);
    expect(input.reaches(ctx.destination)).toBe(true);
    low.enabled = true;
    c.sync([low]);
    expect(live('biquad')).toHaveLength(1);
    c.sync([]);
    expect(live('biquad')).toHaveLength(0);
  });

  it('sets values at once on new nodes and glides later, only when they change', () => {
    const { chain: c, live } = chain();
    const low = new LowPassFilter();
    low.frequency = 400;
    const apply = vi.spyOn(low, 'apply');
    c.sync([low]);
    c.sync([low]);
    expect(apply).toHaveBeenCalledTimes(1);
    const param = live('biquad')[0].frequency;
    expect([param.value, param.jumps]).toEqual([400, 1]);
    low.frequency = 900;
    c.sync([low]);
    expect(apply).toHaveBeenCalledTimes(2);
    expect([param.value, param.jumps]).toEqual([900, 1]);
  });

  it('changes a reverb or a distortion by changing its node', () => {
    const { chain: c, live } = chain();
    const reverb = new ReverbFilter();
    const crush = new DistortionFilter();
    c.sync([reverb, crush]);
    const [room] = live('convolver');
    reverb.duration = 4;
    crush.amount = 0.9;
    c.sync([reverb, crush]);
    expect(live('convolver')).toHaveLength(1);
    expect(live('convolver')[0]).not.toBe(room);
    expect(live('shaper')).toHaveLength(1);
  });

  it('adds up how long the filters go on sounding', () => {
    const { chain: c } = chain();
    c.sync([Object.assign(new ReverbFilter(), { duration: 3 }), new LowPassFilter()]);
    expect(c.tail).toBe(3);
    expect(Object.assign(new EchoFilter(), { time: 0.5, feedback: 0.5 }).tail).toBeGreaterThan(3);
  });

  it('lets the sound through when a project filter fails', () => {
    class Broken extends AudioFilter {
      build(): any { throw new Error('no'); }
      apply() {}
    }
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { ctx, chain: c, input } = chain();
    c.sync([new Broken()]);
    c.sync([new Broken()]);
    expect(input.reaches(ctx.destination)).toBe(true);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});

describe('DistortionFilter.curveFor', () => {
  it('is straight at 0, keeps the sign, and is no louder than the wave that goes in', () => {
    const straight = DistortionFilter.curveFor(0);
    expect(straight[0]).toBeCloseTo(-1);
    expect(straight[straight.length - 1]).toBeCloseTo(1);
    for (const amount of [0.01, 0.3, 1]) {
      const curve = DistortionFilter.curveFor(amount);
      expect(curve[0]).toBeCloseTo(-curve[curve.length - 1]);
      expect(Math.max(...curve)).toBeLessThanOrEqual(1);
    }
  });
});

describe('saving filters', () => {
  it('comes back with the same classes and values', () => {
    const list = [Object.assign(new LowPassFilter(), { frequency: 321, enabled: false }), Object.assign(new EchoFilter(), { time: 0.7 })];
    const back = AudioFilters.listFromJson(JSON.parse(JSON.stringify(list.map((f) => f.toJsonObject()))));
    expect(back[0]).toBeInstanceOf(LowPassFilter);
    expect(back[0]).toMatchObject({ frequency: 321, enabled: false });
    expect(back[1]).toBeInstanceOf(EchoFilter);
    expect(back[1]['time']).toBe(0.7);
  });
  it('keeps the data of a class it does not know', () => {
    const data = { className: 'TremoloFilter', type: 'TremoloFilter', name: '', uuid: 'x', enabled: true, speed: 7 };
    const [filter] = AudioFilters.listFromJson([data]);
    expect(filter).toBeInstanceOf(UnknownAudioFilter);
    filter.enabled = false;
    expect(filter.toJsonObject()).toEqual({ ...data, enabled: false });
  });
  it('takes rubbish for an empty list', () => {
    expect(AudioFilters.listFromJson(undefined)).toEqual([]);
    expect(AudioFilters.listFromJson([null, 3])).toEqual([]);
  });
  it('has presets of new filters each time', () => {
    for (const name of AUDIO_FILTER_PRESETS) {
      expect(AudioFilterPresets.create(name).length).toBeGreaterThan(0);
      expect(AudioFilterPresets.create(name)[0]).not.toBe(AudioFilterPresets.create(name)[0]);
    }
  });
});
