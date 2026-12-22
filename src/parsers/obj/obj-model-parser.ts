import { quat, vec2, vec3 } from 'gl-matrix';
import { MeshData } from '../../core/mesh';
import { ModelData, ModelMaterial } from '../../core/model/model-data';

/** One corner of a face: indices into the file's positions, UVs and normals (-1: none). */
interface Corner {
  position: number;
  uv: number;
  normal: number;
}

/** The faces of one object (or group) drawn with one material. */
interface Part {
  name: string;
  material: string;
  faces: Corner[][];
}

/**
 * Reads a Wavefront OBJ file as a model: each object or group (`o`, `g`), and in it each
 * material (`usemtl`), becomes a mesh on a node of its own, with a material of that name.
 * Faces of any size are fanned into triangles; negative (relative) indices are read; normals
 * missing from the file are made when the mesh is drawn. Materials keep their names only:
 * the `.mtl` file the OBJ names is a separate file, which this does not read.
 */
export class ObjModelParser {
  /** Whether a file looks like OBJ text: vertex lines and faces, and no binary bytes. */
  static isObj(buffer: ArrayBuffer): boolean {
    const head = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 4096));
    if (head.includes(0)) return false;
    const text = new TextDecoder('utf-8').decode(head);
    return /^\s*v\s+-?[\d.]/m.test(text) && !text.includes('<COLLADA');
  }

  /** Parses the text of an OBJ file. Throws when it has no faces. */
  static parse(text: string): ModelData {
    const positions: number[] = [];
    const uvs: number[] = [];
    const normals: number[] = [];
    const parts: Part[] = [];
    let name = 'Object';
    let material = '';
    let part: Part | null = null;

    // A relative index counts back from the last one read; absolute ones start at 1.
    const index = (raw: string | undefined, count: number): number => {
      if (raw === undefined || raw === '') return -1;
      const n = parseInt(raw, 10);
      if (Number.isNaN(n) || n === 0) return -1;
      return n < 0 ? count + n : n - 1;
    };
    const current = (): Part => {
      if (!part) {
        part = { name, material, faces: [] };
        parts.push(part);
      }
      return part;
    };

    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const fields = line.split(/\s+/);
      switch (fields[0]) {
        case 'v':
          positions.push(Number(fields[1]) || 0, Number(fields[2]) || 0, Number(fields[3]) || 0);
          break;
        case 'vt':
          uvs.push(Number(fields[1]) || 0, Number(fields[2]) || 0);
          break;
        case 'vn':
          normals.push(Number(fields[1]) || 0, Number(fields[2]) || 0, Number(fields[3]) || 0);
          break;
        case 'o':
        case 'g':
          name = fields.slice(1).join(' ') || name;
          part = null;
          break;
        case 'usemtl':
          material = fields.slice(1).join(' ');
          part = null;
          break;
        case 'f': {
          const corners = fields.slice(1).map((corner) => {
            const [p, t, n] = corner.split('/');
            return { position: index(p, positions.length / 3), uv: index(t, uvs.length / 2), normal: index(n, normals.length / 3) };
          });
          if (corners.length >= 3 && corners.every((c) => c.position >= 0 && c.position < positions.length / 3)) current().faces.push(corners);
          break;
        }
      }
    }

    const model: ModelData = { nodes: [], meshes: [], skins: [], clips: [], materials: [], images: [], unitScale: 1 };
    const materials = new Map<string, number>();
    const used = parts.filter((p) => p.faces.length > 0);
    if (!used.length) throw new Error('The OBJ file has no faces.');
    const named = new Map<string, number>();
    for (const p of used) named.set(p.name, (named.get(p.name) ?? 0) + 1);

    for (const p of used) {
      const node = {
        // One object drawn with several materials: a node for each, named after both.
        name: (named.get(p.name) ?? 0) > 1 && p.material ? `${p.name} (${p.material})` : p.name,
        parent: -1,
        translation: vec3.create(),
        rotation: quat.create(),
        scale: vec3.fromValues(1, 1, 1),
        mesh: model.meshes.length,
        material: ObjModelParser.material(model, materials, p.material),
      };
      model.nodes.push(node);
      model.meshes.push(ObjModelParser.mesh(p, positions, uvs, normals));
    }
    return model;
  }

  /** The index of a material by name, made the first time (white: the `.mtl` is not read). */
  private static material(model: ModelData, byName: Map<string, number>, name: string): number {
    const known = byName.get(name);
    if (known !== undefined) return known;
    const material: ModelMaterial = { name: name || 'Default', color: [1, 1, 1, 1] };
    model.materials.push(material);
    byName.set(name, model.materials.length - 1);
    return model.materials.length - 1;
  }

  /** The mesh of one part: a vertex for each different corner, faces fanned into triangles. */
  private static mesh(part: Part, positions: number[], uvs: number[], normals: number[]): MeshData {
    const out = new MeshData([]);
    // A mesh has normals from the file only if every corner has one.
    const hasNormals = part.faces.every((f) => f.every((c) => c.normal >= 0 && c.normal < normals.length / 3));
    out.providedNormals = hasNormals;
    const byKey = new Map<string, number>();
    for (const face of part.faces) {
      const corners = face.map((c) => {
        const uv = c.uv >= 0 && c.uv < uvs.length / 2 ? c.uv : -1;
        const normal = hasNormals ? c.normal : -1;
        const key = `${c.position}/${uv}/${normal}`;
        let v = byKey.get(key);
        if (v === undefined) {
          v = out.vertices.length;
          byKey.set(key, v);
          out.vertices.push(vec3.fromValues(positions[c.position * 3], positions[c.position * 3 + 1], positions[c.position * 3 + 2]));
          // OBJ UVs start at the bottom of the image; textures here are uploaded top row first.
          out.uvs.push(uv >= 0 ? vec2.fromValues(uvs[uv * 2], 1 - uvs[uv * 2 + 1]) : vec2.create());
          if (hasNormals) out.normals.push(vec3.fromValues(normals[normal * 3], normals[normal * 3 + 1], normals[normal * 3 + 2]));
        }
        return v;
      });
      for (let k = 1; k + 1 < corners.length; k++) out.indices.push(corners[0], corners[k], corners[k + 1]);
    }
    return out;
  }
}
