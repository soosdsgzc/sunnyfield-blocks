import { resizeLighting } from "./bloom.js";
import { QUALITY, TOY } from "./performance.js";
import { AdventureVisuals } from "./adventure-visuals.js";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { raycast } from "../game/physics.js";
import { makeAvatar } from "./avatar.js";
import { OUTFITS, SKIN_TONES, normalizeAppearance } from "../game/tasks.js";
import { cameraPose } from "./camera-rig.js";
import { BLOCKS, ITEMS, PALETTE, hash, EYE, boxes } from "../data/index.js";
import { makeAtlas, atlasMaterial, patchAtlas, iconFactory } from "./atlas.js";

export const qualityMethods = {
  resize() {
    const r = TOY[this.quality].dpr;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, r));
    this.renderer.setSize(innerWidth, innerHeight);
    resizeLighting(this);
    this.camera.aspect = this.handCamera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.handCamera.updateProjectionMatrix();
  },
  qualitySet(q) {
    this.quality = q;
    const budget = TOY[q];
    this.atlas.range.value = budget.relief;
    if (this.clouds.geometry.parameters.widthSegments !== budget.clouds[0]) {
      this.clouds.geometry.dispose();
      this.clouds.geometry = new THREE.SphereGeometry(0.62, ...budget.clouds);
    }
    const aniso = Math.min(
      budget.aniso,
      this.renderer.capabilities.getMaxAnisotropy() || 1,
    );
    for (const map of [this.atlas.texture, this.atlas.relief]) {
      if (map.anisotropy !== aniso) {
        map.anisotropy = aniso;
        map.minFilter =
          aniso > 1
            ? THREE.LinearMipmapLinearFilter
            : THREE.NearestMipmapLinearFilter;
        map.needsUpdate = true;
      }
    }
    this.renderer.shadowMap.enabled = q !== "low";
    const size = budget.shadow || 1536;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
      this.sun.shadow.mapSize.set(size, size);
    }
    this.scene.fog.near = QUALITY[q].fogNear;
    this.scene.fog.far = QUALITY[q].fogFar;
    this.resize();
    this.renderer.shadowMap.needsUpdate = this.renderer.shadowMap.enabled;
  },
};
