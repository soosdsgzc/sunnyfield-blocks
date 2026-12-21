import { AdventureVisuals } from "./adventure-visuals.js";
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
    if (!id) return;
    const it = ITEMS[id];
    if (!it) return;
    if (it.tool === "bow") {
      for (let i = -4; i <= 4; i++) {
        const piece = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.092, 0.06),
          new THREE.MeshStandardMaterial({
            color: Math.abs(i) === 4 || !i ? "#ffcb47" : it.color,
          }),
        );
        piece.position.set(0, 0.08 * i + 0.1, 0.012 * i * i);
        piece.rotation.x = i * 0.22;
        this.held.add(piece);
      }
      const string = new THREE.Mesh(
        new THREE.BoxGeometry(0.01, 0.64, 0.01),
        new THREE.MeshBasicMaterial({ color: "#fff7c3" }),
      );
      string.position.set(0, 0.1, 0.19);
      this.held.add(string);
      this.held.rotation.z = -0.32;
    } else if (it.tool === "sword") {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.095, 0.55, 0.035),
        new THREE.MeshStandardMaterial({
          color: it.color,
          metalness: it.id === 222 ? 0.35 : 0,
          roughness: 0.55,
        }),
      );
      blade.position.y = 0.31;
      const guard = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 0.045, 0.07),
        new THREE.MeshStandardMaterial({ color: "#f2b849" }),
      );
      guard.position.y = 0.035;
      const grip = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.2, 0.05),
        new THREE.MeshStandardMaterial({ color: "#806044" }),
      );
      grip.position.y = -0.07;
      this.held.add(blade, guard, grip);
      if (Number.isInteger(it.rank)) {
        const motif = (x, y, w, h, c, rz = 0) => {
          const p = new THREE.Mesh(
            new THREE.BoxGeometry(w, h, 0.09),
            new THREE.MeshStandardMaterial({ color: c }),
          );
          p.position.set(x, y, 0);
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
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.48, 0.045),
        new THREE.MeshLambertMaterial({ color: "#ab7b49" }),
      );
      handle.position.y = 0.06;
      this.held.add(handle);
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(
          it.tool === "shovel" ? 0.13 : 0.31,
          it.tool === "axe" ? 0.21 : 0.07,
          0.07,
        ),
        new THREE.MeshLambertMaterial({ color: it.color }),
      );
      head.position.set(it.tool === "axe" ? -0.08 : 0, 0.3, 0);
      this.held.add(head);
      this.held.rotation.z = -0.38;
    } else {
      const mesh = new THREE.Mesh(
        this.blockGeometry(BLOCKS[id] ? id : 11),
        BLOCKS[id]
          ? this.opaque
          : new THREE.MeshLambertMaterial({ color: it.color }),
      );
      mesh.scale.setScalar(0.144);
      mesh.rotation.y = 0.4;
      this.held.add(mesh);
      this.held.rotation.z = 0;
    }
    const copy = this.held.clone(true);
    copy.position.set(0, 0, 0);
    copy.scale.setScalar(0.8);
    this.avatar.held.add(copy);
  },
};
