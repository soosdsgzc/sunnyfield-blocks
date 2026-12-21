import { DIRECTIONS, bid, rot, boxes } from "../data/blocks.js";
import { overlap } from "./physics.js";
export function doors(x, y, z, r) {
  const [dx, dz] = DIRECTIONS[(r + 1) % 4];
  return [141, 142, 143, 144].map((id, i) => [
    x + (i >= 2 ? dx : 0),
    y + (i % 2),
    z + (i >= 2 ? dz : 0),
    id | (r << 8),
  ]);
}
export function doorAt(w, h) {
  const id = h.id,
    r = rot(h.code),
    [dx, dz] = DIRECTIONS[(r + 1) % 4];
  if (id === 140) return [[h.x, h.y, h.z, h.code]];
  if (!(id >= 141 && id <= 144)) return null;
  const group = doors(
    h.x - (id > 142 ? dx : 0),
    h.y - (id === 142 || id === 144 ? 1 : 0),
    h.z - (id > 142 ? dz : 0),
    r,
  );
  if (group.some(([x, y, z]) => !w.loaded(x, z))) return [];
  return group
    .filter(([x, y, z, c]) => (w.get(x, y, z) & 1023) === c)
    .map(([x, y, z]) => [x, y, z, w.get(x, y, z)]);
}
export function toggleDoor(g, h) {
  const parts = doorAt(g.world, h);
  if (!parts) return false;
  if (!parts.length) {
    g.tell("等旁边的地形加载好吧。");
    return true;
  }
  const next = parts.map(([x, y, z, c]) => [x, y, z, c ^ 1024]);
  if (
    next.some(([x, y, z, c]) =>
      boxes(c).some(
        (b) =>
          overlap(g.player.p, x, y, z, b) ||
          g.occupiedByAdventure(x, y, z, b) ||
          g.animals.some(
            (a) =>
              Math.abs(x + 0.5 - a.x) < 0.77 &&
              Math.abs(z + 0.5 - a.z) < 0.77 &&
              Math.abs(a.y - y) < 1,
          ),
      ),
    )
  ) {
    g.tell("门边有人或小动物，先让一让吧。");
    return true;
  }
  for (const part of next) g.modify(...part);
  g.audio.sound("door");
  return true;
}
