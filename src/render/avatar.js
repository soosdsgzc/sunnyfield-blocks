import { wardrobeLight } from "./skylight.js";
import { SculptPool } from "./sculpt-pool.js";
import { HAIR } from "../data/appearance.js";
import { TRAIL } from "../data/expedition.js";
import { companion } from "./companions.js";
import { ITEMS } from "../data/index.js";
import * as THREE from "three";
import { OUTFITS, SKIN_TONES, normalizeAppearance } from "../game/tasks.js";
export function makeAvatar(appearance) {
  const a = normalizeAppearance(appearance),
    outfit = { ...OUTFITS.find((o) => o.id === a.outfit) },
    root = new THREE.Group();
  if (HAIR[a.hairColor]) outfit.hair = HAIR[a.hairColor];
  const part = (
    parent,
    x,
    y,
    z,
    w,
    h,
    d,
    color,
    shape = "sphere",
    tier = "matte",
    rz = 0,
    rx = 0,
  ) => {
    const m = new THREE.Object3D();
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.rotation.set(rx, 0, rz, "YXZ");
    m.userData = { shape, tier, color };
    parent.add(m);
    return m;
  };
  const skin = SKIN_TONES[a.skin],
    ink = "#29243a",
    boot = "#753b27",
    eyes = [];
  const torso = new THREE.Group(),
    head = new THREE.Group(),
    hat = new THREE.Group();
  root.add(torso, head);
  head.add(hat);
  head.position.y = 1.444;
  const body = (...args) => part(torso, ...args),
    face = (...args) => part(head, ...args),
    cap = (...args) => part(hat, ...args);
  body(0, 0.082, 0, 0.475, 0.667, 0.342, outfit.shirt, "capsule");
  body(0, -0.146, 0, 0.46, 0.089, 0.336, outfit.trim, "cylinder");
  body(0, 0.316, 0, 0.49, 0.38, 0.42, outfit.trim, "torus", "matte", 0, 1.57);
  body(0, 0.046, 0.211, 0.377, 0.414, 0.201, outfit.pack, "box");
  body(0, 0.151, 0.307, 0.392, 0.142, 0.056, outfit.hat, "box");
  body(0, 0.073, 0.342, 0.076, 0.099, 0.036, "#ffce48", "box", "gloss");
  face(0, 0, 0, 0.51, 0.484, 0.477, skin, "sphere", "skin");
  face(0, 0.072, 0.062, 0.544, 0.451, 0.46, outfit.hair);
  face(0, -0.046, -0.237, 0.045, 0.038, 0.047, skin, "sphere", "skin");
  face(0, -0.113, -0.211, 0.073, 0.026, 0.021, "#944637", "sphere", "skin");
  const style = a.hairStyle || 0;
  for (let i = -2; i <= 2; i++) {
    const h = [0.102, 0.157 - 0.035 * i, 0.112 + 0.075 * (Math.abs(i) % 2)][
      style
    ];
    face(
      i * 0.083,
      0.173 - h * 0.29,
      -0.212 + i * i * 0.019,
      0.104,
      h,
      0.099,
      outfit.hair,
      "capsule",
      "matte",
      style === 1 ? -0.64 : 0.22 * i,
    );
  }
  for (const s of [-1, 1]) {
    face(0.241 * s, -0.013, 0, 0.081, 0.101, 0.088, skin, "sphere", "skin");
    face(
      0.222 * s,
      0.081,
      -0.066,
      0.082,
      0.202,
      0.177,
      outfit.hair,
      "capsule",
      "matte",
      s * 0.218,
    );
    face(
      0.145 * s,
      -0.07,
      -0.187,
      0.079,
      0.044,
      0.032,
      "#ff907d",
      "sphere",
      "skin",
    );
    const eye = new THREE.Group();
    eyes.push(eye);
    head.add(eye);
    eye.position.set(s * 0.1, -0.006, -0.218);
    part(eye, 0, 0, 0, 0.064, 0.085, 0.039, ink, "sphere", "gloss");
    part(
      eye,
      -0.01,
      0.016,
      -0.017,
      0.022,
      0.025,
      0.011,
      "#fffef0",
      "sphere",
      "skin",
    );
    body(0.149 * s, 0.113, -0.125, 0.049, 0.428, 0.053, outfit.pack, "capsule");
    body(
      0.149 * s,
      0.007,
      -0.155,
      0.063,
      0.054,
      0.028,
      "#ffe77e",
      "box",
      "gloss",
    );
  }
  const sun = a.outfit === "sun",
    ocean = a.outfit === "ocean";
  cap(0, 0.247, 0.018, 0.588, 0.219, 0.565, outfit.hat, "dome");
  cap(0, 0.183, 0, 0.581, 0.068, 0.566, outfit.shirt, "cylinder");
  if (sun) {
    cap(0, 0.151, 0, 0.797, 0.036, 0.736, outfit.hat, "skirt");
    cap(
      -0.198,
      0.207,
      -0.212,
      0.142,
      0.151,
      0.043,
      "#fff8d3",
      "leaf",
      "matte",
      -0.58,
    );
  } else if (ocean) {
    for (const s of [-1, 1]) {
      cap(
        0.113 * s,
        0.157,
        -0.242,
        0.198,
        0.139,
        0.081,
        "#efa636",
        "torus",
        "gloss",
      );
      cap(
        0.113 * s,
        0.157,
        -0.24,
        0.153,
        0.107,
        0.051,
        "#5ccce5",
        "sphere",
        "gloss",
      );
    }
  } else {
    cap(0, 0.172, -0.229, 0.528, 0.052, 0.32, outfit.hat);
    cap(
      0,
      0.262,
      -0.241,
      0.086,
      0.104,
      0.052,
      outfit.trim,
      "leaf",
      "skin",
      0.46,
    );
  }
  const arms = [],
    legs = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(),
      leg = new THREE.Group();
    arms.push(arm);
    legs.push(leg);
    arm.position.set(s * 0.281, 1.153, 0);
    leg.position.set(s * 0.117, 0.582, 0);
    root.add(arm, leg);
    part(arm, 0, -0.119, 0, 0.202, 0.362, 0.238, outfit.shirt, "capsule");
    part(arm, 0, -0.242, 0, 0.201, 0.063, 0.224, outfit.trim, "cylinder");
    part(arm, 0, -0.334, 0, 0.166, 0.27, 0.193, skin, "capsule", "skin");
    part(arm, 0, -0.452, -0.02, 0.183, 0.182, 0.201, skin, "sphere", "skin");
    part(leg, 0, -0.152, 0, 0.214, 0.53, 0.252, "#34455b", "capsule");
    part(leg, 0, -0.406, 0, 0.217, 0.226, 0.249, boot, "cylinder");
    part(leg, 0, -0.474, -0.043, 0.224, 0.199, 0.335, boot, "sphere", "skin");
    part(
      leg,
      0,
      -0.535,
      -0.043,
      0.221,
      0.079,
      0.326,
      "#c68c57",
      "sphere",
      "skin",
    );
  }
  let blinkAt = 3.5 + Math.random() * 2;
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
      part(g, 0, 0.221, 0, 0.628, 0.267, 0.618, c, "dome", "gloss");
      part(g, 0, 0.116, 0, 0.624, 0.063, 0.613, "#fff1ab", "cylinder", "gloss");
      for (const s of [-1, 1])
        part(
          g,
          s * 0.258,
          0.017,
          0.021,
          0.115,
          0.276,
          0.237,
          c,
          "capsule",
          "gloss",
        );
    }
    if (eq.body) {
      const c = ITEMS[eq.body.id].color,
        g = group(torso);
      part(g, 0, 0.09, -0.094, 0.518, 0.526, 0.236, c, "capsule", "gloss");
      part(
        g,
        0,
        0.16,
        -0.22,
        0.116,
        0.152,
        0.073,
        "#ffcf49",
        "crystal",
        "gloss",
      );
      for (const s of [-1, 1])
        part(
          group(arms[s < 0 ? 0 : 1]),
          0,
          -0.01,
          0,
          0.278,
          0.185,
          0.35,
          c,
          "dome",
          "gloss",
        );
    }
    if (eq.feet)
      for (const leg of legs)
        part(
          group(leg),
          0,
          -0.444,
          -0.037,
          0.254,
          0.274,
          0.383,
          ITEMS[eq.feet.id].color,
          "capsule",
          "gloss",
        );
    if (eq.offhand) {
      const g = group(arms[0]);
      g.position.set(-0.05, -0.32, -0.184);
      part(g, 0, 0, 0, 0.43, 0.57, 0.1, "#b48a5c", "box");
      part(g, 0, 0, -0.06, 0.34, 0.46, 0.035, "#cda474", "box");
      part(g, 0, 0, -0.09, 0.11, 0.11, 0.035, "#a0aaa4", "crystal", "gloss");
    }
    if (eq.cape) {
      const c = ITEMS[eq.cape.id]?.color || "#49bfd0";
      cape = new THREE.Group();
      cape.position.set(0, 1.16, 0.351);
      gear.add(cape);
      cape.lower = new THREE.Group();
      cape.lower.position.y = -0.367;
      cape.add(cape.lower);
      part(cape, 0, -0.177, 0, 0.538, 0.394, 0.065, c, "skirt");
      part(cape.lower, 0, -0.183, 0, 0.594, 0.421, 0.064, c, "cylinder");
      part(
        cape.lower,
        0,
        -0.376,
        0,
        0.606,
        0.063,
        0.071,
        "#fff2db",
        "cylinder",
      );
      part(
        cape,
        0,
        -0.232,
        0.04,
        0.176,
        0.195,
        0.04,
        "#ffce54",
        "crystal",
        "gloss",
      );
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
      const breathe = Math.sin(t * 2.4) * 0.011;
      torso.position.y += breathe;
      for (const arm of arms) arm.position.y = 1.153 + breathe;
      const blink = t - blinkAt;
      if (blink > 0.14) blinkAt = t + 3.5 + Math.random() * 2;
      for (const eye of eyes)
        eye.scale.y =
          1 -
          (blink >= 0 && blink < 0.14
            ? 0.85 * Math.sin((Math.PI * blink) / 0.14)
            : 0);
      const squash = Math.min(1, (player.land || 0) / 0.12);
      root.scale.set(1 + 0.06 * squash, 1 - 0.08 * squash, 1 + 0.06 * squash);
      if (cape) {
        const air = player.grounded ? 0 : 0.21;
        cape.rotation.x = -0.11 - 0.28 * walk - air - 0.06 * Math.sin(t * 4);
        cape.lower.rotation.x =
          -0.15 * walk - 0.12 * Math.sin(t * 5 - 0.9) - air * 0.7;
      }
    },
    collect(pool) {
      if (!root.visible) return;
      root.updateMatrixWorld(true);
      root.traverseVisible((o) => {
        const { shape, tier, color } = o.userData;
        if (shape) pool.submit(shape, tier, o.matrixWorld, color);
      });
    },
    // Bone nodes only. Geometry and materials are shared by the pool.
    dispose() {
      root.clear();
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
    this.pool = new SculptPool(this.scene);
    this.studio = wardrobeLight(this.renderer, this.scene);
    this.scene.add(new THREE.HemisphereLight("#f3faff", "#8c7956", 2.08));
    const sun = new THREE.DirectionalLight("#ffebc3", 2.84);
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
    this.friend = TRAIL[a.partner - 1];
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
    this.pool.begin("high");
    if (this.friend) {
      this.avatar.root.position.x = 0.177;
      companion(
        {
          x: -0.531,
          y: 0,
          z: -0.32,
          phase: 0,
          yaw: this.angle * 0.6,
          growAt: 1,
        },
        this.friend,
        this.elapsed,
        this.pool,
      );
    }
    this.avatar.collect(this.pool);
    this.pool.finish();
    this.renderer.render(this.scene, this.camera);
  }
}
