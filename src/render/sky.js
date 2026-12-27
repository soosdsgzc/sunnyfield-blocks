import { QUALITY } from "./performance.js";
import { shadowInterval, shadowCasterInRange } from "./performance.js";
import { nightLight } from "./lighting.js";
import { AdventureVisuals } from "./adventure-visuals.js";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { raycast } from "../game/physics.js";
import { makeAvatar } from "./avatar.js";
import { OUTFITS, SKIN_TONES, normalizeAppearance } from "../game/tasks.js";
import { cameraPose } from "./camera-rig.js";
import { BLOCKS, ITEMS, PALETTE, hash, EYE, boxes } from "../data/index.js";
import { makeAtlas, atlasMaterial, patchAtlas, iconFactory } from "./atlas.js";

export const skyMethods = {
  environment(time, p, dt) {
    this.elapsed += dt;
    const theta = (time - 0.25) * Math.PI * 2,
      altitude = Math.sin(theta),
      day = Math.max(0, altitude),
      sunset = 1 - THREE.MathUtils.smoothstep(Math.abs(altitude), 0, 0.42),
      night = 1 - THREE.MathUtils.smoothstep(altitude, -0.13, 0.23);
    const top = new THREE.Color("#111f43").lerp(
        new THREE.Color("#38a5f4"),
        Math.min(1, day * 2),
      ),
      bottom = new THREE.Color("#1c2d50")
        .lerp(new THREE.Color("#bee6f3"), Math.min(1, day * 2))
        .lerp(new THREE.Color("#ff9659"), sunset * 0.84);
    top.lerp(new THREE.Color("#db87a9"), sunset * 0.44);
    this.skyUniforms.air.value.set(Math.min(1, day * 2), sunset, night, 1);
    nightLight.value = night;
    // Use the same continuous weights as the terrain. Fade down the stairs
    // so crossing a depth threshold never flashes the sky or the key light.
    const area = this.biome,
      modern = area?.raised,
      legacyCave = !modern && area?.id === "cave";
    const [, sand, green, snow] = area?.weights || [1, 0, 0, 0];
    const damp = 1 - Math.exp(-dt * 5);
    const cave = (this.subsurface = THREE.MathUtils.lerp(
      this.subsurface || 0,
      modern ? THREE.MathUtils.smoothstep(area.depth, 3, 10) : 0,
      damp,
    ));
    if (modern) {
      const daylight = Math.min(1, day * 2);
      bottom
        .lerp(new THREE.Color("#ffd183"), sand * daylight * 0.77)
        .lerp(new THREE.Color("#83cba6"), green * daylight * 0.81)
        .lerp(new THREE.Color("#c1dfff"), snow * daylight * 0.9);
      top
        .lerp(new THREE.Color("#4ba0fa"), snow * daylight * 0.85)
        .lerp(new THREE.Color("#57dfcd"), green * daylight * 0.65);
      this.caveFog ??= new THREE.Color(area.fog);
      this.caveSky ??= new THREE.Color(area.sky);
      if (area.id === "cave") {
        this.caveFog.lerp(new THREE.Color(area.fog), damp);
        this.caveSky.lerp(new THREE.Color(area.sky), damp);
      }
      bottom.lerp(this.caveFog, cave);
      top.lerp(this.caveSky, cave);
    } else if (this.biome) {
      bottom.lerp(new THREE.Color(this.biome.fog), Math.min(0.25, day * 0.3));
      top.lerp(new THREE.Color(this.biome.sky), Math.min(0.18, day * 0.2));
    }
    if (this.dipped) {
      top.set("#88e1ee");
      bottom.set("#429eb1");
    }
    this.skyUniforms.top.value.copy(top);
    this.skyUniforms.bottom.value.copy(bottom);
    this.scene.fog.color.copy(bottom);
    const view = QUALITY[this.quality || "medium"];
    this.scene.fog.near = legacyCave
      ? 12
      : THREE.MathUtils.lerp(
          view.fogNear * (1 - 0.34 * snow - 0.22 * green),
          5,
          cave,
        );
    this.scene.fog.far = legacyCave
      ? 55
      : THREE.MathUtils.lerp(
          view.fogFar * (1 - 0.19 * snow - 0.11 * green),
          36,
          cave,
        );
    if (this.dipped) {
      this.scene.fog.near = 1;
      this.scene.fog.far = 15;
    }
    this.sky.position.copy(this.camera.position);
    this.stars.position.copy(this.camera.position);
    this.stars.material.opacity = night * night;
    this.moon.material.opacity = night;
    this.hemi.intensity = legacyCave ? 0.95 : 0.35 + day * 0.82;
    this.hemi.color
      .set("#9ac1ee")
      .lerp(new THREE.Color("#9fd4ff"), Math.min(1, day * 3));
    this.hemi.groundColor
      .set("#596278")
      .lerp(new THREE.Color("#8c7956"), Math.min(1, day * 3));
    this.sun.intensity = 0.24 + day * 2.68;
    this.sun.color
      .set("#ffe6b3")
      .lerp(new THREE.Color("#7ba6d6"), night)
      .lerp(new THREE.Color("#ff9d5c"), sunset * 0.88);
    if (modern) {
      this.hemi.intensity = THREE.MathUtils.lerp(
        this.hemi.intensity * (1 - 0.19 * green),
        1.68,
        cave,
      );
      this.sun.intensity = THREE.MathUtils.lerp(
        this.sun.intensity * (1 - 0.31 * green),
        0.39,
        cave,
      );
      this.hemi.color.lerp(this.caveSky, cave * 0.57);
      this.hemi.groundColor.lerp(this.caveSky, cave * 0.52);
      this.sun.color
        .lerp(new THREE.Color("#ffe5aa"), 0.52 * sand * day)
        .lerp(new THREE.Color("#d7efff"), 0.7 * snow * day);
    }
    // Cross-fade the key light around the horizon, avoiding a single-frame flip.
    const horizontal =
        Math.cos(theta) *
        (2 * THREE.MathUtils.smoothstep(altitude, -0.095, 0.095) - 1),
      px = Math.floor(p.x * 2) / 2,
      pz = Math.floor(p.z * 2) / 2;
    this.sun.target.position.set(px, Math.max(6, p.y - 3), pz);
    this.sun.position.set(
      px + horizontal * 50,
      p.y + 12 + Math.max(0.18, Math.abs(altitude)) * 70,
      pz + 27,
    );
    this.sunOrb.position
      .copy(this.camera.position)
      .add(
        new THREE.Vector3(Math.cos(theta) * 135, Math.sin(theta) * 135, -65),
      );
    this.moon.position
      .copy(this.camera.position)
      .add(
        new THREE.Vector3(-Math.cos(theta) * 135, -Math.sin(theta) * 135, -65),
      );
    this.sunOrb.lookAt(this.camera.position);
    this.moon.lookAt(this.camera.position);
    // Cull whole puffs outside the camera. Five overlapping lobes share a
    // drift anchor so they never separate at the edge of the wrap interval.
    const bank = snow * THREE.MathUtils.smoothstep(p.y, 97, 111);
    this.camera.updateMatrixWorld();
    this.cloudView.setFromProjectionMatrix(
      this.cloudProjection.multiplyMatrices(
        this.camera.projectionMatrix,
        this.camera.matrixWorldInverse,
      ),
    );
    const mesh = this.clouds,
      part = this.dummy,
      sphere = this.cloudBound;
    let count = 0;
    part.rotation.set(0, 0, 0);
    for (let group = 0; group < (bank > 0.015 ? 36 : 12); group++) {
      const ridge = group >= 12,
        span = ridge ? 144 : 170;
      const wrap = (n) => THREE.MathUtils.euclideanModulo(n, span) - span * 0.5;
      const x =
        p.x +
        wrap(
          hash(group, ridge ? 21 : 5) * span +
            this.elapsed * (ridge ? 0.21 : 0.3) -
            p.x +
            (ridge ? 0 : 85),
        );
      const z =
        p.z + wrap(hash(group, ridge ? 31 : 6) * span - p.z + (ridge ? 0 : 85));
      const y = ridge
        ? 90 + hash(group, 11) * 6
        : 47 +
          (this.lift || 0) +
          hash(group, 7) * 8 +
          (Math.hypot(x - 3, z + 28) < 16 ? 10 : 0);
      sphere.center.set(x, y + 1, z);
      sphere.radius = ridge ? 24 : 11;
      if (!this.cloudView.intersectsSphere(sphere)) continue;
      const size = ridge ? 2.1 * bank : 0.865 + 0.52 * hash(group, 20);
      for (let j = 0; j < 5; j++) {
        const i = group * 5 + j,
          lobe = [-2, 2, -1, 1, 0][j];
        const crown = lobe === 0 ? 1 : Math.abs(lobe) === 1 ? 0.56 : 0.14;
        part.position.set(
          x + lobe * 2.67 * size,
          y + (ridge ? 0.5 : 1.49) * crown * size,
          z + (hash(i, 96) - 0.5) * 1.55 * size,
        );
        part.scale.set(
          (4.15 + crown * 0.95) * size,
          (2.04 + 2.65 * crown + hash(i, 18) * 0.65) *
            size *
            (ridge ? 0.47 : 1),
          (3.15 + 2.7 * crown) * size,
        );
        part.updateMatrix();
        mesh.setMatrixAt(count++, part.matrix);
      }
    }
    mesh.count = count;
    mesh.visible = count > 0 && !this.dipped && (this.subsurface || 0) < 0.95;
    this.clouds.instanceMatrix.needsUpdate = true;
    this.water.userData.time.value = this.elapsed;
    const shadowMap = this.renderer.shadowMap;
    if (!shadowMap.enabled) return;
    const elapsed = this.elapsed - this.lastShadow;
    const sinceMove = Math.hypot(
      px - (this.shadowX ?? px),
      pz - (this.shadowZ ?? pz),
    );
    const interval = shadowInterval(this.frameMs || 16.67);
    // Edits get a shorter delay. Background chunk arrivals share the next
    // scheduled refresh, instead of forcing a full shadow pass per frame.
    if (
      shadowMap.needsUpdate ||
      sinceMove > 6 ||
      elapsed >= (this.editShadow ? Math.min(0.065, interval) : interval)
    ) {
      let count = 0;
      for (const { meshes, x, z } of this.meshes.values()) {
        const near = shadowCasterInRange(x, z, px, pz);
        for (const m of meshes)
          if (m.material === this.opaque) {
            m.castShadow = near;
            if (near) count++;
          }
      }
      this.shadowCasters = count;
      this.shadowX = px;
      this.shadowZ = pz;
      this.shadowFrames = (this.shadowFrames || 0) + 1;
      shadowMap.needsUpdate = true;
      this.editShadow = false;
      this.lastShadow = this.elapsed;
    }
  },
};
