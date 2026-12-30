---
title: Shapes and materials
---

# Shapes and materials

A mesh says what shape a thing has, and a material what it is made of. A `MeshRendererBehaviour` puts the two together.

## Ready-made shapes

```ts
import { Color, CubePrimitive, LathePrimitive, PlanePrimitive, QuadPrimitive, SpherePrimitive } from 'omega-game-engine';

addMesh('Cube', new CubePrimitive(1), new Color(0.8, 0.3, 0.2));
addMesh('Ball', new SpherePrimitive(0.5), new Color(0.2, 0.4, 0.8));
addMesh('Sign', new QuadPrimitive(1), new Color(1, 1, 1));
addMesh('Floor', new PlanePrimitive(), new Color(0.4, 0.45, 0.4)).transform.setLocalScale(20, 1, 20);

// A profile, turned about the y axis: a bottle, a vase, a chess piece.
const profile = [[0, 0], [0.4, 0], [0.45, 0.3], [0.15, 0.7], [0.2, 1]];
addMesh('Vase', new LathePrimitive(profile, 32), new Color(0.7, 0.4, 0.2));
```

## A shape of your own

Corners, and three numbers for each triangle, counter-clockwise as seen from the front:

```ts
import { MeshData } from 'omega-game-engine';

const roof = new MeshData(
  [[-1, 0, 0], [1, 0, 0], [0, 1, 0]],
  undefined, // the normals: worked out below
  [[0, 0], [1, 0], [0.5, 1]],
  [0, 1, 2],
);
roof.calculateNormals();
addMesh('Roof', roof, new Color(0.6, 0.2, 0.15));
```

## Materials

| Material | For |
| :--- | :--- |
| `LitMaterial` with `LitShader` | Nearly everything: it answers to light |
| `UnlitMaterial` with `UnlitShader` | A picture as it is: signs, screens, things that glow |
| `GraphMaterial` with `GraphShader` | One made by you, such as [a shader graph](#a-shader-of-your-own) |

```ts
import { LitMaterial, LitShader, MeshRendererBehaviour, Resources } from 'omega-game-engine';

const textures = Resources.for(gl);
const brick = new LitMaterial();
brick.mainTex = await textures.getTexture('textures/brick.jpg');
brick.normalTex = await textures.getTexture('textures/brick-normal.jpg');
brick.roughness = 0.9;
brick.uvScale.x = 4; // repeats four times each way
brick.uvScale.y = 4;

const wall = addMesh('Wall', new CubePrimitive(2), new Color(1, 1, 1));
wall.getBehaviour(MeshRendererBehaviour)!.shader = new LitShader(gl, brick);
```

| Field of `LitMaterial` | What it does |
| :--- | :--- |
| `color` | Tints the texture. Below 1, the alpha lets things show through |
| `roughness` | 0 is polished, 1 is chalk |
| `specularStrength` | How strong the shine of the lights is |
| `emissiveColor`, `emissiveStrength` | The light it gives of itself, seen in the dark. Over 1 it glows, with bloom. It lights nothing else: put a light beside it |
| `reflection` and `metallic` | It mirrors [the sky or the room](sky-water-and-reflections.md); metals tint what they mirror |
| `alphaCutoff` | Throws away the clear parts of the texture: leaves, fences, hair |
| `normalTex`, `roughnessTex`, `aoTex`, `specularTex`, `emissiveTex` | Detail that is not in the shape |

Change a field whenever you like: the next frame shows it. A material used by several entities changes in all of them.

A shader can be shared too, by renderers of any kind: a plain mesh, an animated character and a field of instances may all draw with the same `LitShader`. Each keeps its own mesh, and asks the shader for what it needs.

## Many of the same

A thousand stones as entities are a thousand draws. As instances, they are one:

```ts
import { INSTANCE_FLOATS, InstancedMeshRendererBehaviour, Instancing, Mesh, SceneEntity } from 'omega-game-engine';

const stones = new InstancedMeshRendererBehaviour(gl);
stones.mesh = new Mesh();
stones.mesh.meshData = new SpherePrimitive(0.2, 8, 6);
stones.shader = new LitShader(gl, new LitMaterial());

const count = 1000;
const places = new Float32Array(count * INSTANCE_FLOATS);
for (let i = 0; i < count; i++) {
  const [x, z] = [Math.random() * 100 - 50, Math.random() * 100 - 50];
  const turn = Math.random() * Math.PI * 2; // radians
  Instancing.pack(places, i, x, 0, z, turn, 1, 0.5 + Math.random()); // width and height
}
stones.setInstances(places);

const field = new SceneEntity('Stones');
field.addBehaviour(stones);
scene.addEntity(field);
```

## A shader of your own

The editor's shader graphs end up as a `CompiledShaderGraph`: a little GLSL, and the values each material can change. You can write one by hand, and lights, shadows, fog and instances keep working.

```ts
import { CompiledShaderGraph, GraphMaterial, GraphShader } from 'omega-game-engine';

const stripes: CompiledShaderGraph = {
  version: 1,
  mode: 'lit',
  declarations: 'uniform vec4 p_color;\nuniform float p_bands;',
  body: `
    float band = step(0.5, fract(i.uv.y * p_bands + i.time * 0.2));
    o.baseColor = mix(p_color.rgb, vec3(1.0), band);
    o.roughness = 0.4;`,
  properties: [
    { name: 'Color', uniform: 'p_color', type: 'color', default: [0.1, 0.35, 0.8, 1] },
    { name: 'Bands', uniform: 'p_bands', type: 'float', default: [8] },
  ],
};

const paint = new GraphMaterial();
paint.graph = stripes;
paint.values = { Bands: [12] };
const pole = addMesh('Pole', new CubePrimitive(1), new Color(1, 1, 1));
pole.getBehaviour(MeshRendererBehaviour)!.shader = new GraphShader(gl, paint);
```

For a value that every such shader reads, such as the wind, use `ShaderGlobals.set`.

A `Shader` written whole, from `#version` to `main`, has to give its colour in linear light: the engine draws the scene in it, and only the last copy to the screen makes it sRGB. Turn the colours you pick into linear ones at the end, `fragColor = vec4(pow(color, vec3(2.2)), alpha);`, or they come out washed out. In a `CompiledShaderGraph` this is done for you.

## Several layers in one place

An effect such as a hologram is the same mesh drawn a few times: its depth first, then a see-through body, then its lines. The renderer says how each one is drawn:

| Field of `MeshRendererBehaviour` | What it does |
| :--- | :--- |
| `drawPrimitiveType` | `TRIANGLES`, or `LINES` and `POINTS` for a mesh whose indices are pairs or single corners. Set it before the renderer starts |
| `writeColor` | Off, it is not seen but still hides what is behind it |
| `writeToDepthBuffer` | Off, it does not hide what is behind it, as light should not |
| `depthOffsetFactor`, `depthOffsetUnits` | Push its faces back a little, so that lines on them do not flicker |
| `sortOrder` | Among transparent layers, the lower is drawn first |

## Good to know

- `CubePrimitive` and `SpherePrimitive` take a size: without it they are 2 m across.
- Built-in textures need no file: `builtin://white`, `builtin://black`, `builtin://normal`.
- A texture that cannot be read shows magenta, and the game goes on.
