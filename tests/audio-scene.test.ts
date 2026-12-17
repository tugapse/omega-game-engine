import { describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { AudioEmitterBehaviour, AudioListenerBehaviour, ClipLibrary, LowPassFilter, SceneAudio, Sound } from '../src/audio';
import { SceneEntity } from '../src/entities/entity';
import { fakeAudio, fakeClip } from './fake-audio';
import { AudioFilterRegistry } from '../src/audio/filters/register';

AudioFilterRegistry.registerAll();

/** A scene of entities without WebGL, with sound on a clock the test moves. */
async function world(setup: (add: (fields?: Partial<AudioEmitterBehaviour>, at?: number[]) => AudioEmitterBehaviour) => void = () => undefined, maxVoices?: number) {
  const { ctx, engine } = fakeAudio();
  const load = vi.fn(async (uri: string) => {
    if (uri.includes('missing')) throw new Error('HTTP 404');
    return new ArrayBuffer(8);
  });
  const clips = new ClipLibrary({ load, decode: async () => fakeClip(2) });
  const scene: any = { objects: [] as SceneEntity[], behaviours: [] as any[], isRunning: true };
  const join = (entity: SceneEntity) => {
    entity.scene = scene;
    scene.objects.push(entity);
    entity.initialize();
  };
  const add = (fields: Partial<AudioEmitterBehaviour> = {}, at = [0, 0, 0]) => {
    const entity = new SceneEntity('Speaker');
    entity.transform.setLocalPosition(at[0], at[1], at[2]);
    const emitter = Object.assign(new AudioEmitterBehaviour(), { clips: [{ name: 'a', uri: 'asset://a' }] }, fields);
    entity.addBehaviour(emitter);
    join(entity);
    return emitter;
  };
  setup(add);
  const audio = new SceneAudio({ engine, clips, maxVoices });
  audio.parent = scene;
  scene.behaviours.push(audio);
  audio.initialize();
  const step = async (seconds = 0) => {
    await new Promise((r) => setTimeout(r));
    ctx.currentTime += seconds;
    audio.beforeUpdate();
    audio.afterUpdate();
  };
  await step();
  await step();
  return { ctx, engine, audio, scene, add, join, step, load, sources: () => ctx.heard('source') };
}

describe('AudioEmitterBehaviour', () => {
  it('plays when the scene starts, once, however often it is initialised', async () => {
    let emitter!: AudioEmitterBehaviour;
    const w = await world((add) => { emitter = add(); });
    emitter.parent.initialize();
    w.audio.initialize();
    await w.step(0.1);
    expect(w.sources()).toHaveLength(1);
    expect(w.audio.stats).toEqual({ voices: 1, heard: 1 });
  });

  it('does not start without playOnStart, and nothing plays without SceneAudio', async () => {
    let emitter!: AudioEmitterBehaviour;
    const w = await world((add) => {
      emitter = add({ playOnStart: false });
      expect(emitter.play()).toBeNull();
    });
    expect(w.audio.stats.voices).toBe(0);
    expect(emitter.play()!.isPlaying).toBe(true);
    expect(emitter.isPlaying).toBe(true);
  });

  it('ends by itself, says so, and gives every node back', async () => {
    const w = await world();
    const emitter = w.add({ playOnStart: false });
    const quiet = async () => {
      await w.step(2.1);
      await w.step(0.5);
      await w.step(0.5);
      return w.ctx.heard('gain').length;
    };
    emitter.play();
    await w.step();
    const before = await quiet();
    const ended = vi.fn();
    emitter.onEnded = ended;
    const voice = emitter.play();
    await w.step();
    expect(w.sources()).toHaveLength(1);
    await w.step(1.9);
    expect(ended).not.toHaveBeenCalled();
    await w.step(0.2);
    expect(ended).toHaveBeenCalledExactlyOnceWith(voice);
    expect(voice!.isPlaying).toBe(false);
    expect(await quiet()).toBe(before);
    expect(w.ctx.heard('panner')).toHaveLength(0);
  });

  it('starts from its first sample, however long the frame it was asked in', async () => {
    const w = await world();
    const hum = w.add({ loop: true });
    const emitter = w.add({ playOnStart: false });
    await w.step(1);
    await w.step(1);
    expect(hum.isPlaying).toBe(true);
    emitter.play();
    await w.step(0.7);
    expect(w.ctx.nodes.filter((n) => n.kind === 'source').at(-1)!.started).toBe(0);
  });

  it('fades out on stop, without onEnded', async () => {
    const w = await world();
    const emitter = w.add({ loop: true, onEnded: vi.fn() });
    await w.step();
    emitter.stop(0.5);
    expect(emitter.isPlaying).toBe(false);
    await w.step(0.4);
    expect(w.sources()[0].stopped).toBe(false);
    await w.step(0.2);
    expect(w.audio.stats.voices).toBe(0);
    expect(emitter.onEnded).not.toHaveBeenCalled();
  });

  it('plays clips by name or URI, and warns about names it does not have', async () => {
    const w = await world();
    const emitter = w.add({ playOnStart: false, clips: [{ name: 'boom', uri: 'asset://boom' }, { name: 'steps', uri: 'asset://steps' }] });
    emitter.play('boom');
    emitter.play('asset://other');
    await w.step();
    expect(w.load.mock.calls.map(([uri]) => uri)).toEqual(['asset://boom', 'asset://steps', 'asset://other']);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(emitter.play('bang')).toBeNull();
    expect(warn.mock.calls[0][0]).toContain('boom, steps');
    warn.mockRestore();
  });

  it('never picks the same clip twice in a row', async () => {
    const w = await world();
    const emitter: any = w.add({ playOnStart: false, clips: ['a', 'b', 'c'].map((n) => ({ name: n, uri: n })) });
    let last = '';
    for (let i = 0; i < 50; i++) {
      const clip = emitter.pickClip();
      expect(clip).not.toBe(last);
      last = clip;
    }
  });

  it('puts one shots on top of each other, and a repeating sound in place of itself', async () => {
    const w = await world();
    const shots = w.add({ playOnStart: false });
    shots.play();
    shots.play();
    const music = w.add({ playOnStart: false, loop: true });
    music.play();
    await w.step();
    music.play();
    await w.step(0.1);
    expect([...w.audio._voicesOf(shots)]).toHaveLength(2);
    expect([...w.audio._voicesOf(music)]).toHaveLength(1);
  });

  it('stops when its entity is switched off, and starts again with it', async () => {
    const w = await world();
    const emitter = w.add({ loop: true });
    await w.step();
    emitter.parent.active = false;
    await w.step();
    await w.step(0.1);
    expect(w.audio.stats.voices).toBe(0);
    emitter.parent.active = true;
    await w.step();
    expect(emitter.isPlaying).toBe(true);
  });

  it('removed with its entity, a one shot plays to its end and a repeating one stops', async () => {
    const w = await world();
    const boom = w.add({ playOnStart: false });
    const engineHum = w.add({ loop: true });
    boom.play();
    await w.step();
    await w.step();
    boom.parent.destroy();
    engineHum.parent.destroy();
    await w.step(0.5);
    expect(w.audio.stats).toEqual({ voices: 1, heard: 1 });
    await w.step(2);
    await w.step(1);
    expect(w.ctx.heard('panner')).toHaveLength(0);
  });

  it('saves and loads, filters included', () => {
    const emitter = Object.assign(new AudioEmitterBehaviour(), {
      clips: [{ name: 'x', uri: 'asset://x' }], bus: 'music', rolloff: 'linear', maxDistance: 9, loop: true, onEnded: () => undefined,
      filters: [Object.assign(new LowPassFilter(), { frequency: 222 })],
    });
    const json = JSON.parse(JSON.stringify(emitter.toJsonObject()));
    const back = new AudioEmitterBehaviour();
    back.fromJson(json);
    expect(back).toMatchObject({ clips: [{ name: 'x', uri: 'asset://x' }], bus: 'music', rolloff: 'linear', maxDistance: 9, loop: true });
    expect(back.getFilter(LowPassFilter)!.frequency).toBe(222);
    expect(json).not.toHaveProperty('onEnded');
    expect(json).not.toHaveProperty('lastClip');
  });

  it('a file that cannot be read warns once and the game goes on', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const w = await world((add) => {
      add({ clips: [{ name: '', uri: 'asset://missing' }] });
      add({ clips: [{ name: '', uri: 'asset://missing' }] });
    });
    await w.step(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(w.audio.stats.voices).toBe(0);
    warn.mockRestore();
  });
});

describe('SceneAudio', () => {
  it('a loop out of reach goes silent and comes back at the right point', async () => {
    const w = await world();
    const emitter = w.add({ loop: true, maxDistance: 10 }, [0, 0, 5]);
    await w.step();
    expect(w.sources()).toHaveLength(1);
    emitter.transform.setLocalPosition(0, 0, 100);
    await w.step(0.5);
    expect(w.audio.stats).toEqual({ voices: 1, heard: 0 });
    emitter.transform.setLocalPosition(0, 0, 5);
    await w.step(2.2); // A clip of 2 s: 0.5 + 2.2 = 0.7 into it.
    const source = w.ctx.nodes.filter((n) => n.kind === 'source').at(-1)!;
    expect(source.started).toBeCloseTo(0.7);
    expect(source.loop).toBe(true);
  });

  it('hears no more than maxVoices, the nearest first', async () => {
    const emitters: AudioEmitterBehaviour[] = [];
    const w = await world((add) => {
      for (let i = 0; i < 100; i++) emitters.push(add({ loop: true }, [0, 0, 1 + i * 0.4]));
    }, 8);
    expect(w.audio.stats).toEqual({ voices: 100, heard: 8 });
    expect(emitters.slice(0, 8).every((e) => [...w.audio._voicesOf(e)][0]._live)).toBe(true);
    expect(w.load).toHaveBeenCalledTimes(1);
  });

  it('listens from the first active listener, with its filters and volume over everything', async () => {
    const w = await world();
    w.add({ loop: true }, [100, 0, 0]);
    await w.step();
    expect(w.audio.stats.heard).toBe(0);
    const ears = new SceneEntity('Player');
    ears.transform.setLocalPosition(99, 0, 0);
    const listener = new AudioListenerBehaviour();
    listener.volume = 0.5;
    listener.filters = [new LowPassFilter()];
    ears.addBehaviour(listener);
    w.join(ears);
    await w.step();
    expect(w.audio.listener).toBe(listener);
    expect(w.audio.stats.heard).toBe(1);
    const [filter] = w.ctx.heard('biquad');
    expect(w.sources()[0].reaches(filter)).toBe(true);
    ears.active = false;
    await w.step(0.1);
    expect(w.audio.listener).toBeNull();
    expect(w.ctx.heard('biquad')).toHaveLength(0);
  });

  it('follows a change of category while it plays', async () => {
    const w = await world();
    const emitter = w.add({ loop: true });
    await w.step();
    const reaches = (bus: any) => w.sources()[0].reaches(bus);
    expect(reaches(w.engine.getSfxBus())).toBe(true);
    emitter.bus = 'music';
    await w.step();
    expect(reaches(w.engine.getMusicBus())).toBe(true);
    expect(reaches(w.engine.getSfxBus())).toBe(false);
  });

  it('plays loose sounds and forgets them', async () => {
    const w = await world();
    w.audio.playLoose('asset://boom', [0, 0, 2], { volume: 0.5 });
    await w.step();
    await w.step();
    expect(w.audio.stats.heard).toBe(1);
    await w.step(2.5);
    await w.step(0.5);
    await w.step(0.5);
    expect(w.ctx.heard('panner')).toHaveLength(0);
    expect(w.audio.stats.voices).toBe(0);
  });

  it('destroyed, it leaves nothing connected and nothing starts again', async () => {
    const w = await world();
    const emitter = w.add({ loop: true });
    await w.step();
    w.audio.destroy();
    w.audio.destroy();
    expect(w.sources()).toHaveLength(0);
    expect(w.engine.getMixInsert()).toBeNull();
    expect(emitter.play()).toBeNull();
  });
});

describe('Sound', () => {
  it('drops one shots before the first click, and says when it comes', () => {
    const unlocked = vi.fn();
    Sound.onUnlocked(unlocked);
    expect(Sound.unlocked).toBe(false);
    const audio = new SceneAudio({ clips: new ClipLibrary({ load: async () => new ArrayBuffer(1), decode: async () => fakeClip() }) });
    audio.parent = { objects: [], behaviours: [audio], isRunning: true } as any;
    Sound.setScene(audio);
    expect(Sound.playAt('asset://a', [0, 0, 0])).toBeNull();
    expect(Sound.play('asset://a', { loop: true })).not.toBeNull();
    Sound.unlock();
    expect(unlocked).toHaveBeenCalledOnce();
    expect(Sound.playAt('asset://a', [0, 0, 0])).not.toBeNull();
    audio.destroy();
    expect(Sound.play('asset://a')).toBeNull();
  });
  it('keeps the volumes', () => {
    Sound.setVolume('music', 0.4);
    expect(Sound.getVolume('music')).toBe(0.4);
    Sound.setVolume('master', 9);
    expect(Sound.getVolume('master')).toBe(1);
  });
});
