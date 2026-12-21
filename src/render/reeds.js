import * as THREE from "three";
import { bid, hash } from "../data/index.js";
// Decorative only. The water cells remain available for swimming and building.
export function reeds(v, player, w) {
  if (!w || !player.swimming) {
    if (v.grassBed) v.grassBed.visible = false;
    return;
  }
  if (!v.grassBed) {
    const bed = (v.grassBed = new THREE.InstancedMesh(
      new THREE.BoxGeometry(),
      new THREE.MeshLambertMaterial(),
      180,
    ));
    bed.frustumCulled = false;
    v.scene.add(bed);
  }
  const m = v.grassBed;
  m.visible = true;
  if (v.nextBed > v.elapsed) return;
  v.nextBed = v.elapsed + 0.3;
  const p = player.p;
  let n = 0;
  const a = new THREE.Object3D(),
    color = new THREE.Color();
  for (let x = Math.floor(p.x) - 8; x <= p.x + 8; x++)
    for (let z = Math.floor(p.z) - 8; z <= p.z + 8; z++) {
      const r = hash(x, z, 948);
      if (r < 0.82 || n >= 180) continue;
      for (let y = Math.floor(p.y) + 1; y >= Math.max(1, p.y - 9); y--) {
        const block = bid(w.get(x, y, z));
        if (!block || block === 35) continue;
        if ([5, 6, 7].includes(block) && bid(w.get(x, y + 1, z)) === 35) {
          for (let i = -1; i <= 1; i++) {
            const h = 0.21 + hash(x + i, z, 126) * 0.55;
            a.position.set(x + 0.5 + i * 0.13, y + 1 + h * 0.46, z + r * 0.6);
            a.scale.set(0.1, h, 0.1);
            a.rotation.z = -i * 0.32;
            a.updateMatrix();
            m.setMatrixAt(n, a.matrix);
            m.setColorAt(n++, color.set(i === 0 ? "#61b952" : "#249f79"));
          }
        }
        break;
      }
    }
  m.count = n;
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
}
