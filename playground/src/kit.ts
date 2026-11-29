// What every demo scene gets: the context, a controls panel, and helpers to
// make lit meshes and physics bodies in one line.
import { vec3 } from 'gl-matrix';
import {
  Camera, ColliderBehaviour, ColliderShape, Color, LathePrimitive, LitMaterial, LitShader, Mesh, MeshData,
  MeshRendererBehaviour, PhysicsWorld, RigidBodyBehaviour, RigidBodyType, Scene, SceneEntity,
} from '../../src';

/** The orbit camera: it looks at `target` from `distance`, turned by yaw and pitch (radians). */
export interface Orbit { yaw: number; pitch: number; distance: number; target: vec3 }

export interface Ctx {
  gl: WebGL2RenderingContext;
  scene: Scene;
  camera: Camera;
  orbit: Orbit;
  ui: Panel;
  /** A physics world for this scene (made on first call, destroyed with the scene). */
  physics(): Promise<PhysicsWorld>;
  /** The world ray under a canvas point (client pixels). */
  rayAt(x: number, y: number): { origin: vec3; dir: vec3 };
  /** The background colour as seen (sRGB 0–1), also the fog's if the scene turns fog on. */
  setSky(r: number, g: number, b: number): void;
}

export interface DemoScene {
  id: string;
  title: string;
  subtitle: string;
  /** Where the camera starts. */
  view: { yaw: number; pitch: number; distance: number; target: [number, number, number] };
  build(ctx: Ctx): Promise<void> | void;
  update?(dt: number, time: number): void;
  /** The ground's height under (x, z), if the scene has ground the camera should stay above and follow. */
  groundAt?(x: number, z: number): number | undefined;
  /** A click on the canvas that was not a drag. */
  click?(x: number, y: number): void;
  /** Called before the scene is destroyed. */
  dispose?(): void;
}

// ---- The controls panel ----

export class Panel {
  constructor(private root: HTMLElement) {}

  clear(): void {
    this.root.innerHTML = '';
  }

  group(title: string): void {
    const el = document.createElement('div');
    el.className = 'group';
    el.textContent = title;
    this.root.appendChild(el);
  }

  slider(label: string, value: number, min: number, max: number, step: number, change: (v: number) => void, live = true): HTMLInputElement {
    const row = this.row(label);
    const input = document.createElement('input');
    input.type = 'range';
    Object.assign(input, { min, max, step, value: String(value) });
    const out = document.createElement('output');
    const decimals = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step)));
    const show = () => (out.textContent = Number(input.value).toFixed(decimals));
    show();
    input.addEventListener('input', () => { show(); if (live) change(Number(input.value)); });
    if (!live) input.addEventListener('change', () => change(Number(input.value)));
    row.append(input, out);
    return input;
  }

  check(label: string, value: boolean, change: (v: boolean) => void): HTMLInputElement {
    const row = this.row(label);
    row.classList.add('check');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = value;
    input.addEventListener('change', () => change(input.checked));
    row.appendChild(input);
    return input;
  }

  select<T extends string | number>(label: string, value: T, options: [T, string][], change: (v: T) => void): HTMLSelectElement {
    const row = this.row(label);
    const sel = document.createElement('select');
    for (const [v, name] of options) {
      const o = document.createElement('option');
      o.value = String(v);
      o.textContent = name;
      sel.appendChild(o);
    }
    sel.value = String(value);
    sel.addEventListener('change', () => {
      const found = options.find(([v]) => String(v) === sel.value);
      if (found) change(found[0]);
    });
    row.appendChild(sel);
    return sel;
  }

  buttons(list: [string, () => void][]): void {
    const box = document.createElement('div');
    box.className = 'buttons';
    for (const [label, click] of list) {
      const b = document.createElement('button');
      b.textContent = label;
      b.addEventListener('click', click);
      box.appendChild(b);
    }
    this.root.appendChild(box);
  }

  /** A colour as three sliders would be too much: a hue slider, keeping saturation and value. */
  hue(label: string, hue: number, change: (c: Color) => void): HTMLInputElement {
    return this.slider(label, hue, 0, 360, 1, (h) => change(hsv(h, 0.65, 1)));
  }

  private row(label: string): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'row';
    const l = document.createElement('label');
    l.textContent = label;
    l.title = label;
    row.appendChild(l);
    this.root.appendChild(row);
    return row;
  }
}

// ---- Meshes and bodies ----

export function hsv(h: number, s: number, v: number, a = 1): Color {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return new Color(f(5), f(3), f(1), a);
}

export interface MeshOptions {
  color?: Color | [number, number, number];
  roughness?: number;
  specular?: number;
  position?: [number, number, number];
  scale?: [number, number, number] | number;
  rotation?: [number, number, number];
  receiveShadows?: boolean;
}

export function lit(options: MeshOptions = {}): LitMaterial {
  const m = new LitMaterial();
  const c = options.color ?? [0.8, 0.8, 0.8];
  m.color = c instanceof Color ? c : new Color(c[0], c[1], c[2], 1);
  m.roughness = options.roughness ?? 0.5;
  m.specularStrength = options.specular ?? 0.4;
  return m;
}

/** An entity drawing `data` with a lit material, added to the scene. */
export function meshEntity(ctx: Ctx, name: string, data: MeshData, options: MeshOptions = {}): SceneEntity {
  const e = new SceneEntity(name);
  const p = options.position ?? [0, 0, 0];
  e.transform.setLocalPosition(p[0], p[1], p[2]);
  const s = options.scale ?? 1;
  if (typeof s === 'number') e.transform.setLocalScale(s, s, s);
  else e.transform.setLocalScale(s[0], s[1], s[2]);
  if (options.rotation) e.transform.setLocalRotation(...options.rotation);
  const r = new MeshRendererBehaviour(ctx.gl);
  r.mesh = new Mesh();
  r.mesh.meshData = data;
  r.shader = new LitShader(ctx.gl, lit(options));
  if (options.receiveShadows === false) r.receiveShadows = false;
  e.addBehaviour(r);
  ctx.scene.addEntity(e);
  return e;
}

export interface BodyOptions {
  type?: RigidBodyType;
  friction?: number;
  restitution?: number;
  density?: number;
  mass?: number;
  ccd?: boolean;
}

/** Adds a body (unless fixed and shared) and a collider to an entity. */
export function addBody(e: SceneEntity, shape: ColliderShape, options: BodyOptions = {}): RigidBodyBehaviour | null {
  let body: RigidBodyBehaviour | null = null;
  const type = options.type ?? RigidBodyType.Dynamic;
  if (type !== RigidBodyType.Fixed || options.mass !== undefined) {
    body = new RigidBodyBehaviour();
    body.bodyType = type;
    body.ccd = options.ccd ?? false;
    if (options.mass) body.mass = options.mass;
    e.addBehaviour(body);
  }
  const col = new ColliderBehaviour(shape);
  col.friction = options.friction ?? 0.6;
  col.restitution = options.restitution ?? 0.1;
  col.density = options.density ?? 1;
  e.addBehaviour(col);
  return body;
}

/** The body on an entity, if it has one. */
export function bodyOf(e: SceneEntity): RigidBodyBehaviour | undefined {
  return e.behaviours.find((b) => b instanceof RigidBodyBehaviour) as RigidBodyBehaviour | undefined;
}

// Shared mesh data: made once, reused by every entity (and every scene).
const cache = new Map<string, MeshData>();
const cached = (key: string, make: () => MeshData) => {
  let d = cache.get(key);
  if (!d) cache.set(key, (d = make()));
  return d;
};

/** A cylinder of radius 1 and height 2, centred on the origin. */
export const cylinderData = () => cached('cylinder', () => new LathePrimitive([[0, 1], [1, 1], [1, -1], [0, -1]], 28));
/** A cone of radius 1 and height 2, centred on the origin. */
export const coneData = () => cached('cone', () => new LathePrimitive([[0, 1], [1, -1], [0, -1]], 28));
/** A capsule: radius 1, a cylinder part of height 2 (4 overall). */
export const capsuleData = () =>
  cached('capsule', () => {
    const profile: number[][] = [];
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI / 2 + (i / n) * (Math.PI / 2);
      profile.push([Math.cos(a), -1 + Math.sin(a)]);
    }
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * (Math.PI / 2);
      profile.push([Math.cos(a), 1 + Math.sin(a)]);
    }
    return new LathePrimitive(profile.reverse(), 24);
  });
/** A vase, to show the lathe off (open at the top, standing on y = 0). */
export const vaseData = () =>
  cached('vase', () => new LathePrimitive([[0.42, 1.6], [0.38, 1.55], [0.3, 1.3], [0.45, 1.05], [0.65, 0.6], [0.6, 0.25], [0.45, 0], [0, 0]], 32));
