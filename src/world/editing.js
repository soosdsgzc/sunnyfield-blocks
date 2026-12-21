import { CHUNK } from "../data/constants.js";

/** A halo cell affects its neighbor's faces/AO only at an actual chunk boundary. */
export function affectedChunks(x, z) {
  const cx = Math.floor(x / CHUNK),
    cz = Math.floor(z / CHUNK);
  const lx = x - cx * CHUNK,
    lz = z - cz * CHUNK;
  const xs = [cx],
    zs = [cz];
  if (lx === 0) xs.push(cx - 1);
  if (lx === CHUNK - 1) xs.push(cx + 1);
  if (lz === 0) zs.push(cz - 1);
  if (lz === CHUNK - 1) zs.push(cz + 1);
  return xs.flatMap((a) => zs.map((b) => `${a},${b}`));
}
