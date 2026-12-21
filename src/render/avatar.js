import { weave } from "./weave.js";
import { HAIR } from "../data/appearance.js";
import { TRAIL } from "../data/expedition.js";
import { companion } from "./companions.js";
import { ITEMS } from "../data/index.js";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { OUTFITS, SKIN_TONES, normalizeAppearance } from "../game/tasks.js";
const cube = new RoundedBoxGeometry(1, 1, 1, 1, 0.045);
export function makeAvatar(appearance) {
  const a = normalizeAppearance(appearance),
    outfit = { ...OUTFITS.find((o) => o.id === a.outfit) },
    root = new THREE.Group(),
    materials = new Map();
  if (HAIR[a.hairColor]) outfit.hair = HAIR[a.hairColor];
  const mat = (color) => {
    if (!materials.has(color))
      materials.set(
        color,
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.82,
          map: weave(color === SKIN_TONES[a.skin] ? 0.055 : 0.135),
          metalness: 0,
        }),
      );
    return materials.get(color);
  };
  const part = (parent, x, y, z, sx, sy, sz, color) => {
    const m = new THREE.Mesh(cube, mat(color));
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const skin = SKIN_TONES[a.skin],
    ink = "#354a4b",
    boot = "#806044";
  const torso = new THREE.Group();
  torso.position.y = 0.84;
  root.add(torso);
  part(torso, 0, 0.08, 0, 0.43, 0.64, 0.27, outfit.shirt);
  part(torso, 0, 0.34, -0.145, 0.23, 0.07, 0.035, outfit.trim);
  part(torso, 0, -0.18, -0.15, 0.43, 0.065, 0.035, outfit.trim);
  part(torso, -0.1, 0.08, -0.15, 0.1, 0.14, 0.035, outfit.trim);
  part(torso, 0, 0.06, 0.21, 0.32, 0.39, 0.2, outfit.pack);
  part(torso, 0, 0.1, 0.325, 0.17, 0.08, 0.04, outfit.trim);
  const head = new THREE.Group();
  head.position.set(0, 1.5, 0);
  root.add(head);
  part(head, 0, 0, 0, 0.45, 0.45, 0.42, skin);
  part(head, 0, 0.2, 0.015, 0.47, 0.1, 0.45, outfit.hair);
  part(head, 0, 0.02, 0.2, 0.46, 0.32, 0.07, outfit.hair);
  part(head, -0.18, 0.13, -0.21, 0.1, 0.12, 0.04, outfit.hair);
  part(head, -0.12, 0.02, -0.217, 0.055, 0.065, 0.014, ink);
  part(head, 0.12, 0.02, -0.217, 0.055, 0.065, 0.014, ink);
  part(head, -0.105, 0.035, -0.227, 0.016, 0.018, 0.009, "#fff4d7");
  part(head, 0.135, 0.035, -0.227, 0.016, 0.018, 0.009, "#fff4d7");
  part(head, 0, -0.105, -0.221, 0.09, 0.022, 0.015, "#a66b4b");
  part(head, -0.238, -0.02, 0, 0.035, 0.11, 0.09, skin);
  part(head, 0.238, -0.02, 0, 0.035, 0.11, 0.09, skin);
  const hat = new THREE.Group();
  head.add(hat);
  if (a.outfit === "sun") {
    part(hat, 0, 0.225, 0, 0.64, 0.045, 0.59, outfit.hat);
    part(hat, 0, 0.29, 0.01, 0.4, 0.12, 0.36, outfit.hat);
    part(hat, 0, 0.25, -0.19, 0.41, 0.04, 0.03, outfit.shirt);
  } else if (a.outfit === "ocean") {
    part(hat, 0, 0.21, 0, 0.47, 0.055, 0.45, outfit.hat);
    part(hat, 0, 0.12, -0.232, 0.37, 0.09, 0.035, outfit.trim);
    part(hat, -0.1, 0.12, -0.257, 0.12, 0.065, 0.025, "#49bfd0");
    part(hat, 0.1, 0.12, -0.257, 0.12, 0.065, 0.025, "#49bfd0");
  } else {
    part(hat, 0, 0.26, 0.015, 0.49, 0.12, 0.45, outfit.hat);
    part(hat, 0, 0.205, -0.27, 0.49, 0.045, 0.2, outfit.hat);
    part(hat, 0, 0.27, -0.22, 0.07, 0.06, 0.015, outfit.trim);
  }
  if (a.hairStyle !== undefined) {
    hat.visible = false;
    const spikes = [
      [0.06, 0.06, 0.06, 0.06, 0.06],
      [0.17, 0.13, 0.1, 0.07, 0.05],
      [0.12, 0.06, 0.14, 0.06, 0.12],
    ][a.hairStyle];
    spikes.forEach((h, i) => {
      part(
        head,
        (i - 2) * 0.092,
        0.213 - h * 0.5,
        -0.21,
        0.093,
        h,
        0.065,
        outfit.hair,
      );
      if (a.hairStyle === 2)
        part(
          head,
          (i - 2) * 0.092,
          0.26 + (i % 2) * 0.05,
          0,
          0.113,
          0.12,
          0.43,
          outfit.hair,
        );
    });
    for (const s of [-1, 1])
      part(head, s * 0.23, 0.12, 0, 0.038, 0.16, 0.34, outfit.hair);
  }
  const arms = [],
    legs = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.32, 1.17, 0);
    root.add(arm);
    part(arm, 0, -0.13, 0, 0.18, 0.29, 0.24, outfit.shirt);
    part(arm, 0, -0.34, -0.005, 0.16, 0.23, 0.21, skin);
    part(arm, 0, -0.465, -0.012, 0.17, 0.09, 0.22, skin);
    arms.push(arm);
    const leg = new THREE.Group();
    leg.position.set(side * 0.115, 0.55, 0);
    root.add(leg);
    part(leg, 0, -0.21, 0, 0.19, 0.42, 0.235, ink);
    part(leg, 0, -0.48, -0.035, 0.21, 0.14, 0.3, boot);
    legs.push(leg);
  }
  // Small tailored details catch the light while retaining a block-built silhouette.
  part(head, 0, -0.04, -0.235, 0.065, 0.06, 0.04, skin);
  for (const side of [-1, 1]) {
    part(head, side * 0.13, 0.09, -0.229, 0.075, 0.019, 0.012, outfit.hair);
    part(head, side * 0.155, -0.065, -0.22, 0.065, 0.034, 0.012, "#e7a184");
    part(torso, side * 0.15, 0.12, -0.155, 0.045, 0.43, 0.035, outfit.pack);
    part(torso, side * 0.15, -0.05, -0.18, 0.058, 0.045, 0.02, outfit.trim);
    part(torso, side * 0.09, 0.25, 0.32, 0.035, 0.1, 0.035, outfit.trim);
    part(
      legs[side === -1 ? 0 : 1],
      0,
      -0.54,
      -0.035,
      0.215,
      0.03,
      0.305,
      "#c5a47a",
    );
    part(
      arms[side === -1 ? 0 : 1],
      0,
      -0.26,
      0,
      0.185,
      0.04,
      0.245,
      outfit.trim,
    );
  }
  let lastTime = 0,
    bodyYaw,
    paceWeight = 0,
    swim = 0,
    equipmentKey = "";
  const gear = new THREE.Group();
  root.add(gear);
  let cape = null;
  const attached = [];
  function setEquipment(eq = {}) {
    const key = Object.values(eq)
      .map((s) => s?.id || 0)
      .join(",");
    if (key === equipmentKey) return;
    equipmentKey = key;
    gear.clear();
    for (const [parent, child] of attached) parent.remove(child);
    attached.length = 0;
    hat.visible = !eq.head;
    cape = null;
    const group = (parent) => {
      const g = new THREE.Group();
      parent.add(g);
      attached.push([parent, g]);
      return g;
    };
    if (eq.head) {
      const c = ITEMS[eq.head.id].color,
        g = group(head);
      part(g, 0, 0.24, 0, 0.55, 0.17, 0.52, c);
      for (const side of [-1, 1])
        part(g, side * 0.25, 0.06, 0.03, 0.075, 0.3, 0.43, c);
      part(g, 0, 0.15, -0.265, 0.54, 0.075, 0.04, "#fff4d7");
    }
    if (eq.body) {
      const c = ITEMS[eq.body.id].color,
        g = group(torso);
      part(g, 0, 0.08, -0.175, 0.47, 0.55, 0.09, c);
      part(g, 0, 0.12, -0.23, 0.12, 0.12, 0.03, "#f2b849");
      for (const side of [-1, 1])
        part(g, side * 0.28, 0.3, 0, 0.18, 0.16, 0.34, c);
    }
    if (eq.feet) {
      const c = ITEMS[eq.feet.id].color;
      for (const leg of legs) {
        const g = group(leg);
        part(g, 0, -0.43, -0.045, 0.24, 0.25, 0.33, c);
        part(g, 0, -0.54, -0.05, 0.25, 0.04, 0.34, "#fff4d7");
      }
    }
    if (eq.offhand) {
      const g = group(arms[0]);
      g.position.set(-0.05, -0.32, -0.17);
      part(g, 0, 0, 0, 0.43, 0.57, 0.1, "#b48a5c");
      part(g, 0, 0, -0.06, 0.34, 0.46, 0.035, "#cda474");
      part(g, 0, 0, -0.09, 0.11, 0.11, 0.035, "#a0aaa4");
    }
    if (eq.cape) {
      cape = new THREE.Group();
      cape.position.set(0, 1.12, 0.28);
      gear.add(cape);
      part(
        cape,
        0,
        -0.38,
        0.08,
        0.55,
        0.78,
        0.065,
        ITEMS[eq.cape.id]?.color || "#49bfd0",
      );
      part(cape, 0, -0.74, 0.08, 0.59, 0.08, 0.075, "#fff4d7");
      part(cape, 0, -0.3, 0.125, 0.17, 0.17, 0.025, "#f2b849").rotation.z =
        Math.PI / 4;
    }
  }

  const held = new THREE.Group();
  held.position.set(0, -0.43, -0.14);
  arms[1].add(held);
  return {
    root,
    head,
    arms,
    legs,
    held,
    setEquipment,
    appearance: a,
    animate(player, t, swing = 0, blocking = false) {
      const dt = Math.max(0, Math.min(0.05, t - lastTime));
      lastTime = t;
      const speed = Math.hypot(player.v.x, player.v.z),
        walk = (paceWeight +=
          (Math.min(1, speed / 4.4) - paceWeight) * (1 - Math.exp(-dt * 13))),
        phase = player.distance * 3.6;
      swim +=
        ((player.swimming ? (speed > 0.2 ? 1 : 0.55) : 0) - swim) *
        (1 - Math.exp(-10 * dt));
      const dive = player.divePose || 0;
      const tilt = swim * 1.03 * (1 - dive) + 1.39 * dive;
      root.position.set(
        player.p.x,
        player.p.y +
          swim * 0.58 * (1 - dive) +
          0.43 * dive -
          (player.seated?.x != null ? 0.5 : 0),
        player.p.z,
      );
      // Follow the shortest arc even when rotating across the yaw wrap.
      const delta = player.yaw - (bodyYaw ?? player.yaw);
      const lag = Math.max(
        -0.33,
        Math.min(
          0.33,
          Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.exp(-dt * 14),
        ),
      );
      bodyYaw = player.yaw - lag;
      root.rotation.set(-tilt - 0.048 * walk * (1 - swim), bodyYaw, 0, "YXZ");
      head.rotation.y = lag;
      head.rotation.x = player.pitch * 0.65 + tilt * 0.54;
      torso.position.y = 0.84 + Math.sin(phase * 2) * 0.013 * walk;
      for (let i = 0; i < 2; i++) {
        const stride = Math.sin(phase + i * Math.PI) * 0.55 * walk,
          stroke = Math.sin(t * 4.6 + i * Math.PI);
        legs[i].rotation.x =
          (player.flying ? -0.15 : player.grounded ? stride : -0.18) *
            (1 - swim) +
          Math.sin(t * 9.2 + i * Math.PI) * 0.25 * swim;
        if (player.seated) legs[i].rotation.x = 1.48;
        arms[i].rotation.x =
          (-stride * 0.8 + Math.sin(t * 2 + i) * 0.025) * (1 - swim) +
          (-1.25 + stroke * 0.75) * swim;
        arms[i].rotation.z =
          (i === 0 ? 1 : -1) *
          (0.05 + swim * (0.38 + 0.23 * Math.cos(t * 4.6 + i * Math.PI)));
      }
      arms[1].rotation.x -= Math.sin((swing / 0.28) * Math.PI) * 1.1;
      if (blocking) arms[0].rotation.x = -1.1;
      if (cape) cape.rotation.x = 0.15 + Math.sin(t * 4) * 0.04 + walk * 0.2;
    },
    dispose() {
      for (const m of materials.values()) m.dispose();
    },
  };
}
export class AvatarPreview {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.setClearColor("#dce8c6", 0);
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight("#fff4d7", "#657453", 2.5));
    const sun = new THREE.DirectionalLight("#fff0d1", 3);
    sun.position.set(-3, 5, -4);
    this.scene.add(sun);
    this.camera = new THREE.PerspectiveCamera(33, 1, 0.1, 15);
    this.camera.position.set(0, 1.35, -3.5);
    this.camera.lookAt(0, 0.92, 0);
    this.angle = -0.22;
    this.camera.position.z = -3.95;
    this.camera.lookAt(0, 0.94, 0);
    this.elapsed = 0;
    this.setAppearance({});
  }
  setAppearance(a) {
    if (this.avatar) {
      this.scene.remove(this.avatar.root);
      this.avatar.dispose();
    }
    this.avatar = makeAvatar(a);
    if (this.friend) {
      this.scene.remove(this.friend);
      this.friend.children.forEach((c) => c.material.dispose());
      this.friend = null;
    }
    if (a.partner) {
      const friend = (this.friend = new THREE.Group());
      companion(
        { phase: 0 },
        TRAIL[a.partner - 1],
        0,
        (_, x, y, z, w, h, d, c) => {
          const box = new THREE.Mesh(
            cube,
            new THREE.MeshStandardMaterial({ color: c }),
          );
          box.position.set(x, y, z);
          box.scale.set(w, h, d);
          friend.add(box);
        },
      );
      friend.position.set(-0.53, 0, -0.32);
      friend.scale.setScalar(0.62);
      this.scene.add(friend);
    }
    this.scene.add(this.avatar.root);
  }
  render(dt) {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight;
    if (!w || !h) return;
    if (this.width !== w || this.height !== h) {
      this.width = w;
      this.height = h;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    this.elapsed += dt;
    const p = {
      p: { x: 0, y: 0, z: 0 },
      v: { x: 0, z: 0 },
      yaw: this.angle + Math.sin(this.elapsed * 0.5) * 0.055,
      pitch: 0,
      distance: 0,
      grounded: true,
      flying: false,
    };
    this.avatar.animate(p, this.elapsed);
    if (this.friend) {
      this.avatar.root.position.x = 0.15;
      this.friend.position.y = 0.028 * Math.abs(Math.sin(this.elapsed * 2));
      this.friend.rotation.y = this.angle * 0.6;
    }
    this.renderer.render(this.scene, this.camera);
  }
}
