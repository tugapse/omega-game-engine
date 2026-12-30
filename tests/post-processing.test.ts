/** Post-process volumes: where they count, how they add up, what is saved, and the numbers of the final shader. */
import { FinalPass } from '../src/post-processing/final-pass';
import { mat3, vec3 } from 'gl-matrix';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import {
  AntiAliasing, AutoExposurePass, BloomPass, Camera, Color, ColorBalance, ColorTableImage, DepthOfFieldPass, EngineQuality, PostLooks, PostProcessVolume, PostQuality, PostVolumes, RenderTarget,
  QualityProfiles, RenderPipelineSettings, Scene, SceneEntity, ShaderSources,
} from '../src';
import { EMBEDDED_SHADERS } from '../src/shaders/embedded-shaders';
import { withIncludes } from '../src/shaders/shader-includes';

const scene = (...volumes: PostProcessVolume[]) => ({ objects: volumes.map((v) => v.parent) }) as unknown as Scene;
const volume = (set: Partial<PostProcessVolume> = {}, position: [number, number, number] = [0, 0, 0], size: [number, number, number] = [1, 1, 1], turn = 0) => {
  const entity = new SceneEntity('Volume'), v = Object.assign(new PostProcessVolume(), set);
  entity.addBehaviour(v);
  entity.transform.setLocalPosition(...position);
  entity.transform.setLocalScale(...size);
  entity.transform.setLocalRotation(0, turn, 0);
  entity.transform.updateMatrices();
  return v;
};
const eye = (x = 0, y = 0, z = 0) => {
  const camera = new Camera();
  camera.transform.setLocalPosition(x, y, z);
  camera.transform.updateMatrices();
  return camera;
};

describe('where a volume counts', () => {
  it('is everywhere when global', () => {
    expect(volume({ weight: 0.4 }).weightAt([900, 0, 0])).toBeCloseTo(0.4);
  });

  it('is its box, then less and less over the blend distance, in metres', () => {
    const v = volume({ isGlobal: false, blend: 4 }, [10, 0, 0], [2, 2, 20]);
    expect([10.9, 13, 16].map((x) => +v.weightAt([x, 0, 0]).toFixed(3))).toEqual([1, 0.5, 0]);
    v.blend = 0;
    expect([10.9, 11.1].map((x) => v.weightAt([x, 0, 0]))).toEqual([1, 0]);
  });

  it('turns with its entity, and a box with no size counts nowhere', () => {
    const v = volume({ isGlobal: false, blend: 0 }, [0, 0, 0], [2, 2, 20], 90);
    expect([v.weightAt([9, 0, 0]), v.weightAt([0, 0, 9])]).toEqual([1, 0]);
    expect(volume({ isGlobal: false }, [0, 0, 0], [0, 1, 1]).weightAt(vec3.create())).toBe(0);
  });
});

describe('the look of a camera', () => {
  it('is none without an effect enabled', () => {
    const off = volume();
    off.setEffect('bloom', {});
    off.active = false;
    expect(PostVolumes.lookFor(scene(volume(), off), eye())).toBeNull();
  });

  it('goes by priority, whatever the order in the scene, and leaves other effects alone', () => {
    const over = volume({ priority: 2 }), under = volume({ priority: 1 });
    over.setEffect('vignette', { intensity: 0.9 });
    under.setEffect('vignette', { intensity: 0.2 });
    under.setEffect('grain', { intensity: 0.5 });
    const look = PostVolumes.lookFor(scene(over, under), eye())!;
    expect([look.vignette.intensity, look.grain.intensity, look.bloom.intensity]).toEqual([0.9, 0.5, 0]);
  });

  it('mixes by weight, and an effect that starts from nothing only grows in strength', () => {
    const v = volume({ weight: 0.25 });
    v.setEffect('bloom', { intensity: 2, threshold: 3, tint: new Color(1, 0, 0) });
    v.setEffect('grading', { saturation: 0, shadows: new Color(0, 0, 1) });
    const { bloom, grading } = PostVolumes.lookFor(scene(v), eye())!;
    expect([bloom.intensity, bloom.threshold, bloom.tint.g]).toEqual([0.5, 3, 0]);
    expect([grading.saturation, grading.shadows.r, grading.shadows.b]).toEqual([0.75, 0.75, 1]);
  });

  it('keeps the values of an effect that fades to nothing', () => {
    const under = volume(), over = volume({ priority: 1, weight: 0.5 });
    under.setEffect('bloom', { intensity: 1, threshold: 2 });
    over.setEffect('bloom', { intensity: 0, threshold: 9 });
    const { bloom } = PostVolumes.lookFor(scene(under, over), eye())!;
    expect([bloom.intensity, bloom.threshold]).toEqual([0.5, 2]);
  });

  it('shows both tables between two places, and one again once inside', () => {
    const outside = volume(), inside = volume({ priority: 1, weight: 0.25 });
    outside.setEffect('colorTable', { texture: 'day', intensity: 0.8 });
    inside.setEffect('colorTable', { texture: 'cave' });
    const tables = () => PostVolumes.lookFor(scene(outside, inside), eye())!.colorTables.map((t) => [t.texture, +t.intensity.toFixed(3)]);
    expect(tables()).toEqual([['day', 0.6], ['cave', 0.25]]);
    inside.weight = 1;
    expect(tables()).toEqual([['cave', 1]]);
    inside.setEffect('colorTable', { texture: 'day' });
    inside.weight = 0.5;
    expect(tables()).toEqual([['day', 0.9]]);
  });

  it('keeps the two tables that count most, and none for an effect without an image', () => {
    const [a, b, c, none] = [1, 0.7, 0.6, 1].map((weight, priority) => volume({ weight, priority }));
    a.setEffect('colorTable', { texture: 'a' });
    b.setEffect('colorTable', { texture: 'b' });
    c.setEffect('colorTable', { texture: 'c' });
    expect(PostVolumes.lookFor(scene(a, b, c), eye())!.colorTables.map((t) => t.texture)).toEqual(['c', 'b']);
    none.setEffect('colorTable', {});
    expect(PostVolumes.lookFor(scene(a, none), eye())!.colorTables).toEqual([]);
  });

  it('never changes the volumes', () => {
    const a = volume(), b = volume({ priority: 1, weight: 0.5 });
    a.setEffect('grading', { shadows: new Color(1, 0, 0) });
    b.setEffect('grading', { shadows: new Color(0, 0, 1) });
    PostVolumes.lookFor(scene(a, b), eye());
    expect([a.grading.shadows.r, a.grading.shadows.b]).toEqual([1, 0]);
  });
});

describe('what is saved', () => {
  it('comes back, colours and all', () => {
    const v = volume({ isGlobal: false, priority: 3, weight: 0.5, blend: 7 });
    v.setEffect('bloom', { intensity: 1.5, tint: new Color(0.2, 0.4, 0.6) });
    const back = new PostProcessVolume();
    back.fromJson(JSON.parse(JSON.stringify(v.toJsonObject())));
    expect([back.isGlobal, back.priority, back.weight, back.blend]).toEqual([false, 3, 0.5, 7]);
    expect([back.bloom.enabled, back.bloom.intensity, back.grain.enabled]).toEqual([true, 1.5, false]);
    expect(back.bloom.tint).toBeInstanceOf(Color);
    expect(back.bloom.tint.b).toBeCloseTo(0.6);
  });

  it('keeps the defaults of what an older file does not have', () => {
    const back = new PostProcessVolume();
    back.fromJson({ active: true, uuid: 'x', bloom: { enabled: true } } as never);
    expect([back.isGlobal, back.weight, back.bloom.intensity]).toEqual([true, 1, 0.6]);
  });

  it('leaves older scenes as they were: no smoothing', () => {
    const settings = new RenderPipelineSettings();
    settings.antiAliasing = AntiAliasing.Fxaa;
    const json = settings.toJsonObject(), back = new RenderPipelineSettings();
    back.fromJson(json);
    expect(back.antiAliasing).toBe(AntiAliasing.Fxaa);
    expect(new RenderPipelineSettings().antiAliasing).toBe(AntiAliasing.None);
  });
});

describe('the quality in use', () => {
  afterEach(() => { QualityProfiles.load(null); EngineQuality.resetHost(); });

  it('reads the effects and the smoothing of a profile, and drops what is not one of them', () => {
    QualityProfiles.load({ profiles: [{ name: 'Phone', overrides: { postEffects: PostQuality.Off, antiAliasing: 7 as never } }], desktop: null, mobile: null });
    QualityProfiles.use('Phone');
    expect(EngineQuality.host).toEqual({ postEffects: PostQuality.Off });
  });
});

describe('the numbers of the final shader', () => {
  const white = (temperature: number, tint: number) => vec3.transformMat3(vec3.create(), [1, 1, 1], ColorBalance.matrix(temperature, tint));

  it('change nothing at neutral, and little beside it', () => {
    expect([...ColorBalance.matrix(0, 0)]).toEqual([...mat3.create()]);
    for (const v of white(1e-6, 0)) expect(v).toBeCloseTo(1, 2);
    const { grading } = PostLooks.neutral();
    expect(ColorBalance.zone(grading.shadows, grading.shadowsLevel)).toEqual([1, 1, 1]);
  });

  it('warm, cool and tint', () => {
    const [warm, cold, pink] = [white(0.5, 0), white(-0.5, 0), white(0, 0.5)];
    expect(warm[0]).toBeGreaterThan(warm[2]);
    expect(cold[2]).toBeGreaterThan(cold[0]);
    expect(pink[1]).toBeLessThan(Math.min(pink[0], pink[2]));
  });

  it('take only the hue of a zone\'s colour', () => {
    const dark = ColorBalance.zone(new Color(0.1, 0.1, 0.2), 0), bright = ColorBalance.zone(new Color(0.5, 0.5, 1), 0);
    dark.forEach((v, i) => expect(v).toBeCloseTo(bright[i]));
    expect(ColorBalance.zone(new Color(0, 0, 0), 0.5)).toEqual([1.5, 1.5, 1.5]);
  });

  it('take a sensible number of sizes for the bloom', () => {
    expect([BloomPass.levels(960, 540), BloomPass.levels(1, 1), BloomPass.levels(8000, 8000)]).toEqual([7, 1, 7]);
  });

  it('find every part of the shaders', () => {
    const f = ShaderSources.frag;
    const all = [f.composite, f.copy_with_depth, f.bloom_down, f.bloom_up, f.fxaa, f.half_depth, f.occlusion, f.occlusion_blur, f.occlusion_grow,
      f.focus_small, f.focus_near, f.focus_blur, f.focus_mix, f.light_shrink, f.light_adapt];
    for (const uri of all) expect(withIncludes(EMBEDDED_SHADERS[uri])).not.toMatch(/@INCLUDE|undefined/);
  });
});

describe('the lens and the eye', () => {
  it('is sharp around its distance, never behind the camera', () => {
    expect(DepthOfFieldPass.sharp({ intensity: 1, distance: 10, range: 4 })).toEqual([8, 12]);
    expect(DepthOfFieldPass.sharp({ intensity: 1, distance: 1, range: 4 })).toEqual([0, 3]);
  });

  it('adapts at once the first time, and then as far whatever the frame rate', () => {
    expect(AutoExposurePass.part(null, 1)).toBe(1);
    const left = (frames: number) => (1 - AutoExposurePass.part(1 / frames, 1)) ** frames;
    expect(left(120)).toBeCloseTo(left(30));
    expect([left(60) < 0.06, AutoExposurePass.part(1, 0)]).toEqual([true, 0]);
  });
});

describe('the image of a colour table', () => {
  /** A table that changes nothing, `perRow` squares wide, with green upwards (Unity) or downwards (Unreal). */
  const image = (size: number, perRow: number, upwards: boolean) => {
    const width = size * perRow, height = size ** 3 / width, pixels = new Uint8Array(width * height * 4), step = 255 / (size - 1);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const green = y % size, blue = Math.floor(y / size) * perRow + Math.floor(x / size);
        pixels.set([(x % size) * step, (upwards ? size - 1 - green : green) * step, blue * step, 255], (y * width + x) * 4);
      }
    return { pixels, width, height };
  };

  it('is read the same whichever way it was made', () => {
    const expected: number[] = [];
    for (const b of [0, 85, 170, 255]) for (const g of [0, 85, 170, 255]) for (const r of [0, 85, 170, 255]) expected.push(r, g, b, 255);
    for (const [perRow, upwards] of [[4, true], [4, false], [2, false], [2, true]] as const) {
      const { pixels, width, height } = image(4, perRow, upwards);
      expect([...ColorTableImage.read(pixels, width, height)!.data]).toEqual(expected);
    }
  });

  it('has a size of its own', () => {
    expect([[1024, 32], [256, 16], [512, 512], [64, 64]].map(([w, h]) => ColorTableImage.sizeOf(w, h))).toEqual([32, 16, 64, 16]);
    expect([[1920, 1080], [32, 1024], [1, 1], [27, 1]].map(([w, h]) => ColorTableImage.sizeOf(w, h))).toEqual([0, 32, 0, 0]);
    expect(ColorTableImage.read([], 100, 100)).toBeNull();
  });
});

describe('several samples per pixel', () => {
  const gl = (most: number[]) => ({ getInternalformatParameter: () => Int32Array.from(most) }) as unknown as WebGL2RenderingContext;

  it('are as many as the GPU has, or none', () => {
    expect([RenderTarget.samplesFor(gl([8, 4, 2]), 'rgba16f', 4), RenderTarget.samplesFor(gl([2]), 'rgba16f', 4)]).toEqual([4, 2]);
    expect([RenderTarget.samplesFor(gl([]), 'rgba16f', 4), RenderTarget.samplesFor(gl([4]), 'rgba8', 0), RenderTarget.samplesFor(gl([4]), null, 4)]).toEqual([0, 0, 0]);
  });
});

describe('a picture smaller than the screen', () => {
  it('is sharpened, more the further it is stretched', () => {
    expect([0.5, 1, 1.25, 1.5, 4].map((s) => FinalPass.sharpness(s))).toEqual([0, 0, 0.5, 1, 1]);
  });
});
