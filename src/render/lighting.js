import * as THREE from "three";
export function initializeLighting() {
  this.hemi = new THREE.HemisphereLight("#9fd4ff", "#867554", 1.17);
  this.scene.add(this.hemi);
  this.sun = new THREE.DirectionalLight("#fff1cd", 2.6);
  this.sun.castShadow = true;
  this.sun.shadow.mapSize.set(2048, 2048);
  Object.assign(this.sun.shadow.camera, {
    left: -24,
    right: 24,
    top: 24,
    bottom: -24,
    near: 1,
    far: 160,
  });
  this.sun.shadow.normalBias = 0.045;
  this.sun.shadow.bias = -0.00012;
  this.sun.shadow.radius = 2.45;
  this.scene.add(this.sun, this.sun.target);
  this.torchLights = Array.from({ length: 4 }, () => {
    const l = new THREE.PointLight("#ffc071", 0, 14, 1.65);
    this.scene.add(l);
    return l;
  });
}

export const nightLight = { value: 0 };

// Shared by the sky dome and the distant faces of the voxel atlas.
export const skyColors = {
  waterSun: { value: 1 },
  top: { value: new THREE.Color("#70cffe") },
  bottom: { value: new THREE.Color("#e7efd1") },
};
