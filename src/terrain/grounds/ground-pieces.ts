/** Things that lie on a ground, drawn one by one over it: stones and leaves. */
import { GroundField, Rgb } from './ground-field';

export interface StoneLook {
  /** How many, and their radii as parts of the side. */
  count: number;
  radius: readonly [number, number];
  /** From round (0) to broken, with flat faces (1). */
  broken: number;
  /** How far they stand out, and how high their feet are: the later ones lie on the earlier. */
  tall: number;
  base: readonly [number, number];
  colors: readonly Rgb[];
  roughness?: number;
}

export interface LeafLook {
  count: number;
  length: readonly [number, number];
  /** Over the length: needles are thin. */
  width: number;
  base: readonly [number, number];
  colors: readonly Rgb[];
}

export class GroundPieces {
  /** Stones, each with its own outline, tone and tilt, and a shade round its foot. */
  static stones(field: GroundField, { count, radius, broken, tall, base, colors, roughness = 0.85 }: StoneLook): void {
    const { size, random, heights } = field;
    for (let n = 0; n < count; n++) {
      // Small ones are the more common.
      const r = (radius[0] + (radius[1] - radius[0]) * Math.pow(random(), 2)) * size, cx = random() * size, cy = random() * size, turn = random() * 6.283, flat = 0.62 + random() * 0.36, cos = Math.cos(turn), sin = Math.sin(turn);
      const color = colors[Math.floor(random() * colors.length)], tone = 0.78 + random() * 0.4, foot = base[0] + (base[1] - base[0]) * (n / count), high = tall * (0.6 + random() * 0.6) * Math.min(1, 0.45 + r / (radius[1] * size));
      const tilt = [(random() - 0.5) * 0.5, (random() - 0.5) * 0.5], waves = [random() * 6.283, random() * 6.283, random() * 6.283];
      // Broken ones are cut along a few lines, each its own way.
      const cuts = Array.from({ length: 6 }, (_, k) => { const a = (k + random() * 0.8) * 1.047; return [Math.cos(a), Math.sin(a), 0.62 + random() * 0.38]; });
      const reach = Math.ceil(r * 1.45);
      for (let y = -reach; y <= reach; y++) {
        for (let x = -reach; x <= reach; x++) {
          const px = (x * cos + y * sin) / r, py = (y * cos - x * sin) / (r * flat), a = Math.atan2(py, px), round = Math.hypot(px, py) * (1 + 0.09 * Math.sin(2 * a + waves[0]) + 0.06 * Math.sin(3 * a + waves[1]) + 0.03 * Math.sin(5 * a + waves[2]));
          let cut = 0;
          for (const c of cuts) cut = Math.max(cut, (px * c[0] + py * c[1]) / c[2]);
          const d = round + (cut - round) * broken;
          if (d > 1.4) continue;
          const i = field.index(Math.floor(cx) + x, Math.floor(cy) + y);
          if (d >= 1) {
            if (heights[i] < foot + high * 0.5) field.shade(i, 0.62 + 0.38 * Math.min((d - 1) / 0.4, 1));
            continue;
          }
          const dome = broken > 0.5 ? Math.min((1 - d) * 2.4, 1) : Math.sqrt(1 - d * d), h = foot + high * dome * (1 + (px * tilt[0] + py * tilt[1]) * 0.7);
          if (h <= heights[i]) continue;
          heights[i] = Math.min(h, 1);
          const u = (cx + x) / size, v = (cy + y) / size, grain = field.at(u, v, 128) * 0.16 + field.at(u, v, 32) * 0.12;
          field.paint(i, color, tone * (0.66 + 0.38 * dome) * (1 + grain));
          field.roughness[i] = roughness;
        }
      }
    }
  }

  /** Fallen leaves or needles: bent, with a vein, and lit on one half. */
  static leaves(field: GroundField, { count, length, width, base, colors }: LeafLook): void {
    const { size, random, heights } = field;
    for (let n = 0; n < count; n++) {
      const long = (length[0] + (length[1] - length[0]) * random()) * size, half = Math.max((long * width) / 2, 0.6), cx = random() * size, cy = random() * size, turn = random() * 6.283, cos = Math.cos(turn), sin = Math.sin(turn), bend = (random() - 0.5) * 0.5;
      const color = colors[Math.floor(random() * colors.length)], tone = 0.62 + 0.55 * random() * (0.5 + n / count / 2), foot = base[0] + (base[1] - base[0]) * (n / count), curl = random() * 0.09, reach = Math.ceil(long * 0.62);
      for (let y = -reach; y <= reach; y++) {
        for (let x = -reach; x <= reach; x++) {
          const t = (x * cos + y * sin) / long + 0.5;
          if (t < 0 || t > 1) continue;
          const w = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.8) * half, s = (y * cos - x * sin - bend * long * (t - 0.5) ** 2) / Math.max(w, 0.5);
          if (Math.abs(s) > 1.35) continue;
          const i = field.index(Math.floor(cx) + x, Math.floor(cy) + y);
          if (Math.abs(s) > 1) { if (heights[i] < foot) field.shade(i, 0.8); continue; }
          const h = foot + curl * Math.abs(s) + 0.03;
          if (h <= heights[i]) continue;
          heights[i] = h;
          field.paint(i, color, tone * (Math.abs(s) < 0.14 && half > 2 ? 0.78 : 1) * (s > 0 ? 1.08 : 0.92));
          field.roughness[i] = 0.8;
        }
      }
    }
  }
}
