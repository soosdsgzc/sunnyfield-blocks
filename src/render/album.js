import * as T from "three";
export function riddleLights(v, g, playing) {
  if (v.signs) v.signs.visible = false;
  if (!playing || !g.album) return;
  const p = g.player.p,
    a = g.album;
  let n = 0;
  for (let i = 0; i < 4; i++) {
    const q = a.locations[i];
    if (!q || a.wins[i] || (i === 3 && !a.wins.slice(0, 3).every(Boolean)))
      continue;
    const focused = g.atlas.goal === "riddle" + i;
    if (Math.hypot(p.x - q.x, p.z - q.z, p.y - q.y) > (focused ? 50 : 10))
      continue;
    if (!v.signs) {
      v.signs = new T.InstancedMesh(
        new T.BoxGeometry(),
        new T.MeshBasicMaterial({ toneMapped: false }),
        120,
      );
      v.signs.frustumCulled = false;
      v.scene.add(v.signs);
    }
    const mesh = v.signs;
    function box(x, y, z, w, h, d, c) {
      mesh.setMatrixAt(
        n,
        new T.Matrix4()
          .makeScale(w, h, d)
          .setPosition(q.x + 0.5 + x, q.y + y, q.z + 0.5 + z),
      );
      mesh.setColorAt(n++, new T.Color(c));
    }
    if (i < 3) {
      box(0, 0.105, 0, 0.86, 0.21, 0.86, 0x673d2b);
      box(0, 0.29, 0, 0.69, 0.17, 0.69, 0xffb335);
      box(0, 0.68, 0, 0.18, 0.78, 0.18, 0x79442d);
      box(0, 1, 0, 0.7, 0.46, 0.7, [0x35cac6, 0xfd7468, 0xab8bff][i]);
      box(0, 1.26, 0, 0.81, 0.1, 0.81, 0x6c3b31);
    } else
      for (let j = -2; j <= 2; j++)
        for (const k of [-1, 1])
          box(j * 0.13, 0.035, k * j * 0.13, 0.14, 0.065, 0.14, 0xffce26);
    const h = (i === 3 ? 0.9 : 1.93) + 0.11 * Math.sin(g.elapsed * 2);
    for (const sign of [-1, 1]) {
      if (sign === 1) box(0, h, 0, 0.2, 0.89, 0.2, 0xffdd36);
      box(sign * 0.23, h, 0, 0.26, 0.19, 0.19, 0xfff484);
      box(0, h, sign * 0.23, 0.19, 0.19, 0.26, 0xfff484);
    }
  }
  if (n) {
    v.signs.visible = true;
    v.signs.count = n;
    v.signs.instanceMatrix.needsUpdate = true;
    v.signs.instanceColor.needsUpdate = true;
  }
}
