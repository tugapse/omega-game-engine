import { vec3 } from 'gl-matrix';
import { MeshData } from '../core/mesh';
import { PackedMeshData } from '../core/packed-mesh';
import { LineSink, TriangleSink } from './gizmo-shapes';

/** The triangles of any mesh, however it keeps its vertices. */
export class MeshTriangles {
  private readonly vertices: number;
  private readonly corners: number;
  private readonly vertex: (index: number) => vec3;
  private readonly corner: (at: number) => number;

  constructor(mesh: MeshData) {
    if (mesh instanceof PackedMeshData) {
      const { packedVertices, packedIndices, layout } = mesh;
      this.vertices = mesh.vertexCount;
      this.corners = packedIndices.length;
      this.corner = (at) => packedIndices[at];
      this.vertex = (index) => {
        const at = index * layout.floats + layout.position;
        return [packedVertices[at], packedVertices[at + 1], packedVertices[at + 2]];
      };
      return;
    }
    const { vertices, indices } = mesh;
    this.vertices = vertices.length;
    this.corners = indices?.length || vertices.length;
    this.corner = indices?.length ? (at) => indices[at] : (at) => at;
    this.vertex = (index) => vertices[index];
  }

  faces(triangle: TriangleSink): void {
    for (let i = 0; i + 2 < this.corners; i += 3) {
      triangle(this.vertex(this.corner(i)), this.vertex(this.corner(i + 1)), this.vertex(this.corner(i + 2)));
    }
  }

  /** Every edge once: two triangles share most of them. */
  edges(line: LineSink): void {
    const drawn = new Set<number>();
    for (let i = 0; i + 2 < this.corners; i += 3) {
      for (let side = 0; side < 3; side++) {
        const from = this.corner(i + side), to = this.corner(i + ((side + 1) % 3));
        const key = Math.min(from, to) * this.vertices + Math.max(from, to);
        if (drawn.has(key)) continue;
        drawn.add(key);
        line(this.vertex(from), this.vertex(to));
      }
    }
  }
}
