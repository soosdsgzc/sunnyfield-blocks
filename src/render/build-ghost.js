import * as T from "three";
import { BLOCKS, boxes, bid } from "../data/index.js";
export function ghostAt(g, h) {
  const v = g.visuals;
  if (!v?.scene) return;
  if (v.singleGhost) v.singleGhost.visible = false;
  const id = g.current()?.id,
    b = BLOCKS[id];
  if (
    !h?.normal ||
    !b ||
    b.hidden ||
    g.mine ||
    g.inspection ||
    b.shape === "plant" ||
    (!g.sneaking && BLOCKS[h.id]?.use)
  )
    return;
  const x = h.x + h.normal.x,
    y = h.y + h.normal.y,
    z = h.z + h.normal.z;
  if (
    g.world.get(x, y, z) ||
    (Math.hypot(g.player.p.x - x - 0.5, g.player.p.z - z - 0.5) < 0.83 &&
      y >= g.player.p.y - 1 &&
      y < g.player.p.y + 1.8)
  )
    return;
  if (!v.singleGhost) {
    v.singleGhost = new T.InstancedMesh(
      new T.BoxGeometry(),
      new T.MeshBasicMaterial({
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
      32,
    );
    v.singleGhost.frustumCulled = false;
    v.scene.add(v.singleGhost);
  }
  const mesh = v.singleGhost,
    parts = boxes(
      id | ((Math.round(-g.player.yaw / (Math.PI / 2)) & 3) << 8),
      true,
    );
  let i = 0;
  for (const [a, b, c, A, B, C] of parts)
    mesh.setMatrixAt(
      i++,
      new T.Matrix4()
        .makeScale((A - a) * 0.98, (B - b) * 0.98, (C - c) * 0.98)
        .setPosition(x + (A + a) / 2, y + (B + b) / 2, z + (C + c) / 2),
    );
  mesh.instanceMatrix.needsUpdate = true;
  mesh.count = i;
  mesh.visible = true;
  mesh.material.color.set(b.color);
}
