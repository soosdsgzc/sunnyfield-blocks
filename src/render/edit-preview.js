import { veneer } from "./village-finish.js";
import * as THREE from "three";
import { CHUNK, HEIGHT } from "../data/constants.js";
import { meshChunk } from "../world/mesher.js";
import { patchAtlas } from "./materials.js";
import { editMask, EDIT_MASK_LIMIT } from "./edit-mask.js";

/** Only the 3×3×3 neighborhood is rebuilt on the main thread. Full greedy meshes stay in Workers. */
export class EditPreview {
  constructor(visuals) {
    this.visuals = visuals;
    this.entries = new Map();
    this.timings = [];
    this.materials = visuals.materials.map((m, i) =>
      patchAtlas(m.clone(), i === 1, false),
    );
    this.depth = patchAtlas(visuals.depth.clone(), false, false);
  }
  syncMask() {
    editMask.count.value = this.entries.size;
    let i = 0;
    for (const e of this.entries.values()) {
      editMask.mins.value[i].set(
        e.bounds[0] + e.cx * CHUNK,
        e.bounds[1],
        e.bounds[2] + e.cz * CHUNK,
      );
      editMask.maxs.value[i].set(
        e.bounds[3] + e.cx * CHUNK,
        e.bounds[4],
        e.bounds[5] + e.cz * CHUNK,
      );
      i++;
    }
  }
  remove(key) {
    const entry = this.entries.get(key);
    if (!entry) return;
    for (const m of entry.meshes) {
      this.visuals.scene.remove(m);
      m.geometry.dispose();
    }
    this.entries.delete(key);
    this.syncMask();
  }
  update(key, chunk, x, y, z) {
    const start = performance.now(),
      lx = x - chunk.cx * CHUNK,
      lz = z - chunk.cz * CHUNK;
    const bounds = [
      Math.max(0, lx - 1),
      Math.max(0, y - 1),
      Math.max(0, lz - 1),
      Math.min(CHUNK, lx + 2),
      Math.min(HEIGHT, y + 2),
      Math.min(CHUNK, lz + 2),
    ];
    const prior = this.entries.get(key);
    if (prior)
      for (let i = 0; i < 3; i++) {
        bounds[i] = Math.min(bounds[i], prior.bounds[i]);
        bounds[i + 3] = Math.max(bounds[i + 3], prior.bounds[i + 3]);
      }
    // Very large programmatic batches fall back to an immediate complete mesh, without losing edits.
    if (!prior && this.entries.size === EDIT_MASK_LIMIT) {
      this.visuals.chunk(
        key,
        meshChunk(chunk.padded, chunk.cx, chunk.cz, undefined, chunk.tints),
      );
      return;
    }
    this.remove(key);
    const result = meshChunk(
        chunk.padded,
        chunk.cx,
        chunk.cz,
        bounds,
        chunk.tints,
      ),
      meshes = [];
    veneer(this.visuals, result, key);
    for (let layer = 0; layer < 3; layer++) {
      const a = result.layers[layer];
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
      const m = new THREE.Mesh(g, this.materials[layer]);
      m.castShadow = layer === 0;
      m.receiveShadow = layer === 0;
      m.customDepthMaterial = this.depth;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      this.visuals.scene.add(m);
      meshes.push(m);
    }
    this.entries.set(key, {
      bounds,
      cx: chunk.cx,
      cz: chunk.cz,
      meshes,
      rev: chunk.rev,
    });
    this.syncMask();
    this.visuals.editShadow = true;
    this.timings.push(performance.now() - start);
    if (this.timings.length > 200) this.timings.shift();
  }
}
