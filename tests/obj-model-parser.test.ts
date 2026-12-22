import { describe, expect, it } from 'vitest';
import { ObjModelParser } from '../src/parsers/obj/obj-model-parser';

const bytes = (text: string) => new TextEncoder().encode(text).buffer as ArrayBuffer;

const TWO_MATERIALS = `
# a quad and a triangle, two materials, one object
mtllib box.mtl
o Box
v 0 0 0
v 1 0 0
v 1 1 0
v 0 1 0
vt 0 0
vt 1 0
vt 1 1
vt 0 1
vn 0 0 1
usemtl Red
f 1/1/1 2/2/1 3/3/1 4/4/1
usemtl Blue
f -4/-4/-1 -3/-3/-1 -2/-2/-1
`;

describe('ObjModelParser', () => {
  it('makes a node and a mesh for each material of an object', () => {
    const model = ObjModelParser.parse(TWO_MATERIALS);
    expect(model.nodes.map((n) => [n.name, n.mesh, n.material, n.parent])).toEqual([['Box (Red)', 0, 0, -1], ['Box (Blue)', 1, 1, -1]]);
    expect(model.materials.map((m) => m.name)).toEqual(['Red', 'Blue']);
    expect(model.meshes[0].indices).toEqual([0, 1, 2, 0, 2, 3]);
    expect(model.meshes[1].indices).toEqual([0, 1, 2]);
    expect(model.meshes[0].providedNormals).toBe(true);
  });

  it('reads relative indices, and turns the UVs to the top-row-first images', () => {
    const blue = ObjModelParser.parse(TWO_MATERIALS).meshes[1];
    expect(Array.from(blue.vertices[0])).toEqual([0, 0, 0]);
    expect(Array.from(blue.uvs[0])).toEqual([0, 1]);
    expect(Array.from(blue.normals[0])).toEqual([0, 0, 1]);
  });

  it('leaves normals to be made when the file has none, and names groups', () => {
    const model = ObjModelParser.parse('v 0 0 0\nv 1 0 0\nv 0 1 0\ng Leaf\nf 1 2 3\ng Stem\nf 1//1 2//1 3//1\n');
    expect(model.nodes.map((n) => n.name)).toEqual(['Leaf', 'Stem']);
    expect(model.meshes.every((m) => !m.providedNormals && m.normals.length === 0)).toBe(true);
    expect(model.materials).toEqual([{ name: 'Default', color: [1, 1, 1, 1] }]);
  });

  it('refuses a file without faces', () => {
    expect(() => ObjModelParser.parse('v 0 0 0\n')).toThrowError(/no faces/);
  });

  it('tells OBJ text from other models', () => {
    expect(ObjModelParser.isObj(bytes(TWO_MATERIALS))).toBe(true);
    expect(ObjModelParser.isObj(bytes('<?xml version="1.0"?><COLLADA>v 1 2 3</COLLADA>'))).toBe(false);
    expect(ObjModelParser.isObj(new Uint8Array([0x4b, 0x61, 0, 0x76, 0x20, 0x31]).buffer)).toBe(false);
  });
});
