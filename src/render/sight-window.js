import { Frustum, Matrix4, Vector3 } from "three";

// Conservative render-only culling. The four side planes of a perspective
// frustum pass through the eye. For world point X, moving the eye by D
// and a unit normal by E can change the plane test by at most
// |D|+|E|*|X-eye|. Keep that margin plus wind displacement around each face.
// Shadow ranges are built independently, including off-camera casters.
const travel = 1.125,
  turn = 0.107,
  breeze = 0.16;
export class SightWindow {
  constructor() {
    this.current = new Frustum();
    this.frozen = new Frustum();
    this.matrix = new Matrix4();
    this.eye = new Vector3();
    this.epoch = 0;
  }
  follow(cam) {
    cam.updateMatrixWorld();
    this.current.setFromProjectionMatrix(
      this.matrix.multiplyMatrices(
        cam.projectionMatrix,
        cam.matrixWorldInverse,
      ),
    );
    if (
      this.epoch &&
      this.eye.distanceToSquared(cam.position) < travel * travel
    ) {
      let keep = true;
      for (let i = 0; i < 4; i++)
        if (
          this.current.planes[i].normal.distanceToSquared(
            this.frozen.planes[i].normal,
          ) >=
          turn * turn
        )
          keep = false;
      if (keep) return;
    }
    this.frozen.copy(this.current);
    this.eye.copy(cam.position);
    this.epoch++;
  }
  // Negative means outside for the whole lifetime of the window, zero
  // inside. Otherwise test only the planes that cross this chunk.
  region(sphere) {
    if (!sphere || sphere.radius < 0) return 0;
    const p = sphere.center,
      guard =
        travel +
        breeze +
        (1 + turn) * sphere.radius +
        turn * this.eye.distanceTo(p);
    let mask = 0;
    for (let k = 0; k < 4; k++) {
      const d = this.frozen.planes[k].distanceToPoint(p);
      if (d < -guard) return -1;
      if (d < guard) mask |= 1 << k;
    }
    return mask;
  }
  hidden(data, j, mask) {
    if (mask < 0) return true;
    const x = data[j],
      y = data[j + 1],
      z = data[j + 2],
      dx = x - this.eye.x,
      dy = y - this.eye.y,
      dz = z - this.eye.z;
    const reach =
      travel +
      breeze +
      (1 + turn) * data[j + 3] +
      turn * Math.sqrt(dx * dx + dy * dy + dz * dz);
    for (let k = 0; k < 4; k++)
      if (mask & (1 << k)) {
        const plane = this.frozen.planes[k],
          n = plane.normal;
        if (x * n.x + y * n.y + z * n.z + plane.constant < -reach) return true;
      }
    return false;
  }
}
// Four vertices per face. Cover diagonals, crossed plants and shaped props
// without assuming that an edge is axis-aligned or a rectangle.
export function quadSpheres(pos, source) {
  const result = new Float32Array((source.length / 6) * 4);
  for (let j = 0, i = 0; j < source.length; j += 6, i += 4) {
    const a = source[j] * 3;
    let sum = 0;
    for (let c = 0; c < 3; c++) {
      const k = a + c,
        lo = Math.min(pos[k], pos[k + 3], pos[k + 6], pos[k + 9]),
        hi = Math.max(pos[k], pos[k + 3], pos[k + 6], pos[k + 9]);
      result[i + c] = (lo + hi) * 0.5;
      sum += (hi - lo) * (hi - lo);
    }
    result[i + 3] = 0.5 * Math.sqrt(sum);
  }
  return result;
}
