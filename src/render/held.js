import { cradle, miniatureSod, JIG } from "./woodland-grip.js";
import { weaveSmooth } from "./weave.js";
// First-person hands bypass the scene bloom pass. Two small additive
// patches give the inlaid stones a soft edge, leaving HDR alpha alone.
function runeGlow(held, color, rank) {
  const foil = new THREE.Mesh(
    new THREE.PlaneGeometry(0.194, 0.204 + 0.054 * rank),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      uniforms: {
        tint: { value: new THREE.Color(color) },
        lengthY: { value: 0.204 + 0.054 * rank },
        steps: { value: rank },
      },
      vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st; uniform float steps,lengthY;uniform vec3 tint;
    void main(){
      vec2 p=vec2((st.x-.5)*.194,(st.y-.5)*lengthY);
      float y=clamp(floor((p.y+.028)/.056+steps*.5),0.,steps);
      p.y-=(y-steps*.5)*.056;
      float halo=exp(-dot(p,p)*820.);
      gl_FragColor=vec4(tint,.34*halo);
      #include <colorspace_fragment>
    }`,
    }),
  );
  foil.position.set(0, 0.146 + 0.028 * rank, 0.054);
  held.add(foil);
}

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { raycast } from "../game/physics.js";
import { makeAvatar } from "./avatar.js";
import { OUTFITS, SKIN_TONES, normalizeAppearance } from "../game/tasks.js";
import { cameraPose } from "./camera-rig.js";
import { BLOCKS, ITEMS, PALETTE, hash, EYE, boxes } from "../data/index.js";
import { makeAtlas, atlasMaterial, patchAtlas, iconFactory } from "./atlas.js";

export const heldMethods = {
  blockGeometry(id) {
    const b = BLOCKS[id],
      g = new THREE.BoxGeometry();
    const count = g.getAttribute("position").count;
    g.setAttribute(
      "tile",
      new THREE.Float32BufferAttribute(
        Array.from({ length: count }, (_, i) =>
          Math.floor(i / 4) === 2
            ? b?.top || id
            : Math.floor(i / 4) === 3
              ? b?.bottom || id
              : b?.tile || id,
        ),
        1,
      ),
    );
    g.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(new Array(count * 3).fill(1), 3),
    );
    return g;
  },
  heldItem(id) {
    if (id === this.handItem) return;
    this.handItem = id;
    for (const child of [...this.held.children]) {
      this.held.remove(child);
      child.geometry?.dispose();
      if (child.material !== this.opaque) child.material?.dispose();
    }
    this.avatar.held.clear();
    cradle(this, !!BLOCKS[id]);
    if (!id) return;
    const it = ITEMS[id];
    if (!it) return;
    const tool =
      !BLOCKS[id] &&
      (it.tool === "bow" || it.tool === "sword" || (it.tool && it.durability));
    this.held.position.set(
      tool ? 0.071 : 0,
      tool ? 0.118 : this.holdingBrick ? 0.059 * JIG : 0.14,
      tool ? -0.026 : this.holdingBrick ? -0.055 * JIG : -0.08,
    );
    if (it.tool === "bow") {
      for (let i = -4; i <= 4; i++) {
        const piece = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.092, 0.06),
          new THREE.MeshStandardMaterial({
            color: Math.abs(i) === 4 || !i ? "#ffcb47" : it.color,
          }),
        );
        const reach = Math.max(0, Math.abs(i) - 1.15);
        const arch = (reach / 2.85) ** 2;
        piece.position.set(0.102 * arch, 0.08 * i - 0.041, 0.082 * arch);
        piece.rotation.set(
          Math.sign(i) * reach * 0.174,
          0,
          -Math.sign(i) * reach * 0.184,
          "ZXY",
        );
        this.held.add(piece);
      }
      const string = new THREE.Mesh(
        new THREE.BoxGeometry(0.01, 0.64, 0.01),
        new THREE.MeshBasicMaterial({ color: "#fff7c3" }),
      );
      string.position.set(0.102, -0.041, 0.082);
      this.held.add(string);
      this.held.rotation.z = -0.32;
    } else if (it.tool === "sword") {
      const blade = new THREE.Mesh(
        new RoundedBoxGeometry(0.098, 0.487, 0.036, 1, 0.012),
        new THREE.MeshStandardMaterial({
          color: it.color,
          metalness: 0.65,
          roughness: 0.25,
        }),
      );
      blade.position.y = 0.31;
      const guard = new THREE.Mesh(
        new RoundedBoxGeometry(0.259, 0.05, 0.072, 1, 0.02),
        new THREE.MeshStandardMaterial({ color: "#f2b849" }),
      );
      guard.position.y = 0.035;
      const grip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.029, 0.029, 0.2, 10),
        new THREE.MeshStandardMaterial({ color: "#806044" }),
      );
      grip.position.y = -0.07;
      const point = new THREE.Mesh(
        new THREE.ConeGeometry(0.066, 0.128, 4),
        blade.material,
      );
      point.scale.z = 0.42;
      point.position.y = 0.61;
      this.held.add(blade, guard, grip, point);
      if (Number.isInteger(it.rank)) {
        const motif = (x, y, w, h, c, rz = 0) => {
          const p = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.5),
            new THREE.MeshStandardMaterial({
              color: c,
              emissive: c,
              emissiveIntensity: it.rank >= 3 ? 1.65 : 1.08,
              roughness: 0.21,
            }),
          );
          p.scale.set(w, h, 0.068);
          p.position.set(x, y, 0.024);
          p.rotation.z = rz;
          this.held.add(p);
        };
        const color = [
          "#91d86b",
          "#9be1f7",
          "#ff9a51",
          "#83ebcf",
          "#adbcff",
          "#ffadfa",
        ][it.rank];
        if (it.rank >= 3) runeGlow(this.held, color, it.rank);
        motif(0, 0.055, 0.079, 0.079, color, 0.785);
        for (const side of [-1, 1])
          motif(
            side * 0.108,
            0.074,
            0.028,
            0.097,
            it.rank >= 3 ? "#fff1ae" : "#f1b14b",
            -side * 0.5,
          );
        for (let j = 0; j <= it.rank; j++)
          motif(
            0,
            0.146 + 0.056 * j,
            0.027,
            0.027,
            j % 2 ? color : "#fff3ad",
            0.785,
          );
      }
      this.held.rotation.z = -0.38;
    } else if (it.tool && it.durability) {
      const wood = new THREE.MeshStandardMaterial({
          color: "#aa6338",
          map: weaveSmooth(0.16),
          roughness: 0.86,
        }),
        metal = new THREE.MeshStandardMaterial({
          color: it.color,
          metalness: 0.65,
          roughness: 0.25,
        }),
        brass = new THREE.MeshStandardMaterial({
          color: "#ffbd46",
          metalness: 0.55,
          roughness: 0.32,
        });
      const piece = (geo, m, x, y, angle = 0) => {
        const obj = new THREE.Mesh(geo, m);
        obj.position.set(x, y, 0);
        obj.rotation.z = angle;
        this.held.add(obj);
        return obj;
      };
      piece(new THREE.CylinderGeometry(0.026, 0.022, 0.51, 12), wood, 0, 0.067);
      for (const y of [-0.13, 0.228, 0.255])
        piece(
          new THREE.TorusGeometry(0.026, 0.007, 6, 12),
          brass,
          0,
          y,
        ).rotation.x = 1.57;
      piece(
        new RoundedBoxGeometry(0.109, 0.092, 0.087, 1, 0.018),
        metal,
        0,
        0.306,
      );
      if (it.tool === "shovel") {
        piece(
          new THREE.SphereGeometry(0.113, 12, 10),
          metal,
          0,
          0.398,
        ).scale.set(0.82, 1, 0.29);
        piece(
          new THREE.ConeGeometry(0.085, 0.092, 10),
          metal,
          0,
          0.49,
        ).scale.z = 0.26;
      } else if (it.tool === "axe") {
        piece(
          new RoundedBoxGeometry(0.162, 0.158, 0.071, 2, 0.022),
          metal,
          -0.094,
          0.31,
        );
        piece(
          new THREE.CylinderGeometry(0.122, 0.071, 0.09, 12),
          metal,
          -0.169,
          0.308,
          1.57,
        ).scale.z = 0.267;
      } else
        for (const s of it.tool === "hoe" ? [-1] : [-1, 1]) {
          piece(
            new RoundedBoxGeometry(0.108, 0.064, 0.068, 1, 0.02),
            metal,
            0.082 * s,
            0.303,
            -s * 0.146,
          );
          piece(
            new THREE.ConeGeometry(0.047, 0.171, 9),
            metal,
            (it.tool === "hoe" ? 0.129 : 0.176) * s,
            it.tool === "hoe" ? 0.229 : 0.261,
            -s * (it.tool === "hoe" ? 2.635 : 2.09),
          ).scale.z = 0.68;
        }
      this.held.rotation.z = -0.38;
    } else if (id === 1) {
      this.held.rotation.z = 0;
      this.held.add(miniatureSod(this));
    } else {
      const mesh = new THREE.Mesh(
        this.blockGeometry(BLOCKS[id] ? id : 11),
        BLOCKS[id]
          ? this.opaque
          : new THREE.MeshLambertMaterial({ color: it.color }),
      );
      mesh.scale.setScalar(0.144);
      mesh.rotation.y = BLOCKS[id] ? -1.045 : 0.4;
      this.held.add(mesh);
      this.held.rotation.z = 0;
    }
    if (id === 1) {
      this.handyGrass ??= new THREE.Mesh(this.blockGeometry(1), this.opaque);
      this.handyGrass.scale.setScalar(0.136);
      this.avatar.held.add(this.handyGrass);
      return;
    }
    const copy = this.held.clone(true);
    copy.position.set(0, 0, 0);
    copy.scale.setScalar(0.8);
    this.avatar.held.add(copy);
  },
};
