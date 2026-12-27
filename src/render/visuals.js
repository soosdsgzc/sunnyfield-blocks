import { SculptPool } from "./sculpt-pool.js";
import { PONY_BODY_SHIFT } from "./pony.js";
import { ContactShadowPool } from "./contact-shadows.js";
import { weaveSmooth } from "./weave.js";
import { flowerbed } from "./florets.js";
import { meadow } from "./meadow.js";
import { focusLens } from "./lens.js";
import { emitters } from "./bloom.js";
import { skyDetails, dome, daylight } from "./horizon.js";
import { updateShore } from "./lake-view.js";
import { studioDay } from "./marzipan-sky.js";
import { frameGrip } from "./woodland-grip.js";
import { motion, poseAvatar, handMotion } from "./gestures.js";
import { weather } from "./weather.js";
import { reeds } from "./reeds.js";
import { protectOutline } from "./outline.js";
import { makeTitle } from "./title.js";
import { makeMoon } from "./moon.js";
import { EditPreview } from "./edit-preview.js";
import { initializeLighting, skyColors } from "./lighting.js";
import { updateEnvMap, syncHand } from "./skylight.js";
import { qualityMethods } from "./quality.js";
import { skyMethods } from "./sky.js";
import { chunksMethods } from "./chunks.js";
import { heldMethods } from "./held.js";
import { wildlifeMethods } from "./wildlife.js";
import { AdventureVisuals } from "./adventure-visuals.js";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { raycast } from "../game/physics.js";
import { makeAvatar } from "./avatar.js";
import { OUTFITS, SKIN_TONES, normalizeAppearance } from "../game/tasks.js";
import { cameraPose } from "./camera-rig.js";
import { BLOCKS, ITEMS, PALETTE, hash, boxes } from "../data/index.js";
import { makeAtlas, atlasMaterial, patchAtlas, iconFactory } from "./atlas.js";
export class Visuals {
  constructor(canvas) {
    this.canvas = canvas;
    const context = canvas.getContext("webgl2", {
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    if (!context)
      throw new Error(
        "这个浏览器暂时无法显示 3D。请开启硬件加速，或使用新版 Chrome / Safari。",
      );
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      context,
      antialias: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.adventure = new AdventureVisuals(this.scene);
    this.scene.fog = new THREE.Fog("#ffedcd", 45, 78);
    this.camera = new THREE.PerspectiveCamera(
      72,
      innerWidth / innerHeight,
      0.06,
      240,
    );
    this.camera.rotation.order = "YXZ";
    this.atlas = makeAtlas();
    this.icon = iconFactory(this.atlas);
    this.opaque = atlasMaterial(this.atlas);
    this.water = patchAtlas(
      new THREE.MeshStandardMaterial({
        map: this.atlas.texture,
        vertexColors: true,
        transparent: true,
        opacity: 0.64,
        depthWrite: false,
        roughness: 0.185,
        metalness: 0.036,
      }),
      true,
    );
    this.glass = patchAtlas(
      new THREE.MeshPhongMaterial({
        map: this.atlas.texture,
        vertexColors: true,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        shininess: 80,
      }),
    );
    this.depth = patchAtlas(
      new THREE.MeshDepthMaterial({
        map: this.atlas.texture,
        alphaTest: 0.45,
        depthPacking: THREE.RGBADepthPacking,
      }),
    );
    this.materials = [this.opaque, this.water, this.glass];
    this.edits = new EditPreview(this);
    this.meshes = new Map();
    this.stats = { unitFaces: 0, quads: 0 };
    initializeLighting.call(this);
    this.skyUniforms = Object.assign(skyColors, skyDetails());
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(190, 24, 12),
      new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader:
          "varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: dome,
      }),
    );
    this.sky.renderOrder = -100;
    this.scene.add(this.sky);
    this.sunOrb = new THREE.Mesh(
      new THREE.BoxGeometry(8, 8, 0.6),
      new THREE.MeshBasicMaterial({ color: "#fff0ad", fog: false }),
    );
    this.moon = makeMoon();
    this.scene.add(this.sunOrb, this.moon);
    emitters(this);
    const starPos = [];
    for (let i = 0; i < 440; i++) {
      const a = hash(i, 1) * Math.PI * 2,
        h = hash(i, 2) * 0.9 + 0.1,
        r = Math.sqrt(1 - h * h);
      starPos.push(Math.cos(a) * r * 175, h * 175, Math.sin(a) * r * 175);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(
      sg,
      new THREE.PointsMaterial({
        color: "#fff5d8",
        size: 1.05,
        toneMapped: false,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
      }),
    );
    this.scene.add(this.stars);
    this.dummy = new THREE.Object3D();
    this.clouds = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.62, 10, 8),
      new THREE.MeshStandardMaterial({
        color: "#fff9ec",
        roughness: 0.95,
        metalness: 0,
        transparent: true,
        opacity: 0.93,
        depthWrite: false,
      }),
      180,
    );
    this.clouds.frustumCulled = false;
    this.clouds.renderOrder = -3;
    this.clouds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.cloudView = new THREE.Frustum();
    this.cloudProjection = new THREE.Matrix4();
    this.cloudBound = new THREE.Sphere();
    this.scene.add(this.clouds);
    this.outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.012, 1.012, 1.012)),
      new THREE.LineBasicMaterial({
        color: "#fff6ca",
        transparent: true,
        opacity: 0.9,
      }),
    );
    this.protectOutline = protectOutline(this.outline);
    this.outline.visible = false;
    this.scene.add(this.outline);
    // A decal does not need terrain lighting, shoreline reflections or
    // relief maps. Keep the same nine atlas frames, bias and depth test.
    this.crackMaterial = new THREE.MeshBasicMaterial({
      map: this.atlas.texture,
      transparent: true,
      alphaTest: 0.01,
      alphaToCoverage: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.crackMaterial.onBeforeCompile = (s) => {
      s.vertexShader =
        "attribute float tile;\n" +
        s.vertexShader.replace(
          "#include <uv_vertex>",
          `
        #include <uv_vertex>
        vMapUv=vec2((mod(tile,16.)*32.+8.+uv.x*16.)/512.,
            1.-(floor(tile/16.)*32.+8.+(1.-uv.y)*16.)/256.);
      `,
        );
    };
    this.crack = new THREE.Mesh(this.blockGeometry(54), this.crackMaterial);
    this.crack.visible = false;
    this.scene.add(this.crack);
    this.bounce = new THREE.Mesh(
      new THREE.BoxGeometry(1.015, 1.015, 1.015),
      new THREE.MeshBasicMaterial({
        color: "#fff2ba",
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      }),
    );
    this.bounce.visible = false;
    this.bounceTimer = 0;
    this.scene.add(this.bounce);
    this.particles = Array.from({ length: 128 }, () => ({ life: 0 }));
    this.particleIndex = 0;
    this.particleMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.1, 0.1, 0.1),
      new THREE.MeshLambertMaterial(),
      128,
    );
    // Allocate per-instance colour up front so a first click never
    // switches programs to enable instanceColor. Submit only live pieces.
    this.particleMesh.setColorAt(0, new THREE.Color(0xffffff));
    this.particleMesh.count = 0;
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.particleMesh);
    this.dropMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.23, 0.23, 0.23),
      new THREE.MeshLambertMaterial(),
      128,
    );
    this.dropMesh.frustumCulled = false;
    this.dropMesh.count = 0;
    this.scene.add(this.dropMesh);
    this.handScene = new THREE.Scene();
    this.handCamera = new THREE.PerspectiveCamera(
      60,
      innerWidth / innerHeight,
      0.01,
      5,
    );
    this.handHemi = new THREE.HemisphereLight();
    this.handSun = new THREE.DirectionalLight();
    this.handTorch = new THREE.PointLight("#ffba66", 0, 4);
    this.handScene.add(this.handHemi, this.handSun, this.handTorch);
    this.updateEnvMap = updateEnvMap;
    this.hand = new THREE.Group();
    const arm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.078, 0.22, 5, 12),
      new THREE.MeshStandardMaterial({
        roughness: 0.62,
        color: "#edba8c",
        map: weaveSmooth(0.055),
      }),
    );
    arm.position.set(0, -0.14, 0);
    arm.rotation.z = 0.27;
    // One skin material, separate named parts for both poses. Geometry is
    // replaced at the first heldItem call with the sculpted, shared seam.
    const shape = new THREE.SphereGeometry(1, 14, 10);
    const palm = new THREE.Mesh(shape, arm.material);
    palm.name = "palm";
    palm.scale.set(0.103, 0.076, 0.086);
    palm.position.set(-0.01, -0.008, -0.009);
    const thumb = new THREE.Mesh(shape, arm.material);
    thumb.name = "thumb";
    thumb.scale.set(0.043, 0.064, 0.042);
    thumb.position.set(-0.084, 0.002, 0.054);
    thumb.rotation.z = 0.58;
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.094, 0.102, 0.16, 14),
      new THREE.MeshStandardMaterial({
        roughness: 0.9,
        color: "#83bd55",
        map: weaveSmooth(0.135),
      }),
    );
    cuff.position.set(0.025, -0.255, 0);
    this.arm = arm;
    this.cuff = cuff;
    const roll = new THREE.Mesh(
      new THREE.TorusGeometry(0.088, 0.015, 7, 16),
      cuff.material,
    );
    roll.position.set(0.025, -0.18, 0);
    roll.rotation.x = Math.PI / 2;
    this.hand.add(arm, palm, thumb, cuff, roll);
    this.held = new THREE.Group();
    this.held.position.set(0, 0.14, -0.08);
    this.hand.add(this.held);
    this.handScene.add(this.hand);
    this.shield = new THREE.Group();
    const shieldBody = new THREE.Mesh(
      new RoundedBoxGeometry(0.38, 0.5, 0.07, 1, 0.02),
      new THREE.MeshStandardMaterial({ color: "#cda474", roughness: 0.8 }),
    );
    const shieldBoss = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.09, 0.04),
      new THREE.MeshStandardMaterial({
        color: "#a0aaa4",
        metalness: 0.5,
        roughness: 0.25,
      }),
    );
    shieldBoss.position.z = 0.06;
    this.shield.add(shieldBody, shieldBoss);
    this.sunBadge = new THREE.Group();
    const rim = new THREE.MeshStandardMaterial({
      color: "#ffe488",
      metalness: 0.62,
      roughness: 0.24,
    });
    for (const side of [-1, 1]) {
      for (const axis of [0, 1]) {
        const edge = new THREE.Mesh(
          new THREE.BoxGeometry(
            axis ? 0.37 : 0.024,
            axis ? 0.024 : 0.46,
            0.024,
          ),
          rim,
        );
        edge.position.set(axis ? 0 : side * 0.17, axis ? side * 0.23 : 0, 0.04);
        this.sunBadge.add(edge);
      }
    }
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4;
      const ray = new THREE.Mesh(
        new THREE.BoxGeometry(0.029, 0.062, 0.03),
        rim,
      );
      ray.rotation.z = -a;
      ray.position.set(0.116 * Math.sin(a), 0.116 * Math.cos(a), 0.048);
      this.sunBadge.add(ray);
    }
    this.shield.add(this.sunBadge);
    this.shieldBody = shieldBody;
    this.shieldCenter = shieldBoss;
    this.handScene.add(this.shield);
    this.handItem = -1;
    this.swing = 0;
    this.elapsed = 0;
    this.lastShadow = -1;
    this.quality = "medium";
    this.tempColor = new THREE.Color();
    this.avatar = null;
    this.appearanceKey = "";
    this.setAppearance({});
    this.resize();
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = shadowCanvas.height = 64;
    const ctx = shadowCanvas.getContext("2d"),
      gradient = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    gradient.addColorStop(0, "rgba(34,57,46,.5)");
    gradient.addColorStop(1, "rgba(34,57,46,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    this.sculpt = this.adventure.sculpt = new SculptPool(this.scene);
    this.contacts = this.adventure.contacts = new ContactShadowPool(
      this.scene,
      new THREE.CanvasTexture(shadowCanvas),
    );
    this.beacon = new THREE.Group();
    this.beaconArrow = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.25),
      new THREE.MeshStandardMaterial({
        color: "#f2b849",
        emissive: "#8b5716",
        emissiveIntensity: 0.22,
        roughness: 0.45,
      }),
    );
    this.beaconArrow.scale.set(1, 1.5, 1);
    this.beacon.add(this.beaconArrow);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.43, 0.025, 4, 24),
      new THREE.MeshBasicMaterial({ color: "#fff4d7" }),
    );
    ring.rotation.x = Math.PI / 2;
    this.beacon.add(ring);
    this.beacon.visible = false;
    this.scene.add(this.beacon);
    const wakeGeometry = new THREE.RingGeometry(0.8, 1, 24);
    this.wakes = Array.from({ length: 12 }, () => {
      const mesh = new THREE.Mesh(
        wakeGeometry,
        new THREE.MeshBasicMaterial({
          color: "#e1f5e5",
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      return { mesh, life: 0 };
    });
    this.wakeIndex = 0;
    this.lastWake = 0;
    this.wasSwimming = false;
    addEventListener("resize", () => this.resize());
  }
  pointerRay(pointer) {
    if (!pointer) return null;
    const v = new THREE.Vector3(pointer.x, pointer.y, 0.5)
      .unproject(this.camera)
      .sub(this.camera.position)
      .normalize();
    return {
      origin: {
        x: this.camera.position.x,
        y: this.camera.position.y,
        z: this.camera.position.z,
      },
      direction: { x: v.x, y: v.y, z: v.z },
    };
  }
  navigation(nav, active) {
    this.beacon.visible = !!(active && nav?.point);
    if (this.beacon.visible) {
      const p = nav.point;
      const dx = this.camera.position.x - p.x,
        dz = this.camera.position.z - p.z,
        length = Math.hypot(dx, dz) || 1;
      this.beacon.position.set(
        p.x + (dx / length) * 1.1,
        p.y - 0.4,
        p.z + (dz / length) * 1.1,
      );
      this.beaconArrow.position.y = 0.8 + Math.sin(this.elapsed * 2.5) * 0.12;
      this.beaconArrow.rotation.y = this.elapsed * 0.6;
    }
  }
  waterEffects(player, world, dt, menu) {
    const wet = player.swimming && !menu,
      speed = Math.hypot(player.v.x, player.v.z);
    if (
      wet &&
      (!this.wasSwimming ||
        (speed > 0.15 && this.elapsed - this.lastWake > 0.16))
    ) {
      const wake = this.wakes[this.wakeIndex++ % this.wakes.length];
      wake.life = 1;
      wake.mesh.position.set(
        player.p.x,
        player.waterSurface - 0.08,
        player.p.z,
      );
      this.lastWake = this.elapsed;
    }
    if (wet && !this.wasSwimming) {
      const before = this.swing;
      this.burst(
        player.p.x - 0.5,
        player.waterSurface - 0.55,
        player.p.z - 0.5,
        "#e1f5e5",
        10,
      );
      this.swing = before;
    }
    this.wasSwimming = wet;
    for (const w of this.wakes) {
      w.life -= dt * 1.25;
      w.mesh.visible = w.life > 0 && !menu;
      if (w.life > 0) {
        w.mesh.scale.setScalar(0.12 + (1 - w.life) * 0.85);
        w.mesh.material.opacity = w.life * 0.38;
      }
    }
    if (!wet && !menu && world) {
      const sunny = this.renderer.shadowMap.enabled
        ? THREE.MathUtils.smoothstep(this.sun.intensity, 0.6, 2.1) *
          this.skyUniforms.waterSun.value
        : 0;
      this.contacts.add(
        player.p,
        1.15 * (1 - 0.31 * sunny),
        0.69 * (1 - 0.73 * sunny),
        true,
      );
    }
  }
  setAppearance(a) {
    a = normalizeAppearance(a);
    const key = JSON.stringify(a);
    if (key === this.appearanceKey) return;
    this.appearanceKey = key;
    if (this.avatar) {
      this.scene.remove(this.avatar.root);
      this.avatar.dispose();
    }
    this.avatar = makeAvatar(a);
    this.scene.add(this.avatar.root);
    this.arm.material.color.set(SKIN_TONES[a.skin]);
    this.cuff.material.color.set(OUTFITS.find((o) => o.id === a.outfit).shirt);
    this.handItem = -1;
  }
  action(hit, kind = "mine") {
    if (kind === "eat") this.eatEnd = this.elapsed + 0.64;
    this.swing = 0.28;
    this.strikeEnd = kind === "mine" ? this.elapsed + 0.28 : 0;
    if (hit && kind === "mine")
      this.burst(
        hit.x + hit.normal.x * 0.55,
        hit.y + hit.normal.y * 0.55,
        hit.z + hit.normal.z * 0.55,
        BLOCKS[hit.id].color,
        4,
      );
    this.swing = 0.28;
  }

  burst(x, y, z, color, n = 15) {
    for (let i = 0; i < n; i++) {
      const p = this.particles[this.particleIndex++ % 128],
        h = hash(this.particleIndex, Math.floor(this.elapsed * 60));
      Object.assign(p, {
        x: x + 0.5,
        y: y + 0.55,
        z: z + 0.5,
        size: 0.48 + h * 0.82,
        spin: (hash(i, 7) - 0.5) * 23,
        shade: 0.72 + hash(i, 3) * 0.52,
        vx: (h - 0.5) * 3,
        vy: 1.5 + hash(i, 4) * 2,
        vz: (hash(i, this.particleIndex) - 0.5) * 3,
        life: 0.4 + hash(i, 8) * 0.35,
        color,
      });
    }
    this.swing = 0.23;
  }
  placed(x, y, z) {
    this.placeEnd = this.elapsed + 0.28;
    this.bounce.position.set(x + 0.5, y + 0.5, z + 0.5);
    this.bounceTimer = 0.22;
    this.bounce.visible = true;
    this.swing = 0.2;
  }
  target(hit, progress = 0) {
    this.outline.visible = !!hit;
    this.crack.visible = !!hit && progress > 0;
    if (!hit) return;
    const bb = boxes(hit.code, true),
      lo = [1, 1, 1],
      hi = [0, 0, 0];
    for (const b of bb)
      for (let a = 0; a < 3; a++) {
        lo[a] = Math.min(lo[a], b[a]);
        hi[a] = Math.max(hi[a], b[a + 3]);
      }
    this.outline.position.set(
      hit.x + (lo[0] + hi[0]) / 2,
      hit.y + (lo[1] + hi[1]) / 2,
      hit.z + (lo[2] + hi[2]) / 2,
    );
    this.outline.scale.set(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
    if (progress > 0) {
      this.crack.position.copy(this.outline.position);
      this.crack.scale.copy(this.outline.scale).multiplyScalar(1.003);
      const a = this.crack.geometry.getAttribute("tile");
      a.array.fill(54 + Math.min(8, Math.floor(progress * 9)));
      a.needsUpdate = true;
    }
  }

  render(
    player,
    time,
    dt,
    {
      menu = false,
      bob = true,
      mining = false,
      fov = 72,
      view = "first",
      world = null,
      appearance = {},
      equipment = {},
      blocking = false,
    } = {},
  ) {
    this.setAppearance(appearance);
    const p = player.p;
    let sway = 0;
    this.swing = Math.max(0, this.swing - dt);
    this.avatar.setEquipment(equipment);
    this.avatar.animate(player, this.elapsed, this.swing, blocking);
    const m = motion(
      this,
      player,
      dt,
      bob,
      BLOCKS[this.handItem] ? null : ITEMS[this.handItem]?.tool,
    );
    this.avatar.root.position.y -= player.stepLift || 0;
    poseAvatar(this.avatar, m);
    if (player.cart) {
      this.avatar.root.position.y += 0.1;
      for (const leg of this.avatar.legs) leg.rotation.x = 1.45;
    }
    if (player.mounted) {
      this.avatar.root.position.y += 0.86 + PONY_BODY_SHIFT;
      for (const leg of this.avatar.legs) leg.rotation.x = 1.2;
    }
    this.shield.visible = !!equipment.offhand;
    const sun = equipment.offhand?.id === 317;
    this.sunBadge.visible = sun;
    this.shieldBody.material.color.set(sun ? "#226274" : "#cda474");
    this.shieldCenter.rotation.z = sun ? Math.PI / 4 : 0;
    this.shieldCenter.material.color.set(
      sun ? (blocking ? "#feffca" : "#ffc644") : "#a0aaa4",
    );
    this.shield.position.set(
      blocking ? -0.25 : -0.49,
      blocking ? -0.12 : -0.36,
      -0.72,
    );
    this.shield.rotation.set(
      blocking ? -0.1 : 0.2,
      blocking ? -0.1 : 0.4,
      -0.12,
    );
    this.avatar.root.visible = !menu && view !== "first";
    if (menu) {
      const a = this.elapsed * 0.018;
      this.camera.position.set(16 + Math.sin(a) * 2, 29, 23);
      this.camera.lookAt(0, 20, -4);
    } else if (view !== "first" && world) {
      const pose = cameraPose(world, player, view, dt);
      this.camera.position.set(pose.origin.x, pose.origin.y, pose.origin.z);
      this.camera.lookAt(
        pose.origin.x + pose.direction.x,
        pose.origin.y + pose.direction.y,
        pose.origin.z + pose.direction.z,
      );
      this.avatar.root.visible = pose.distance > 0.55;
      this.cameraDistance = pose.distance;
    } else {
      player.cameraArm = null;
      sway = m.walkBob;
      this.camera.position.set(
        p.x,
        p.y + player.eyeHeight + (player.swimming ? 0 : sway - player.land),
        p.z,
      );
      this.camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");
    }
    if (this.planView) {
      this.camera.position.copy(this.planView.eye);
      this.camera.lookAt(this.planView.center);
      this.camera.rotateY(0.22);
      this.avatar.root.visible = false;
    }
    const targetFov = fov + (Math.hypot(player.v.x, player.v.z) > 5 ? 4 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.01) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
      this.camera.updateProjectionMatrix();
    }
    this.dipped = player.underwater && !menu;
    this.environment(time, p, dt);
    this.opaque.userData.time.value = this.elapsed;
    if (this.storyGame)
      weather(this, this.storyGame, dt, menu, this.weatherEnabled);
    daylight(this, this.storyGame, dt, menu);
    studioDay(this, menu);
    updateShore(this, player, world, menu);
    meadow(this, player, world, menu);
    flowerbed(this, player, world, menu);
    reeds(this, player, world);
    if (bob && view === "first" && !this.planView && !menu)
      this.camera.rotation.z = m.roll;
    this.waterEffects(player, world, dt, menu);
    let chips = 0;
    for (let i = 0; i < 128; i++) {
      const q = this.particles[i];
      q.life -= dt;
      if (q.life > 0) {
        q.vy -= 12 * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.z += q.vz * dt;
        this.dummy.position.set(q.x, q.y, q.z);
        this.dummy.rotation.set(q.life * q.spin, q.life * 5, q.spin);
        this.dummy.scale.setScalar(q.size * Math.min(1, q.life * 4));
        this.particleMesh.setColorAt(
          chips,
          this.tempColor.set(q.color).multiplyScalar(q.shade),
        );
        this.dummy.updateMatrix();
        this.particleMesh.setMatrixAt(chips++, this.dummy.matrix);
      }
    }
    this.particleMesh.count = chips;
    if (chips) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      this.particleMesh.instanceColor.needsUpdate = true;
    }
    this.bounceTimer -= dt;
    if (this.bounceTimer > 0) {
      const q = this.bounceTimer / 0.22;
      this.bounce.scale.setScalar(1 + Math.sin((1 - q) * Math.PI) * 0.055);
      this.bounce.material.opacity = q * 0.18;
    } else this.bounce.visible = false;
    this.renderer.info.autoReset = false;
    this.renderer.info.reset();
    if (this.fx) this.fx.tilt.value.setScalar(0);
    if (menu) {
      this.title ??= makeTitle();
      this.title(this.renderer, this.camera.aspect, this.elapsed);
      return;
    }
    this.camera.rotation.z += m.chip * 0.18;
    this.avatar.collect(this.sculpt);
    this.sculpt.finish();
    this.contacts.finish();
    this.protectOutline(this.camera);
    this.selectLayers();
    this.updateEnvMap();
    syncHand(this);
    const air = this.skyUniforms.air.value;
    this.glass.blendAlpha = Math.max(air.z, air.y * 0.65);
    // A new Metal pipeline may stall on its first actual draw even if
    // shaders were linked ahead of time. Prime the two small overlays once
    // per output format during world entry. Neither writes depth or colour.
    const format = this.fx ? "hdr" : "screen";
    const prepare =
      this.feedbackFormat !== format &&
      !this.crack.visible &&
      !this.bounce.visible;
    if (prepare)
      for (const m of [this.crack, this.bounce]) {
        m.visible = true;
        m.frustumCulled = false;
        m.material.colorWrite = false;
      }
    if (this.fx) {
      const fx = this.fx;
      if (!this.planView && !this.dipped)
        fx.tilt.value.set(
          fx.radius / fx.readBuffer.width,
          fx.radius / fx.readBuffer.height,
        );
      focusLens(this);
      fx.render(dt);
    } else this.renderer.render(this.scene, this.camera);
    if (prepare) {
      this.feedbackFormat = format;
      for (const m of [this.crack, this.bounce]) {
        m.visible = false;
        m.frustumCulled = true;
        m.material.colorWrite = true;
      }
    }
    if (!menu && !this.planView && view === "first") {
      const swing = Math.sin((this.swing / 0.28) * Math.PI) * 0.19,
        stroke = m.stroke;
      // Keep the cuff inside the 60° hand camera, with room on the
      // outside for the pick head even at 4:3. Do not move the world view.
      const aspect = this.handCamera.aspect;
      this.hand.position.set(
        Math.min(0.49, 0.37 * aspect - 0.15),
        -0.258 + sway * 0.8 - swing + stroke,
        -0.923 - Math.abs(stroke) - 0.15 * Math.max(0, 1.6 - aspect),
      );
      this.hand.rotation.set(
        -0.12 - swing * 1.5 - stroke * 2,
        0.12,
        0.05 - swing,
      );
      handMotion(this.hand, m);
      // Limit only the outward end of the look sway. The bow string
      // is the closest part to the camera and can otherwise leave frame.
      this.hand.position.x = Math.min(
        this.hand.position.x,
        0.42 * aspect - 0.2,
      );
      frameGrip(this, aspect);
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(this.handScene, this.handCamera);
      this.renderer.autoClear = true;
    }
  }
}

Object.assign(
  Visuals.prototype,
  qualityMethods,
  skyMethods,
  chunksMethods,
  heldMethods,
  wildlifeMethods,
);
