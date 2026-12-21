import * as THREE from "three";
// A soft sky halo around a deliberately pixel-stepped, hand-painted moon.
export function makeMoon() {
  const image = document.createElement("canvas");
  image.width = image.height = 128;
  const c = image.getContext("2d"),
    halo = c.createRadialGradient(64, 64, 16, 64, 64, 63);
  halo.addColorStop(0, "rgba(174,223,255,.42)");
  halo.addColorStop(0.38, "rgba(127,191,255,.14)");
  halo.addColorStop(1, "rgba(94,161,255,0)");
  c.fillStyle = halo;
  c.fillRect(0, 0, 128, 128);
  const rows = [3, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 3];
  for (let y = 0; y < 12; y++)
    for (let x = rows[y]; x < 12 - rows[y]; x++) {
      const rim = x >= 10 - rows[y] || y > 9;
      const lake =
        (y === 7 && x >= 2 && x <= 4) ||
        (y === 8 && x === 3) ||
        (x === 8 && y === 3) ||
        (x === 6 && y === 9);
      c.fillStyle = lake ? "#bdd9ed" : rim ? "#d6eaff" : "#fff8db";
      c.fillRect(46 + x * 3, 46 + y * 3, 3, 3);
    }
  const map = new THREE.CanvasTexture(image);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(39, 39),
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
  );
}
