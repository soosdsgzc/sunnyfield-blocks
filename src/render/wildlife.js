import { drawStory } from "./story.js";
import { pony } from "./pony.js";
import { companion } from "./companions.js";
import { byKind } from "../data/expedition.js";
import { AdventureVisuals } from "./adventure-visuals.js";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { raycast } from "../game/physics.js";
import { makeAvatar } from "./avatar.js";
import { OUTFITS, SKIN_TONES, normalizeAppearance } from "../game/tasks.js";
import { cameraPose } from "./camera-rig.js";
import { BLOCKS, ITEMS, PALETTE, hash, EYE, boxes } from "../data/index.js";
import { makeAtlas, atlasMaterial, patchAtlas, iconFactory } from "./atlas.js";

export const wildlifeMethods = {
  animateAnimals(animals, world, t, clock = t) {
    let index = 0;
    const emit = (a, x, y, z, sx, sy, sz, color) => {
      if (index >= 512) return;
      if (a.growAt > 0) {
        const scale = 0.62;
        x *= scale;
        y *= scale;
        z *= scale;
        sx *= scale;
        sy *= scale;
        sz *= scale;
        if (color === "#fff4d7")
          color = a.kind === "duck" ? "#ffda57" : "#ffe3bf";
      }
      if (a.sleeping) {
        y *= 0.63;
        sy *= 0.7;
        if (color === "#354a4b") {
          sx *= 1.6;
          sy = 0.025;
        }
      }
      const cs = Math.cos(a.yaw),
        sn = Math.sin(a.yaw);
      this.dummy.position.set(
        a.x + x * cs + z * sn,
        a.y + y,
        a.z - x * sn + z * cs,
      );
      this.dummy.rotation.set(0, a.yaw, 0);
      this.dummy.scale.set(sx, sy, sz);
      this.dummy.updateMatrix();
      this.animalMesh.setMatrixAt(index, this.dummy.matrix);
      this.animalMesh.setColorAt(index, this.tempColor.set(color));
      index++;
    };
    drawStory(this.storyGame, emit);
    for (const a of animals) {
      if (!world.loaded(a.x | 0, a.z | 0)) continue;
      if (a.kind === "cart") {
        emit(a, 0, 0.27, 0, 1, 0.17, 1.26, "#504340");
        for (const s of [-1, 1]) {
          emit(a, s * 0.48, 0.54, 0, 0.09, 0.49, 1.24, "#407685");
          emit(a, 0, 0.54, s * 0.59, 0.97, 0.49, 0.1, "#397482");
          emit(a, 0, 0.77, s * 0.59, 1, 0.09, 0.11, "#efad57");
          for (const z of [-0.4, 0.4])
            emit(a, s * 0.43, 0.1, z, 0.18, 0.28, 0.28, "#364456");
        }
        continue;
      }
      const bob = Math.sin(t * 7 + a.phase) * 0.025 * (a.moving ? 1 : 0),
        sheep = a.kind === "sheep";
      if (a.patAt > clock)
        emit(
          a,
          0,
          (a.kind === "pony" ? 2.3 : 1.55) + 0.06 * Math.sin(t * 8),
          0,
          0.15,
          0.15,
          0.15,
          "#ff8699",
        );
      if (a.sleeping)
        for (let i = 0; i < 3; i++)
          emit(
            a,
            0.28 + i * 0.13,
            1.72 + i * 0.22 + Math.sin(t * 2 + i) * 0.06,
            0,
            0.12,
            0.12,
            0.12,
            "#a1e8ff",
          );
      if (a.tamed) {
        const color = ["#ea6551", "#36aeff", "#3bef95", "#b663ff", "#ffbe28"][
          a.ribbon || 0
        ];
        for (const s of [-1, 1])
          emit(
            a,
            0.13 * s,
            a.kind === "pony" ? 0.86 : 0.41,
            a.kind === "pony" ? -0.55 : -0.46,
            0.21,
            0.13,
            0.084,
            color,
          );
        if (a.love >= 16)
          emit(
            a,
            0,
            1.34 + Math.sin(t * 2) * 0.05,
            0,
            0.17,
            0.17,
            0.17,
            "#ffdb52",
          );
        if (a.ball > clock)
          emit(
            a,
            0,
            0.24 + Math.abs(Math.sin(t * 4)) * 1.25,
            -0.95,
            0.28,
            0.28,
            0.28,
            "#ff8f57",
          );
      }
      if (a.kind === "pony") {
        pony(a, t, emit);
        continue;
      }
      if (byKind[a.kind]) {
        companion(a, byKind[a.kind], t, emit);
        continue;
      }
      if (a.readyUntil > clock) {
        const y = (sheep ? 1.38 : 1.08) + 0.045 * Math.sin(t * 5);
        emit(a, 0, y, 0, 0.16, 0.12, 0.1, "#ff7e82");
        for (const s of [-1, 1])
          emit(a, s * 0.074, y + 0.07, 0, 0.12, 0.11, 0.1, "#ff9283");
      }
      if (a.eggAt > 0 && a.eggAt <= clock) {
        emit(
          a,
          0,
          1.08 + 0.04 * Math.sin(t * 4),
          0,
          0.18,
          0.24,
          0.16,
          "#fff2cf",
        );
        emit(a, 0, 1.02, 0, 0.23, 0.08, 0.2, "#f9b04a");
      }
      if (sheep) {
        emit(
          a,
          0,
          0.68 + bob,
          0,
          0.75,
          a.shorn ? 0.48 : 0.67,
          1.05,
          a.shorn ? "#d8c6a0" : "#fff4d7",
        );
        emit(a, 0, 0.85, -0.57, 0.42, 0.42, 0.42, "#d4b68c");
        emit(a, -0.13, 0.9, -0.79, 0.06, 0.07, 0.04, "#354a4b");
        emit(a, 0.13, 0.9, -0.79, 0.06, 0.07, 0.04, "#354a4b");
        for (let s = 0; s < 4; s++)
          emit(
            a,
            (s % 2 ? 1 : -1) * 0.24,
            0.22 + Math.sin(t * 8 + s * 2) * (a.moving ? 0.035 : 0),
            (s < 2 ? -1 : 1) * 0.34,
            0.13,
            0.44,
            0.14,
            "#a98559",
          );
      } else {
        emit(a, 0, 0.33 + bob, 0, 0.5, 0.45, 0.65, "#fff4d7");
        emit(a, 0, 0.6, -0.28, 0.32, 0.32, 0.32, "#fff4d7");
        emit(a, 0, 0.53, -0.49, 0.25, 0.09, 0.17, "#f2b849");
        emit(a, -0.105, 0.63, -0.45, 0.04, 0.05, 0.03, "#354a4b");
        emit(a, 0.105, 0.63, -0.45, 0.04, 0.05, 0.03, "#354a4b");
        for (let s = -1; s <= 1; s += 2)
          emit(a, s * 0.15, 0.055, 0, 0.12, 0.1, 0.25, "#e1a857");
      }
    }
    this.animalMesh.count = index;
    this.animalMesh.instanceMatrix.needsUpdate = true;
    if (index) this.animalMesh.instanceColor.needsUpdate = true;
  },
  renderDrops(drops, t) {
    let n = 0;
    for (const d of drops) {
      if (n >= 128) break;
      this.dummy.position.set(
        d.x,
        d.y + 0.22 + Math.sin(t * 2 + n) * 0.07,
        d.z,
      );
      this.dummy.rotation.set(0.15, t * 0.8, 0.1);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.dropMesh.setMatrixAt(n, this.dummy.matrix);
      this.dropMesh.setColorAt(
        n,
        this.tempColor.set(ITEMS[d.id]?.color || "#fff4d7"),
      );
      n++;
    }
    this.dropMesh.count = n;
    this.dropMesh.instanceMatrix.needsUpdate = true;
    if (n) this.dropMesh.instanceColor.needsUpdate = true;
  },
};
