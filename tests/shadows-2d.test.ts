/** 2D shadows: the mask's area and which lights cast them (pure, no GPU). */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { DirectionalLight, PointLight, SpotLight, Shadows2DArea, Shadows2DLights } from '../src';

describe('Shadows2DArea', () => {
  it('is what an orthographic camera sees', () => {
    expect(Shadows2DArea.view(10, 5, 5, 2)).toEqual({ x: 0, y: 0, width: 20, height: 10 });
  });

  it('reaches as far as the lights do around the view, but no more than a view each way', () => {
    const view = { x: 0, y: 0, width: 20, height: 10 };
    expect(Shadows2DArea.around(view, [{ x: 0, y: 0, range: 4 }, { x: 0, y: 0, range: 6 }])).toEqual({ x: -6, y: -6, width: 32, height: 22 });
    expect(Shadows2DArea.around(view, [{ x: 0, y: 0, range: 100 }])).toEqual({ x: -20, y: -10, width: 60, height: 30 });
  });

  it('sizes the mask by its longer side', () => {
    expect(Shadows2DArea.pixels({ x: 0, y: 0, width: 40, height: 10 }, 1024)).toEqual([1024, 256]);
    expect(Shadows2DArea.pixels({ x: 0, y: 0, width: 10, height: 20 }, 1024)).toEqual([512, 1024]);
  });
});

describe('Shadows2DLights', () => {
  const point = (shadows: boolean, x = 0) => {
    const light = new PointLight('Lamp');
    light.castShadows = shadows;
    light.range = 7;
    light.transform.setLocalPosition(x, 2, 0);
    light.transform.updateMatrices();
    return light;
  };

  it('gives each point and spot light its strength in the lights block order', () => {
    const spot = new SpotLight('Torch');
    spot.castShadows = true;
    spot.shadowStrength = 0.5;
    const result = Shadows2DLights.strengths([new DirectionalLight('Sun'), point(false), point(true, 3), spot]);
    expect([...result.point.slice(0, 3)]).toEqual([0, 0.75, 0]);
    expect(result.spot[0]).toBe(0.5);
    expect(result.casting.map((l) => [l.x, l.y, l.range])).toEqual([[3, 2, 7], [0, 0, 25]]);
  });

  it('has nothing to do without lights that cast shadows', () => {
    expect(Shadows2DLights.strengths([point(false)]).casting).toEqual([]);
  });
});
