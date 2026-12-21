import * as THREE from "three";

// EdgesGeometry emits unindexed pairs. Keep the original positions and only
// change the index list when an edge enters or leaves the safe projection.
export function protectOutline(lines) {
  const g = lines.geometry,
    pos = g.getAttribute("position");
  const ids = new THREE.BufferAttribute(new Uint16Array(pos.count), 1);
  ids.setUsage(THREE.DynamicDrawUsage);
  g.setIndex(ids);
  const a = new THREE.Vector3(),
    b = new THREE.Vector3();
  const inverse = new THREE.Quaternion();
  function cameraPoint(p, i, camera) {
    return p
      .fromBufferAttribute(pos, i)
      .multiply(lines.scale)
      .add(lines.position)
      .sub(camera.position)
      .applyQuaternion(inverse);
  }
  return function update(camera) {
    if (!lines.visible) return;
    inverse.copy(camera.quaternion).invert();
    const projection = camera.projectionMatrix.elements;
    const margin = Math.max(camera.near * 2, 0.12);
    let n = 0,
      changed = false;
    for (let i = 0; i < pos.count; i += 2) {
      cameraPoint(a, i, camera);
      cameraPoint(b, i + 1, camera);
      // Never project a segment across the eye or almost on the near plane.
      if (a.z >= -margin || b.z >= -margin) continue;
      // A close edge can still span the viewport even with both ends in front.
      const width = Math.abs((a.x / a.z - b.x / b.z) * projection[0]);
      const height = Math.abs((a.y / a.z - b.y / b.z) * projection[5]);
      if (width >= 1.85 || height >= 1.85) continue;
      if (ids.array[n] !== i || ids.array[n + 1] !== i + 1) changed = true;
      ids.array[n++] = i;
      ids.array[n++] = i + 1;
    }
    if (changed) ids.needsUpdate = true;
    g.setDrawRange(0, n);
  };
}
