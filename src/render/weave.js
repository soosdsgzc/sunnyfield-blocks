import * as T from "three";
import { hash } from "../world/noise.js";
// Shared texture, including the wardrobe preview, so changing outfits
// never allocates a fresh set of GPU maps.
const textures = new Map();
export function weave(strength = 0.09) {
  if (!textures.has(strength)) {
    const pixels = new Uint8Array(16 * 16 * 4);
    for (let i = 0; i < 256; i++) {
      const x = i % 16,
        y = i >> 4;
      const g =
        hash(x, y, 103) * 0.48 +
        hash(x >> 1, y >> 1, 438) * 0.35 +
        ((x + y) % 2) * 0.17;
      const value = Math.round(255 * (1 - strength * g));
      pixels.set([value, value, Math.min(255, value + 1), 255], i * 4);
    }
    const t = new T.DataTexture(pixels, 16, 16);
    t.magFilter = T.NearestFilter;
    t.minFilter = T.NearestMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    textures.set(strength, t);
  }
  return textures.get(strength);
}

// A separate cache keeps the pixel weave on flat props. Convert the linear
// source once, so sRGB decoding neither darkens the cloth nor warms skin.
const curved = new Map();
export function weaveSmooth(strength = 0.09) {
  if (!curved.has(strength)) {
    const bytes = weave(strength).image.data.slice(),
      channel = new T.Color();
    for (let i = 0; i < bytes.length; i++)
      if (i % 4 !== 3)
        bytes[i] = Math.round(
          255 * channel.setRGB(bytes[i] / 255, 0, 0).convertLinearToSRGB().r,
        );
    const t = new T.DataTexture(bytes, 16, 16);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.colorSpace = T.SRGBColorSpace;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    curved.set(strength, t);
  }
  return curved.get(strength);
}
