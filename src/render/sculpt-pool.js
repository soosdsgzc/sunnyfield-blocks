import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { weaveSmooth } from "./weave.js";
import { emissiveBloom } from "./bloom.js";
const shapes = new Map(),
  flash = new T.Color("#fff5dc");
import { TOY } from "./performance.js";
export function prototype(shape, tier = "medium") {
  const key = tier + shape;
  if (shapes.has(key)) return shapes.get(key);
  const [n, m] = TOY[tier].segments;
  let g;
  switch (shape) {
    case "sphere":
      g = new T.SphereGeometry(0.5, n, m);
      break;
    case "capsule":
      g = new T.CapsuleGeometry(0.32, 0.36, m / 2, n, 1).scale(
        1 / 0.64,
        1,
        1 / 0.64,
      );
      break;
    case "dome":
      g = new T.SphereGeometry(0.5, n, m - 2, 0, Math.PI * 2, 0, Math.PI * 0.5)
        .scale(1, 2, 1)
        .translate(0, -0.5, 0);
      break;
    case "cone":
      g = new T.ConeGeometry(0.5, 1, n);
      break;
    case "cylinder":
      g = new T.CylinderGeometry(0.47, 0.5, 1, n);
      break;
    case "skirt":
      g = new T.CylinderGeometry(0.32, 0.5, 1, n);
      break;
    case "crystal":
      g = new T.OctahedronGeometry(0.5);
      break;
    case "torus":
      g = new T.TorusGeometry(0.39, 0.11, 6, n + 2);
      break;
    case "leaf": {
      // Convex central ridge, cupped tip and a folded back. Closed so it casts from both sides.
      g = new T.BufferGeometry();
      g.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          [
            0, -0.5, 0, -0.5, -0.11, 0, -0.37, 0.22, 0.14, 0, 0.5, 0.43, 0.37,
            0.22, 0.14, 0.5, -0.11, 0, 0, 0, -0.44, 0, 0, 0.32,
          ],
          3,
        ),
      );
      const ix = [];
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6;
        ix.push(6, i, j, 7, j, i);
      }
      g.setIndex(ix);
      g.computeVertexNormals();
      break;
    }
    case "tail": {
      // Smooth, tapered profile with five pigment bands. Colour belongs
      // to the tube, so adjacent rings cannot pull apart when the tip lifts.
      const spine = new T.CatmullRomCurve3([
        new T.Vector3(0, 0, 0),
        new T.Vector3(-0.247, 0.088, 0.247),
        new T.Vector3(-0.435, 0.25, 0.368),
        new T.Vector3(-0.541, 0.486, 0.379),
        new T.Vector3(-0.485, 0.729, 0.27),
      ]);
      const steps = 5 * (tier === "low" ? 3 : 5),
        colors = [];
      g = new T.TubeGeometry(spine, steps, 1, n, false);
      const p = g.attributes.position,
        normal = g.attributes.normal;
      const maple = new T.Color("#f3994e"),
        cocoa = new T.Color("#663630");
      for (let j = 0; j <= steps; j++) {
        const u = j / steps,
          c = spine.getPointAt(u);
        const r =
          (0.112 + 0.075 * Math.sin(u * Math.PI * 0.926)) *
          Math.sqrt(1 - Math.pow(u, 13));
        const tint = Math.min(4, Math.floor(u * 5)) % 2 ? maple : cocoa;
        for (let k = 0; k <= n; k++) {
          const i = j * (n + 1) + k;
          p.setXYZ(
            i,
            c.x + r * normal.getX(i),
            c.y + r * normal.getY(i),
            c.z + r * normal.getZ(i),
          );
          colors.push(tint.r, tint.g, tint.b);
        }
      }
      g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      g.computeVertexNormals();
      break;
    }
    case "fin": {
      // Sweep a soft teardrop out from the shoulder. Local +Y points
      // towards the tip; the same closed surface mirrors by rotation.
      g = new T.SphereGeometry(0.5, n, m);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i),
          u = y + 0.5;
        p.setXYZ(
          i,
          x * (1.32 - 0.86 * u),
          y,
          z * (1.38 - 1.09 * u) + 0.25 * u * u,
        );
      }
      g.computeVertexNormals();
      break;
    }
    case "box":
      g = new RoundedBoxGeometry(1, 1, 1, 1, 0.08);
      break;
    default:
      throw Error("未知形状 " + shape);
  }
  shapes.set(key, g);
  return g;
}
export function clayMaterial(tier) {
  const params = {
    matte: { roughness: 0.9, map: weaveSmooth(0.11) },
    skin: { roughness: 0.58, map: weaveSmooth(0.03) },
    gloss: { roughness: 0.22, metalness: 0.55 },
    translucent: {
      roughness: 0.12,
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
    },
    emissive: { roughness: 0.25, emissive: 0xffffff, emissiveIntensity: 1.1 },
  };
  const material = new T.MeshStandardMaterial(params[tier]);
  if (tier === "skin" || tier === "matte") {
    material.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
       float velvety=1.-clamp(dot(normal,normalize(vViewPosition)),.0,1.);
       float sky=clamp((normal*mat3(viewMatrix)).y,-1.,1.);
       vec3 felt=vec3(1.,.772,.48)*pow(velvety,2.4);
       float bright=min(1.,dot(outgoingLight,vec3(.74,1.32,.22)));
       outgoingLight*=mix(vec3(.72,.63,.61),vec3(1.03,.997,1.),smoothstep(-1.,.58,sky));
       outgoingLight+=felt*(.020+.161*bright)*(.51+.48*sky);
       #include <opaque_fragment>`,
      );
    };
  }
  if (tier === "emissive") {
    emissiveBloom(material);
    const patch = material.onBeforeCompile;
    material.onBeforeCompile = (s) => {
      patch(s);
      s.fragmentShader = s.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance*=diffuseColor.rgb*1.65;",
      );
    };
  }
  return material;
}
export class SculptPool {
  constructor(scene) {
    this.scene = scene;
    this.batches = new Map();
    this.materials = new Map();
    this.tmp = new T.Object3D();
    this.tint = new T.Color();
    this.peak = 0;
    this.expansions = 0;
  }
  begin(quality) {
    this.quality = quality;
    this.count = 0;
    for (const m of this.batches.values()) {
      m.count = 0;
      m.visible = false;
      m.geometry = prototype(m.name, quality);
    }
  }
  submit(shape, tier, matrix, color, hit = 0) {
    const key = shape + ":" + tier;
    let m = this.batches.get(key);
    if (!m || m.count === m.instanceMatrix.count) {
      const materialKey = shape === "tail" ? "stripedMatte" : tier;
      if (!this.materials.has(materialKey)) {
        const mat = clayMaterial(tier);
        mat.vertexColors = shape === "tail";
        this.materials.set(materialKey, mat);
      }
      const old = m;
      m = new T.InstancedMesh(
        prototype(shape, this.quality),
        this.materials.get(materialKey),
        old
          ? old.count * 2
          : shape === "sphere" || shape === "capsule"
            ? 512
            : 128,
      );
      m.name = shape;
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = tier !== "translucent" && tier !== "emissive";
      m.receiveShadow = tier !== "emissive";
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      if (old) {
        this.expansions++;
        m.count = old.count;
        m.instanceMatrix.array.set(old.instanceMatrix.array);
        m.setColorAt(0, this.tint);
        m.instanceColor.array.set(old.instanceColor.array);
        this.scene.remove(old);
        old.dispose();
      }
      this.scene.add(m);
      this.batches.set(key, m);
    }
    m.visible = true;
    m.setMatrixAt(m.count, matrix);
    this.tint.set(color);
    if (hit > 0) this.tint.lerp(flash, 0.82 * Math.min(1, hit / 0.09));
    m.setColorAt(m.count++, this.tint);
    this.count++;
  }
  part(e, shape, tier, x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0) {
    const yaw = e.yaw || 0,
      cs = Math.cos(yaw),
      sn = Math.sin(yaw),
      k = e.growAt > 0 ? 0.62 : 1,
      ky = e.sleeping ? 0.66 * k : k;
    const tmp = this.tmp;
    tmp.position.set(
      e.x + (x * cs + z * sn) * k,
      e.y + y * ky,
      e.z + (-x * sn + z * cs) * k,
    );
    tmp.rotation.set(rx, yaw + ry, rz, "YXZ");
    tmp.scale.set(w * k, h * ky, d * k);
    tmp.updateMatrix();
    this.submit(shape, tier, tmp.matrix, color, e.hitFlash);
  }
  // Same ordering as the original prop emitter, including pitch and roll.
  cube(e, x, y, z, w, h, d, color, rx = 0, rz = 0) {
    this.part(e, "box", "matte", x, y, z, w, h, d, color, rx, 0, rz);
  }
  finish() {
    this.peak = Math.max(this.peak, this.count);
    for (const m of this.batches.values())
      if (m.count) {
        for (const a of [m.instanceMatrix, m.instanceColor]) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, m.count * a.itemSize);
          a.needsUpdate = true;
        }
      }
  }
}
// All local creatures look along -Z. A single colour convention keeps pupils legible at dusk.
export function sculpt(pool, p) {
  return (shape, x, y, z, w, h, d, c, tier = "matte", rz = 0, rx = 0, ry = 0) =>
    pool.part(p, shape, tier, x, y, z, w, h, d, c, rx, ry, rz);
}
export const sides = [-1, 1],
  milk = "#fff3da",
  ink = "#30283b",
  honey = "#ffbd39";
export function eyes(B, y, z, dx, size, closed = false) {
  for (const s of sides) {
    B(
      "sphere",
      s * dx,
      y,
      z,
      size,
      closed ? size * 0.22 : size * 1.32,
      size * 0.68,
      ink,
      "gloss",
    );
    if (!closed)
      B(
        "sphere",
        s * dx - size * 0.15,
        y + size * 0.25,
        z - size * 0.29,
        size * 0.32,
        size * 0.36,
        size * 0.21,
        "#fffef6",
        "skin",
      );
  }
}
