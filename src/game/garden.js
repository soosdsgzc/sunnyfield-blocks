import { bid } from "../data/blocks.js";
import { homeAura } from "./campaign.js";
export function nextGrowth(g, x, y, z, crop) {
  let speed = homeAura(g, { x, y, z }) ? 2 : 1;
  for (const [a, b] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ])
    if (bid(g.world.get(x + a, y - 1, z + b)) === 35) {
      speed *= 1.5;
      break;
    }
  return g.elapsed + crop.seconds / speed;
}
