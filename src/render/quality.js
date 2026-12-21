import { resizeLighting } from "./bloom.js";
import { QUALITY } from "./performance.js";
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
    const r = this.quality === "low" ? 1 : this.quality === "high" ? 2 : 1.5;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, r));
    this.renderer.setSize(innerWidth, innerHeight);
    resizeLighting(this);
    this.camera.aspect = this.handCamera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.handCamera.updateProjectionMatrix();
  },
  qualitySet(q) {
    this.quality = q;
    this.renderer.shadowMap.enabled = q !== "low";
    const size = q === "high" ? 2048 : 1536;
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
