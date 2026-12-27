import { drawStory } from "./story.js";
import { pony } from "./pony.js";
import { companion, farm } from "./companions.js";
import { byKind } from "../data/expedition.js";
import { ITEMS } from "../data/index.js";
export const wildlifeMethods = {
  animateAnimals(animals, world, t, clock = t) {
    const emit = (a, x, y, z, w, h, d, c) =>
      this.sculpt.part(
        a,
        a.kind === "cart" ? "box" : "sphere",
        "matte",
        x,
        y,
        z,
        w,
        h,
        d,
        c,
      );
    drawStory(this.storyGame, this.sculpt, this.contacts);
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
      const sheep = a.kind === "sheep";
      if (Math.hypot(a.x - this.contacts.p.x, a.z - this.contacts.p.z) > 54)
        continue;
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
        pony(a, t, this.sculpt);
        this.contacts.add(a, 1.45);
        continue;
      }
      if (byKind[a.kind]) {
        const lift = companion(a, byKind[a.kind], t, this.sculpt);
        this.contacts.add({ ...a, y: a.y + lift }, a.growAt > 0 ? 0.56 : 0.9);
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
      farm(a, t, this.sculpt);
      this.contacts.add(a, (a.growAt > 0 ? 0.62 : 1) * (sheep ? 1 : 0.85));
    }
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
      this.contacts.add(this.dummy.position, 0.42);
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
