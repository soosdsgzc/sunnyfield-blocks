// A player edit retires the cell, even if they replant wheat.
export function loadCoop(town, save) {
  town.plots = {};
  town.stores = {};
  for (const [key, v] of Object.entries(save?.plots || {}).slice(-4096))
    if (/^-?\d{1,6},\d{1,3},-?\d{1,6}$/.test(key) && v === true)
      town.plots[key] = true;
  for (const [key, v] of Object.entries(save?.stores || {}).slice(-1024)) {
    if (!/^-?\d{1,6},-?\d{1,6}$/.test(key) || !v) continue;
    const amount = (n, max) =>
      Number.isInteger(n) && n >= 0 && n <= max ? n : 0;
    town.stores[key] = { grain: amount(v.grain, 8), bread: amount(v.bread, 6) };
  }
}
export function stock(g) {
  const v = g.village;
  return v && g.town.stores?.[v.x + "," + v.z];
}
export function workFarm(g, dt) {
  const v = g.village,
    w = g.world;
  if (!v || !w.edits || !g.residents.some((m) => m.i === 0 && m.working))
    return;
  g.workWait = (g.workWait ?? 3) - dt;
  if (g.workWait > 0) return;
  g.workWait = 6;
  const bin = (g.town.stores[v.x + "," + v.z] ??= { grain: 0, bread: 0 });
  if (
    bin.grain >= 2 &&
    bin.bread < 6 &&
    g.residents.some((m) => m.i === 1 && m.working)
  ) {
    bin.grain -= 2;
    bin.bread++;
    g.changed();
    const b = g.residents.find((m) => m.i === 1);
    g.visuals.burst(
      Math.floor(b.x),
      Math.floor(b.y) + 1,
      Math.floor(b.z),
      "#ffcc58",
    );
    if (Math.hypot(b.x - g.player.p.x, b.z - g.player.p.z) < 7)
      g.tell("栗子的特价面包出炉了！");
  }
  if (bin.grain >= 8 || Object.keys(g.entities).length >= 19999) return;
  for (const dx of [-4, -3, -5, -2]) {
    const x = v.x + dx,
      z = v.z + 27,
      y = v.y + 1,
      k = x + "," + y + "," + z;
    if (
      !w.loaded(x, z) ||
      w.get(x, y - 1, z) !== 40 ||
      w.get(x, y, z) !== 42 ||
      g.entities[k] ||
      w.edits.has(x + "," + (y - 1) + "," + z) ||
      (w.edits.has(k) && !g.town.plots[k])
    )
      continue;
    if (!g.modify(x, y, z, 41)) continue;
    g.town.plots[k] = true;
    g.entities[k] = { type: "growth", id: 41, due: g.elapsed + 38 };
    bin.grain++;
    g.visuals.burst(x, y, z, "#f8c858");
    if (Math.hypot(g.player.p.x - x, g.player.p.z - z) < 7)
      g.tell("芽芽收了麦子，又种下新苗！");
    break;
  }
}
