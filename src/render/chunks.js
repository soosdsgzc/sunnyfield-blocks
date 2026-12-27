import { SightWindow } from "./sight-window.js";
import { veneer } from "./village-finish.js";
import { prepareFacing, filterFacing } from "./facing.js";
import { cuts, sharedCover } from "../world/visibility.js";
import { AdventureVisuals } from "./adventure-visuals.js";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { raycast } from "../game/physics.js";
import { makeAvatar } from "./avatar.js";
import { OUTFITS, SKIN_TONES, normalizeAppearance } from "../game/tasks.js";
import { cameraPose } from "./camera-rig.js";
import { BLOCKS, ITEMS, PALETTE, hash, EYE, boxes } from "../data/index.js";
import { makeAtlas, atlasMaterial, patchAtlas, iconFactory } from "./atlas.js";

export const chunksMethods = {
  selectLayers() {
    const { x, y, z } = this.camera.position,
      cx = Math.floor(x / 16),
      cz = Math.floor(z / 16);
    let mask = 0;
    for (let i = 0; i < cuts.length; i++) if (y > cuts[i] + 1) mask |= 1 << i;
    const y0 = Math.floor(y / 8) * 8;
    const sunX = Math.sign(this.sun.position.x - this.sun.target.position.x);
    const window = (this.sight ??= new SightWindow());
    window.follow(this.camera);
    const token =
      window.epoch + "/" + sunX + "/" + cx + "," + cz + "," + mask + "," + y0;
    if (this.coverToken === token) return;
    this.coverToken = token;
    for (const c of this.meshes.values()) {
      const bits = c.cover
        ? sharedCover(this.meshes, cx, cz, c.cx, c.cz, mask)
        : 0;
      const i = bits ? 31 - Math.clz32(bits & -bits) : -1;
      for (const m of c.meshes) {
        const g = m.geometry;
        const count = i < 0 ? g.index.count : m.userData.ends[i];
        if (m.userData.source)
          filterFacing(
            m,
            count,
            Math.sign(cx - c.cx),
            Math.sign(cz - c.cz),
            y0,
            sunX,
            window,
            m.userData.bounds[i + 1],
          );
        else g.setDrawRange(0, count);
        m.visible = !!count;
        g.boundingSphere = m.userData.bounds[i + 1];
      }
    }
  },
  removeChunk(k) {
    this.coverToken = null;
    this.edits?.remove(k);
    const old = this.meshes.get(k);
    if (old) {
      for (const m of old.meshes) {
        this.scene.remove(m);
        m.geometry.dispose();
      }
      this.stats.unitFaces -= old.stats.unitFaces;
      this.stats.quads -= old.stats.quads;
      this.meshes.delete(k);
    }
  },
  chunk(k, result) {
    this.removeChunk(k);
    veneer(this, result, k);
    const meshes = [];
    for (let i = 0; i < 3; i++) {
      const a = result.layers[i];
      if (!a.idx.length) continue;
      const g = new THREE.BufferGeometry();
      for (const [name, array, size] of [
        ["position", a.p, 3],
        ["normal", a.n, 3],
        ["uv", a.uv, 2],
        ["color", a.c, 3],
        ["tile", a.tile, 1],
        ["hydro", a.hydro, 2],
      ])
        g.setAttribute(name, new THREE.BufferAttribute(array, size));
      g.setIndex(new THREE.BufferAttribute(a.idx, 1));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, this.materials[i]);
      m.userData.ends = result.ranges?.[i] || [];
      const bounds = (m.userData.bounds = [g.boundingSphere]);
      if (result.cover) {
        const box = new THREE.Box3(),
          v = new THREE.Vector3();
        let j = 0;
        for (const limit of m.userData.ends) {
          for (; j < limit; j++)
            box.expandByPoint(
              v.fromBufferAttribute(g.attributes.position, g.index.array[j]),
            );
          bounds.push(box.getBoundingSphere(new THREE.Sphere()));
        }
      }
      if (i === 0 && result.ranges) prepareFacing(m);
      m.castShadow = i === 0;
      m.receiveShadow = i === 0;
      m.customDepthMaterial = this.depth;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      this.scene.add(m);
      meshes.push(m);
    }
    const [cx, cz] = k.split(",").map(Number);
    this.meshes.set(k, {
      meshes,
      stats: result.stats,
      cover: result.cover || 0,
      cx,
      cz,
      x: cx * 16 + 8,
      z: cz * 16 + 8,
    });
    this.stats.unitFaces += result.stats.unitFaces;
    this.stats.quads += result.stats.quads;
  },
};
