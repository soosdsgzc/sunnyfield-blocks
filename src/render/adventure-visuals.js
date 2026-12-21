import { drawResidents } from "./residents.js";
import { renderChallenges } from "./challenge-models.js";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CREATURES } from "../game/creatures.js";
export class AdventureVisuals {
  constructor(scene) {
    this.scene = scene;
    this.d = new THREE.Object3D();
    this.c = new THREE.Color();
    this.glint = new THREE.Color("#fff8cf");
    this.mesh = new THREE.InstancedMesh(
      new RoundedBoxGeometry(1, 1, 1, 1, 0.055),
      new THREE.MeshStandardMaterial({ roughness: 0.8 }),
      1000,
    );
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.rings = new THREE.InstancedMesh(
      new THREE.RingGeometry(0.8, 1, 32),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      40,
    );
    this.rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rings.frustumCulled = false;
    this.rings.count = 0;
    scene.add(this.rings);
    this.n = 0;
  }
  cube(p, x, y, z, sx, sy, sz, color, rx = 0, rz = 0) {
    if (this.n >= 1000) return;
    const yaw = p.yaw || 0,
      cs = Math.cos(yaw),
      sn = Math.sin(yaw);
    this.d.position.set(p.x + x * cs + z * sn, p.y + y, p.z - x * sn + z * cs);
    this.d.rotation.set(rx, yaw, rz, "YXZ");
    this.d.scale.set(sx, sy, sz);
    this.d.updateMatrix();
    this.mesh.setMatrixAt(this.n, this.d.matrix);
    this.c.set(color);
    if (p.hitFlash > 0) this.c.lerp(new THREE.Color("#fff4d7"), 0.8);
    this.mesh.setColorAt(this.n++, this.c);
  }
  face(p, y, z, width = 0.14) {
    for (const side of [-1, 1]) {
      this.cube(p, side * width, y, z, 0.075, 0.095, 0.035, "#354a4b");
      this.cube(
        p,
        side * width - 0.014,
        y + 0.025,
        z - 0.025,
        0.024,
        0.03,
        0.012,
        "#fffaf0",
      );
    }
    this.cube(p, 0, y - 0.13, z, 0.1, 0.025, 0.03, "#806044");
  }
  balloon(p, t, scale = 1) {
    const q = { ...p, y: p.y + Math.sin(t * 1.2) * 0.04 },
      cube = (x, y, z, sx, sy, sz, c) =>
        this.cube(
          q,
          x * scale,
          y * scale,
          z * scale,
          sx * scale,
          sy * scale,
          sz * scale,
          c,
        );
    cube(0, 0.12, 0, 1.45, 0.22, 1.45, "#b48a5c");
    for (const side of [-1, 1]) {
      cube(side * 0.68, 0.6, 0, 0.13, 0.75, 1.48, "#cda474");
      cube(0, 0.6, side * 0.68, 1.48, 0.75, 0.13, "#b48a5c");
      for (const z of [-1, 1])
        cube(side * 0.58, 1.9, z * 0.58, 0.055, 2.5, 0.055, "#fff4d7");
    }
    for (let i = -1; i <= 1; i++) {
      cube(
        i * 0.77,
        3.8,
        0,
        0.82,
        1.9 - Math.abs(i) * 0.35,
        2.1 - Math.abs(i) * 0.28,
        ["#ed816a", "#f2b849", "#49bfd0"][i + 1],
      );
      cube(
        i * 0.55,
        4.75,
        0,
        0.58,
        0.5,
        1.55,
        ["#ed816a", "#fff4d7", "#49bfd0"][i + 1],
      );
    }
    cube(0, 2.7, 0, 0.7, 0.35, 0.7, "#f2b849");
    cube(0, 0.67, -0.77, 0.5, 0.38, 0.055, "#fff4d7");
    cube(0, 0.67, -0.81, 0.14, 0.14, 0.055, "#49bfd0");
  }
  update(game, t) {
    this.n = 0;
    let rings = renderChallenges(this, game, t);
    drawResidents(this, game, t);
    for (const m of game.mobs) {
      if (
        m.hp <= 0 ||
        Math.hypot(m.x - game.player.p.x, m.z - game.player.p.z) > 52 ||
        !game.world.loaded(Math.floor(m.x), Math.floor(m.z))
      )
        continue;
      const d = CREATURES[m.kind],
        wind = m.state === "windup",
        phase = t * (m.state === "chase" ? 10 : 5),
        stride = m.moving ? Math.sin(phase) * 0.16 : 0,
        bob = m.moving
          ? Math.abs(Math.sin(phase)) * 0.055
          : Math.sin(t * 2 + m.x) * 0.015,
        p = { ...m, y: m.y + bob - (wind ? 0.06 : 0) };
      if (m.kind === "puff") {
        this.cube(p, 0, 0.45, 0, 0.78, 0.68, 0.7, "#8bd7ce");
        this.cube(p, 0, 0.37, -0.34, 0.55, 0.42, 0.1, "#e1f5e5");
        for (const s of [-1, 1]) {
          this.cube(
            p,
            s * 0.28,
            0.84,
            0.03,
            0.17,
            0.28,
            0.15,
            "#8bd7ce",
            0,
            s * 0.12,
          );
          this.cube(p, s * 0.28, 0.85, -0.053, 0.09, 0.16, 0.03, "#fff4d7");
          this.cube(
            p,
            s * 0.23,
            0.1,
            0,
            0.22,
            0.16,
            0.38,
            "#61b8b1",
            stride * s,
          );
        }
        this.face(p, 0.54, -0.405, 0.16);
        this.cube(p, -0.25, 0.38, -0.4, 0.1, 0.045, 0.03, "#edb7a0");
        this.cube(p, 0.25, 0.38, -0.4, 0.1, 0.045, 0.03, "#edb7a0");
      } else if (["bramble", "tuft", "jelly"].includes(m.kind)) {
        if (m.kind === "tuft")
          for (const s of [-1, 1])
            this.cube(
              p,
              0.24 * s,
              0.93,
              0,
              0.16,
              0.39,
              0.2,
              d.color,
              0,
              -s * 0.24,
            );
        if (m.kind === "jelly")
          this.cube(p, 0, 0.87, 0, 0.28, 0.27, 0.28, "#ffe987");
        this.cube(p, 0, 0.49, 0, 0.77, 0.74, 0.74, d.color, wind ? -0.12 : 0);
        this.cube(p, 0, 0.4, -0.39, 0.54, 0.38, 0.06, "#fff4d7");
        for (const s of [-1, 1]) {
          this.cube(
            p,
            s * 0.25,
            0.1,
            -0.02,
            0.24,
            0.17,
            0.35,
            "#a97b51",
            stride * s,
          );
          this.cube(
            p,
            s * 0.44,
            0.52,
            0.02,
            0.18,
            0.23,
            0.18,
            "#b48a5c",
            0,
            s * 0.7,
          );
          this.cube(
            p,
            s * 0.28,
            0.91,
            0.08,
            0.2,
            0.26,
            0.19,
            "#b48a5c",
            0,
            s * 0.45,
          );
        }
        this.cube(p, 0, 0.94, 0.1, 0.21, 0.23, 0.22, "#83bd55", 0, 0.35);
        this.face(p, 0.58, -0.43, 0.16);
        for (const s of [-1, 1])
          this.cube(
            p,
            s * 0.16,
            0.71,
            -0.425,
            0.15,
            0.037,
            0.035,
            "#806044",
            0,
            s * -0.2,
          );
      } else {
        const tiny = m.kind === "sprout",
          k = tiny ? 0.72 : 1;
        const emit = (x, y, z, sx, sy, sz, c, rx = 0, rz = 0) =>
            this.cube(
              p,
              x * k,
              y * k,
              z * k,
              sx * k,
              sy * k,
              sz * k,
              c,
              rx,
              rz,
            ),
          body = tiny ? "#83bd55" : "#b48a5c",
          trim = tiny ? "#c5db80" : "#779569";
        emit(0, 0.92, 0, 0.49, 0.62, 0.32, body);
        emit(0, 0.95, -0.18, 0.3, 0.33, 0.05, trim);
        emit(0, 0.98, -0.22, 0.11, 0.11, 0.04, "#f2b849", 0, 0.78);
        emit(0, 1.5, 0, 0.61, 0.53, 0.49, body);
        emit(0, 1.71, 0, 0.63, 0.16, 0.51, trim);
        for (const s of [-1, 1]) {
          emit(s * 0.14, 0.29, -stride * s, 0.21, 0.5, 0.27, body, stride * s);
          emit(s * 0.14, 0.09, -0.06 - stride * s, 0.27, 0.18, 0.36, trim);
          emit(
            s * 0.39,
            1.01,
            wind ? -0.22 : stride * s,
            0.23,
            0.56,
            0.27,
            body,
            wind ? -1 : stride * -s,
          );
          emit(
            s * 0.39,
            0.69,
            wind ? -0.35 : stride * s,
            0.28,
            0.24,
            0.31,
            tiny ? "#c5db80" : "#a0aaa4",
          );
          emit(s * 0.16, 1.52, -0.26, 0.075, 0.1, 0.04, "#354a4b");
          emit(s * 0.16 - 0.014, 1.55, -0.286, 0.024, 0.03, 0.014, "#fff4d7");
          emit(
            s * 0.16,
            1.65,
            -0.27,
            0.16,
            0.033,
            0.025,
            trim,
            0,
            tiny ? 0 : s * -0.18,
          );
        }
        emit(0, 1.37, -0.26, 0.13, 0.035, 0.03, "#806044");
        if (tiny) {
          emit(-0.13, 1.94, 0, 0.37, 0.12, 0.21, "#83bd55", 0, -0.35);
          emit(0.16, 1.9, 0, 0.37, 0.12, 0.21, "#b8ce67", 0, 0.3);
        } else {
          for (const s of [-1, 1]) {
            emit(s * 0.24, 0.85, -0.19, 0.035, 0.35, 0.03, "#806044");
            emit(s * 0.25, 1.51, -0.25, 0.026, 0.21, 0.02, "#806044");
          }
          emit(0.25, 1.78, 0.13, 0.3, 0.09, 0.26, "#83bd55");
        }
      }
      const selected = game.inspection?.entity.ref === m;
      if (wind || m.state === "alert" || selected) {
        this.d.position.set(m.x, m.y + 0.025, m.z);
        this.d.rotation.set(-Math.PI / 2, 0, 0);
        const size = wind
          ? 0.5 + Math.min(1, m.stateTime / d.windup) * 0.5
          : 0.62;
        this.d.scale.set(size, size, size);
        this.d.updateMatrix();
        this.rings.setMatrixAt(rings, this.d.matrix);
        this.rings.setColorAt(
          rings++,
          this.c.set(wind ? "#ed816a" : d.friendly ? "#83bd55" : "#f2b849"),
        );
      }
    }
    const ground = game.groundStation();
    if (Math.hypot(game.player.p.x - ground.x, game.player.p.z - ground.z) < 90)
      this.balloon(ground, t);
    if (game.skyRide)
      this.balloon({ ...game.player.p, y: game.player.p.y - 0.18 }, t);
    if (
      Math.hypot(game.player.p.x - game.sky.x, game.player.p.z - game.sky.z) <
      90
    ) {
      this.balloon(game.sky.return, t, 0.65);
      for (let i = 0; i < 3; i++) {
        const p = game.sky.bells[i],
          lit = game.secret.bells & (1 << i);
        this.cube(p, 0, 1, 0, 0.08, 2, 0.08, "#b48a5c");
        this.cube(p, 0, 2.02, 0, 1.0, 0.1, 0.13, "#b48a5c");
        for (const s of [-1, 1]) {
          this.cube(p, s * 0.32, 1.64, 0, 0.025, 0.7, 0.025, "#fff4d7");
          this.cube(
            p,
            s * 0.32,
            1.32 + Math.sin(t * 3 + i + s) * 0.06,
            0,
            0.23,
            0.25,
            0.23,
            lit ? "#f2b849" : "#49bfd0",
            0,
            Math.sin(t * 2 + i) * 0.12,
          );
        }
        this.cube(p, 0, 0.08, 0, 0.75, 0.16, 0.75, lit ? "#f2b849" : "#fff4d7");
      }
      const p = { ...game.sky.egg, yaw: Math.sin(t * 0.6) * 0.12 };
      this.cube(p, 0, 0.17, 0, 1.35, 0.3, 1.35, "#b48a5c");
      this.cube(p, 0, 0.35, 0, 1.45, 0.12, 1.45, "#fff4d7");
      this.cube(
        p,
        0,
        0.92,
        0,
        0.82,
        1.0,
        0.82,
        game.secret.claimed ? "#49bfd0" : "#f2b849",
      );
      this.cube(p, 0, 1.46, 0, 0.55, 0.2, 0.55, "#fff4d7");
      this.cube(p, 0, 0.96, -0.43, 0.27, 0.27, 0.05, "#fff4d7", 0, Math.PI / 4);
      this.cube(p, 0, 0.75, 0, 0.87, 0.14, 0.87, "#ed816a");
      for (const s of [-1, 1])
        this.cube(
          p,
          s * 0.7,
          1.4 + Math.sin(t * 2 + s) * 0.12,
          0,
          0.1,
          0.1,
          0.1,
          "#f2b849",
          0,
          t,
        );
      // Little cloud garden with original paper-pinwheel flowers.
      for (let i = 0; i < 5; i++) {
        const q = {
          x: game.sky.x - 4 + i * 1.8,
          y: game.sky.y + 1,
          z: game.sky.z + 3.5,
          yaw: t * 0.2,
        };
        this.cube(q, 0, 0.32, 0, 0.055, 0.65, 0.055, "#83bd55");
        this.cube(
          q,
          0,
          0.68,
          0,
          0.4,
          0.4,
          0.09,
          ["#ed816a", "#49bfd0", "#f2b849"][i % 3],
          0,
          t * 0.4 + i,
        );
        this.cube(q, 0, 0.68, -0.07, 0.1, 0.1, 0.05, "#fff4d7");
      }
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.n) this.mesh.instanceColor.needsUpdate = true;
    this.rings.count = rings;
    this.rings.instanceMatrix.needsUpdate = true;
    if (rings) this.rings.instanceColor.needsUpdate = true;
  }
}
