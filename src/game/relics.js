import { bid, BLOCKS } from "../data/blocks.js";
import { occupied } from "./physics.js";
export function useRelic(g, h) {
  const { x, y, z, id } = h,
    w = g.world;
  if (id === 65 || id === 66) {
    const target = w.sites?.[id === 65 ? 5 : 3];
    if (!target) return;
    const dest = {
      x: target.x + 0.5,
      y: target.y + 1,
      z: target.z + (id === 65 ? 3.5 : 2.5),
    };
    if (
      !w.loaded(dest.x, dest.z) ||
      !BLOCKS[bid(w.get(target.x, target.y, Math.floor(dest.z)))]?.solid ||
      occupied(w, dest)
    ) {
      g.tell("落脚点还没准备好，请先清空星台上方。");
      return;
    }
    g.player.reset(dest);
    g.fallPeak = dest.y;
    g.player.yaw = 0;
    g.player.pitch = -0.15;
    g.world.stream(dest.x, dest.z);
    g.changed();
    g.audio.sound("quest");
    g.tell(
      id === 65 ? "到达流云星环！脚下的紫色星台能送你回去。" : "回到霜冠遗城",
    );
    return;
  }
  if (id === 64) {
    g.tell("找找宝箱两边，点亮两盏菱形灯！");
    return;
  }
  if (id === 62) {
    g.tell("这盏灯已经亮啦！");
    return;
  }
  const f = [...w.features.values()].find(
    (f) =>
      f.type === "treasure" &&
      f.z === z &&
      f.y + 2 === y &&
      Math.abs(x - f.x) === 2,
  );
  if (!f) return;
  g.modify(x, y, z, 62);
  g.visuals.burst(x, y, z, "#67fdd4", 8);
  if (bid(w.get(2 * f.x - x, y, z)) !== 62) {
    g.audio.sound("pickup");
    g.tell("亮起 1 / 2 · 再点亮另一边！");
    return;
  }
  const key = [f.x, y - 1, z].join(",");
  if (bid(w.get(f.x, y - 1, z)) !== 64) return;
  g.entities[key] = structuredClone(
    w.generatedEntities.get(key) || {
      type: "chest",
      slots: Array(27).fill(null),
    },
  );
  g.modify(f.x, y - 1, z, 32);
  g.audio.sound("quest");
  g.tell("两盏灯都亮啦！打开宝箱看看吧。");
}
