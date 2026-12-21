// A tile and its mirror share the same palette. The silhouette is built from
// stepped, overlapping blades, with a small skylight between two clusters.
const palettes = {
  13: ["#397c49", "#498e4e", "#60a657", "#82b961"],
  14: ["#709249", "#85a74e", "#9dbb58", "#b9ce71"],
  73: ["#386451", "#477a60", "#619275", "#80ab89"],
  74: ["#317246", "#40874c", "#5ba154", "#83b961"],
};
export const LEAF_TILES = new Set([13, 14, 53, 73, 74, 77, 78, 79, 80]);
export function paintFoliage(c, tile) {
  const id = tile === 53 ? 13 : ([13, 14, 73, 74][tile - 77] ?? tile);
  const [shade, base, light, tip] = palettes[id];
  c.save();
  if (tile >= 77) {
    c.translate(16, 0);
    c.scale(-1, 1);
  }
  function rect(color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  rect(base, 0, 0, 16, 16);
  function blade(x, y, w, h, color, reverse) {
    c.save();
    c.translate(x + (reverse ? w : 0), y);
    if (reverse) c.scale(-1, 1);
    rect(shade, 1, 2, w - 1, h - 1);
    rect(color, 0, 0, w - 3, 2);
    rect(color, 0, 1, w - 1, h - 3);
    rect(color, 2, 2, w - 2, h - 3);
    rect(color, 4, h - 2, w - 4, 2);
    rect(tip, 1, 0, 3, 1);
    c.restore();
  }
  const pine = id === 73;
  blade(1, 1, 7, pine ? 8 : 6, light, false);
  blade(9, -1, 7, 6, base, true);
  blade(8, 6, 8, 7, light, true);
  blade(-1, 9, 8, 6, base, false);
  rect(light, 0, 10, 4, 2);
  rect(light, 2, 12, 4, 1);
  rect(shade, 11, 14, 3, 1);
  rect(shade, 7, 5, 2, 1);
  rect(shade, 6, 13, 2, 1);
  // Dark seams break up the canopy. Only occasional alternate tiles
  // have a tiny notch at an edge, never a repeating hole in the centre.
  if (tile >= 77) c.clearRect(((tile * 7) % 14) + 1, tile % 2 ? 15 : 0, 1, 1);
  if (tile === 53) {
    rect("#ac4c3e", 3, 10, 3, 3);
    rect("#e66a45", 3, 10, 3, 2);
    rect("#ffd58c", 3, 10, 1, 1);
    rect(shade, 4, 9, 1, 1);
  }
  c.restore();
}
// The distant silhouette should not flicker between tiny holes. Keep near
// cutouts, but blend the transparency back to a continuous canopy at low LOD.
export function softenDistantHoles(context, cell, level) {
  if (level < 1) return;
  for (const id of LEAF_TILES) {
    const x = (id % 16) * cell,
      y = (id >> 4) * cell;
    const pixels = context.getImageData(x, y, cell, cell);
    for (let i = 3; i < pixels.data.length; i += 4)
      pixels.data[i] = Math.round(
        pixels.data[i] +
          (255 - pixels.data[i]) *
            (level === 1 ? 0.49 : level === 2 ? 0.86 : 1),
      );
    context.putImageData(pixels, x, y);
  }
}
