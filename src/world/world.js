import { nearIsle, localArea } from "./isles.js";
import { strata, band } from "./caverns.js";
import { describeRegion } from "./regions.js";
import { baseColumn, BIOMES } from "./biomes.js";
import { pindex } from "./terrain.js";
import { affectedChunks } from "./editing.js";
import { CHUNK, HEIGHT, BLOCKS, bid } from "../data/index.js";
const keyFor = (x, z) => `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;
export class World {
  constructor(onChunk, onRemove, onError) {
    this.onChunk = onChunk;
    this.onRemove = onRemove;
    this.onError = onError;
    this.chunks = new Map();
    this.edits = new Map();
    this.byChunk = new Map();
    this.queue = new Set();
    this.epoch = 0;
    this.seed = 42;
    this.radius = 3;
    this.workers = [];
    this.jobTimes = [];
    this.changed = 0;
    this.metrics = { generated: 0, remeshed: 0, invalidated: 0 };
    const url = URL.createObjectURL(
      new Blob([__WORKER_SOURCE__], { type: "text/javascript" }),
    );
    for (
      let i = 0;
      i < Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 1));
      i++
    ) {
      const worker = new Worker(url),
        slot = { worker, busy: false };
      worker.onmessage = (e) => this.receive(slot, e.data);
      worker.onerror = (e) => {
        slot.busy = false;
        this.onError(e.message || "区块生成遇到问题");
      };
      this.workers.push(slot);
    }
    URL.revokeObjectURL(url);
  }
  reset(seed, edits = [], mapType = "classic", generationVersion = 1) {
    this.generationVersion = generationVersion;
    this.features = new Map();
    this.sites = null;
    this.generatedEntities = new Map();
    this.mapType = mapType;
    this.epoch++;
    this.seed = seed;
    for (const k of this.chunks.keys()) this.onRemove(k);
    this.chunks.clear();
    this.queue.clear();
    this.edits.clear();
    this.byChunk.clear();
    for (const e of edits) this.record(...e);
    this.changed = 0;
  }
  record(x, y, z, c) {
    const k = `${x},${y},${z}`,
      ck = keyFor(x, z);
    this.edits.set(k, [x, y, z, c]);
    if (!this.byChunk.has(ck)) this.byChunk.set(ck, new Map());
    this.byChunk.get(ck).set(k, [x, y, z, c]);
  }
  get(x, y, z) {
    if (y < 0) return 8;
    if (y >= HEIGHT) return 0;
    const c = this.chunks.get(keyFor(x, z));
    if (!c?.data) return 8;
    const lx = ((x % CHUNK) + CHUNK) % CHUNK,
      lz = ((z % CHUNK) + CHUNK) % CHUNK;
    return c.data[(y * CHUNK + lz) * CHUNK + lx];
  }
  loaded(x, z) {
    return !!this.chunks.get(keyFor(x, z))?.data;
  }
  set(x, y, z, code) {
    if (
      ![x, y, z, code].every(Number.isInteger) ||
      y <= 0 ||
      y >= HEIGHT ||
      !this.loaded(x, z) ||
      (!BLOCKS[bid(code)] && code !== 0)
    )
      return false;
    if (this.get(x, y, z) === code) return false;
    const c = this.chunks.get(keyFor(x, z)),
      lx = ((x % CHUNK) + CHUNK) % CHUNK,
      lz = ((z % CHUNK) + CHUNK) % CHUNK;
    c.data[(y * CHUNK + lz) * CHUNK + lx] = code;
    this.record(x, y, z, code);
    this.changed++;
    for (const k of affectedChunks(x, z)) {
      const r = this.chunks.get(k);
      if (!r) continue;
      if (!r.padded) {
        // Queued terrain will pick up the new edit from byChunk. An already
        // dispatched neighbor needs just the changed border cells on arrival.
        if (r.inflight) {
          r.pendingHalo ??= new Map();
          const offset = pindex(x - r.cx * CHUNK + 1, y, z - r.cz * CHUNK + 1);
          r.pendingHalo.set(offset, [x, y, z, code]);
        }
        continue;
      }
      r.rev++;
      r.dirtyAt = performance.now();
      this.metrics.invalidated++;
      this.queue.add(k);
      r.padded[pindex(x - r.cx * CHUNK + 1, y, z - r.cz * CHUNK + 1)] = code;
      this.onEdit?.(k, r, x, y, z);
    }
    return true;
  }
  stream(x, z, radius = this.radius) {
    this.radius = radius;
    this.center = [Math.floor(x / CHUNK), Math.floor(z / CHUNK)];
    const [cx, cz] = this.center;
    for (let dz = -radius; dz <= radius; dz++)
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dz * dz > (radius + 0.55) ** 2) continue;
        const k = `${cx + dx},${cz + dz}`;
        const c = this.chunks.get(k),
          d2 = dx * dx + dz * dz;
        const distant = d2 > (c?.distant ? 9 : 16);
        if (c && c.distant !== distant) {
          c.distant = distant;
          if (c.padded) {
            c.rev++;
            c.dirtyAt = -Infinity;
            this.queue.add(k);
          } else if (c.inflight) c.recheckLOD = true;
        }
        if (!c) {
          this.chunks.set(k, {
            distant,
            cx: cx + dx,
            cz: cz + dz,
            rev: 0,
            data: null,
            dirtyAt: 0,
          });
          this.queue.add(k);
        }
      }
    for (const [k, c] of this.chunks)
      if (
        Math.abs(c.cx - cx) > radius + 1 ||
        Math.abs(c.cz - cz) > radius + 1
      ) {
        this.chunks.delete(k);
        this.queue.delete(k);
        this.onRemove(k);
      }
    this.pump();
  }
  ready(x, z) {
    const cx = Math.floor(x / CHUNK),
      cz = Math.floor(z / CHUNK);
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++)
        if (!this.chunks.get(`${cx + dx},${cz + dz}`)?.data) return false;
    return true;
  }
  pump() {
    for (const slot of this.workers) {
      if (slot.busy) continue;
      if (!this.queue.size) break;
      const [x, z] = this.center || [0, 0],
        now = performance.now();
      let k = null,
        best = Infinity;
      // Linear selection prioritises local edits over any distant terrain.
      for (const key of this.queue) {
        const c = this.chunks.get(key);
        if (!c || c.inflight || (c.data && now - c.dirtyAt <= 12)) continue;
        const score = (c.data ? 0 : 100000) + (c.cx - x) ** 2 + (c.cz - z) ** 2;
        if (score < best) {
          k = key;
          best = score;
        }
      }
      if (!k) continue;
      this.queue.delete(k);
      const c = this.chunks.get(k);
      slot.target = c;
      if (c.padded) {
        slot.busy = true;
        c.inflight = true;
        this.metrics.remeshed++;
        const padded = c.padded.slice();
        slot.worker.postMessage(
          {
            kind: "remesh",
            generationVersion: this.generationVersion,
            distant: c.distant,
            key: k,
            cx: c.cx,
            cz: c.cz,
            padded,
            tints: c.tints,
            rev: c.rev,
            epoch: this.epoch,
          },
          [padded.buffer],
        );
        continue;
      }
      this.metrics.generated++;
      const edits = [];
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++)
          for (const e of this.byChunk
            .get(`${c.cx + dx},${c.cz + dz}`)
            ?.values() || [])
            if (
              e[0] >= c.cx * 16 - 1 &&
              e[0] <= c.cx * 16 + 16 &&
              e[2] >= c.cz * 16 - 1 &&
              e[2] <= c.cz * 16 + 16
            )
              edits.push(e);
      slot.busy = true;
      c.inflight = true;
      slot.worker.postMessage({
        key: k,
        cx: c.cx,
        cz: c.cz,
        seed: this.seed,
        mapType: this.mapType,
        generationVersion: this.generationVersion,
        distant: c.distant,
        needSites: this.generationVersion >= 4 && !this.sites,
        edits,
        rev: c.rev,
        epoch: this.epoch,
      });
    }
  }
  receive(slot, msg) {
    slot.busy = false;
    const target = slot.target;
    slot.target = null;
    if (
      msg.epoch !== this.epoch ||
      (target && this.chunks.get(msg.key) !== target)
    ) {
      this.pump();
      return;
    }
    const c = this.chunks.get(msg.key);
    if (c) c.inflight = false;
    if (msg.error) {
      this.onError(msg.error);
      return;
    }
    if (c && c.rev === msg.rev) {
      if (msg.sites) this.sites = msg.sites;
      if (msg.data) c.data = msg.data;
      if (msg.padded) c.padded = msg.padded;
      if (msg.tints) c.tints = msg.tints;
      if (msg.features)
        for (const f of msg.features) this.features.set(f.id, f);
      if (msg.entities)
        for (const [k, e] of Object.entries(msg.entities))
          this.generatedEntities.set(k, e);
      c.lights = msg.lights || [];
      this.onChunk(msg.key, msg);
      if (c.recheckLOD) {
        c.recheckLOD = false;
        c.rev++;
        c.dirtyAt = -Infinity;
        this.queue.add(msg.key);
      }
      if (c.pendingHalo && c.padded) {
        for (const [offset, [x, y, z, code]] of c.pendingHalo) {
          c.padded[offset] = code;
          this.onEdit?.(msg.key, c, x, y, z);
        }
        c.pendingHalo = null;
        c.rev++;
        this.metrics.invalidated++;
        c.dirtyAt = -Infinity;
        this.queue.add(msg.key);
      }
      this.jobTimes.push(msg.ms);
      if (this.jobTimes.length > 100) this.jobTimes.shift();
    } else if (c) this.queue.add(msg.key);
    this.pump();
  }
  describe(x, y, z) {
    if (this.generationVersion >= 3) {
      const area = describeRegion(x, y, z, this.seed, this.mapType);
      if (this.generationVersion >= 5) {
        const s = nearIsle(x, z);
        if (s && y >= 56) return localArea(s, x, y, z, area, this.seed);
      }
      for (const site of this.sites || []) {
        if (site.index >= 4) continue;
        const r = Math.max(
          Math.abs(Math.floor(x) - site.x),
          Math.abs(Math.floor(z) - site.z),
        );
        if (r <= 12) {
          area.height = site.y;
          area.depth = Math.max(0, Math.floor(site.y + 1 - y + 0.05));
        }
      }
      if (area.depth >= 5) {
        const layer = band(area.depth);
        return { ...area, id: "cave", layer, ...strata[layer] };
      }
      return area;
    }
    if (this.generationVersion !== 2) return { ...BIOMES.meadow, height: 21 };
    const c = baseColumn(x, z, this.seed, this.mapType);
    return { ...BIOMES[y < c.height - 5 ? "cave" : c.biome], height: c.height };
  }
  top(x, z, ceiling = HEIGHT - 1) {
    if (!this.loaded(x, z)) return this.generationVersion >= 3 ? 75 : 21;
    for (let y = Math.min(HEIGHT - 1, Math.floor(ceiling)); y >= 0; y--) {
      const b = BLOCKS[bid(this.get(x, y, z))];
      if (
        b?.solid &&
        !b.cutout &&
        b.shape !== "door" &&
        bid(this.get(x, y, z)) !== 34
      )
        return y + 1;
    }
    return 21;
  }
}
