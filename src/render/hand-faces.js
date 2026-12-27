import { BufferAttribute, DynamicDrawUsage, FrontSide, Vector3 } from "three";

// The first-person camera is separate from the main scene and casts no
// shadows. Cull backfaces of the dense grip *only* in that view. Rebuild the
// small index when the local eye moves beyond a conservative safety margin.
// Leave shared third-person and scene geometry completely alone.
const cached = new WeakMap();
function prepare(g) {
  const p = g.attributes.position;
  const ids = g.index
    ? g.index.array.slice()
    : Uint16Array.from({ length: p.count }, (_, i) => i);
  const planes = new Float32Array((ids.length / 3) * 4);
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3();
  for (let j = 0, i = 0; j < ids.length; j += 3, i += 4) {
    a.fromBufferAttribute(p, ids[j]);
    b.fromBufferAttribute(p, ids[j + 1]).sub(a);
    c.fromBufferAttribute(p, ids[j + 2]).sub(a);
    b.cross(c).normalize().toArray(planes, i);
    planes[i + 3] = -b.dot(a);
  }
  if (!g.index) g.setIndex(new BufferAttribute(ids.slice(), 1));
  g.index.setUsage(DynamicDrawUsage);
  g.computeBoundingSphere();
  const store = {
    ids,
    planes,
    eye: new Vector3(1e5, 0, 0),
    margin: g.boundingSphere.radius * 0.17,
  };
  cached.set(g, store);
  return store;
}
const eye = new Vector3();
export function limitGrip(mesh) {
  if (!mesh.isMesh || mesh.material.side !== FrontSide) return;
  const g = mesh.geometry;
  const s = cached.get(g) ?? prepare(g);
  mesh.worldToLocal(eye.set(0, 0, 0));
  if (eye.distanceToSquared(s.eye) < s.margin * s.margin) return;
  s.eye.copy(eye);
  const { ids, planes, margin } = s,
    dst = g.index.array;
  let n = 0;
  for (let j = 0, i = 0; j < ids.length; j += 3, i += 4) {
    if (
      planes[i] * eye.x +
        planes[i + 1] * eye.y +
        planes[i + 2] * eye.z +
        planes[i + 3] <
      -margin
    )
      continue;
    dst[n++] = ids[j];
    dst[n++] = ids[j + 1];
    dst[n++] = ids[j + 2];
  }
  g.setDrawRange(0, n);
  g.index.needsUpdate = true;
}
