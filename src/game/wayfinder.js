import * as T from "three";
import { destination } from "./atlas.js";
import { markers } from "./challenges.js";
import { BLOCKS } from "../data/index.js";
const dist = (a, b) =>
  Math.hypot(a.x - b.x, a.z - b.z, a.y == null || b.y == null ? 0 : a.y - b.y);
const point = (p) => ({
  x: Math.floor(p.x),
  z: Math.floor(p.z),
  y: Math.round(p.y),
});
function record(a, p, type, id, name) {
  if (!a.sites.some((q) => q.id === id) && a.sites.length < 1024)
    a.sites.unshift({ ...point(p), id, type, name });
}
export class Wayfinder {
  constructor(scene) {
    this.job = 0;
    this.solid = Array.from({ length: 256 }, (_, i) => +!!BLOCKS[i]?.solid);
    this.mesh = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        color: 0xfff595,
        transparent: true,
        toneMapped: false,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      480,
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.label = document.getElementById("wayfinder");
  }
  clear() {
    this.job++;
    this.worker?.terminate();
    this.worker = null;
    this.cache = new Map();
    this.mesh.visible = false;
    this.path = [];
    this.next = 0;
    this.pending = false;
  }
  reset(g) {
    this.clear();
    this.g = g;
    this.before = [];
    this.back = false;
    this.warn = 0;
    this.since = null;
    this.lastRoute = 0;
    this.label.hidden = true;
    this.under = false;
    this.sample = 0;
  }
  home() {
    const g = this.g;
    g.atlas.goal = "home";
    g.town.pin = false;
    this.back = false;
    this.clear();
    g.tell("跟着小脚印回家");
    g.emit("checkpoint");
  }
  returnTrip() {
    const a = this.g.atlas;
    if (!a.crumbs?.length) return;
    this.back = true;
    a.goal = null;
    this.clear();
    this.g.tell("沿着金色脚印回洞口");
  }
  track(now) {
    const g = this.g,
      p = g.player.p,
      a = g.atlas,
      b = g.biome;
    if (!b) return;
    const under = b.id === "cave";
    if (b.name)
      record(a, p, "region", "region-" + b.id + "-" + (b.layer || 0), b.name);
    for (const q of markers(g))
      if (q.type === "stele" && dist(p, q) < 18)
        record(a, q, "stele", "stele-" + q.i, q.name);
    if (!under) {
      if (this.under) {
        this.back = false;
        a.crumbs = [];
        this.clear();
      }
      this.since = null;
      if (!this.before.length || dist(this.before.at(-1), p) > 0.95)
        this.before.push({ ...p });
      this.before = this.before.slice(-8);
    } else {
      this.since ??= now;
      if (!this.under && !a.crumbs?.length) {
        const end = this.before.at(-1);
        a.crumbs = end && dist(p, end) < 8 ? this.before.slice() : [{ ...p }];
        const q = a.crumbs[0];
        record(
          a,
          q,
          "cave",
          "cave-" + Math.round(q.x / 10) + "," + Math.round(q.z / 10),
          "洞穴入口",
        );
      }
      const c = a.crumbs;
      if (this.back) {
        for (let i = Math.max(0, c.length - 10); i < c.length; i++)
          if (dist(c[i], p) < 1.2) {
            c.splice(Math.max(1, i));
            break;
          }
        if (c.length === 1 && dist(p, c[0]) < 1.5) {
          this.back = false;
          g.tell("到洞口啦！");
        }
      } else if (!c.length || dist(p, c.at(-1)) > 0.92) {
        c.push({ ...p });
        if (c.length > 4096) c.splice(1, 1);
      }
    }
    this.under = under;
    if (
      now > this.warn &&
      (dist(g.home, p) > 350 || (under && now - this.since > 240000)) &&
      !this.back &&
      a.goal !== "home"
    ) {
      g.tell("伙伴说：我们要不要回家？");
      this.warn = now + 240000;
    }
  }
  search(now, target) {
    const g = this.g,
      w = g.world,
      p = point(g.player.p);
    if (this.pending || now < this.next) return;
    this.next = now + 650;
    const key = [
      p.x,
      p.y,
      p.z,
      w.changed,
      w.chunks.size,
      target.y,
      g.atlas.goal,
      target.x,
      target.z,
    ].join(":");
    if (!this.worker) {
      const url = URL.createObjectURL(
        new Blob([__PATH__], { type: "text/javascript" }),
      );
      this.worker = new Worker(url);
      URL.revokeObjectURL(url);
      this.worker.onmessage = ({ data }) => {
        if (data.job !== this.job) return;
        this.pending = false;
        this.path = data.path;
        if (data.blocked && performance.now() > (this.retry || 0)) {
          g.tell("这里走不过去，试试挖一条路");
          this.retry = performance.now() + 12000;
        }
      };
    }
    const keep = [],
      add = [];
    // Keep an extra ring on long trips. Only changed chunks cross the worker boundary.
    const radius = dist(p, target) > 25 ? 3 : 2;
    for (const [k, c] of w.chunks) {
      if (
        !c.data ||
        Math.abs(c.cx - Math.floor(p.x / 16)) > radius ||
        Math.abs(c.cz - Math.floor(p.z / 16)) > radius
      )
        continue;
      keep.push(k);
      const cached = this.cache.get(k);
      if (cached?.data !== c.data || cached?.rev !== c.rev) {
        this.cache.set(k, { data: c.data, rev: c.rev });
        add.push([k, c.data]);
      }
    }
    for (const k of this.cache.keys())
      if (!keep.includes(k)) this.cache.delete(k);
    const route = key + "|" + keep.join(";");
    if (!add.length && route === this.lastRoute) return;
    this.lastRoute = route;
    this.pending = true;
    this.worker.postMessage({
      job: ++this.job,
      start: [p.x, p.y, p.z],
      goal: target,
      keep,
      add,
      solid: this.solid,
    });
  }
  update(now, playing) {
    const g = this.g;
    if (!playing || !g) {
      this.mesh.visible = false;
      return;
    }
    const p = g.player.p,
      a = g.atlas;
    if (now >= this.sample) {
      this.track(now);
      this.sample = now + 135;
    }
    if (a.goal) this.back = false;
    if (this.lastGoal !== a.goal) {
      this.lastGoal = a.goal;
      this.clear();
    }
    const dest = destination(g),
      cr = a.crumbs || [],
      t = this.back ? cr[0] : dest || g.home;
    if (!t) return;
    const d = Math.round(dist(p, t));
    // Point along the actual trail at bends, not through the cave wall.
    const waypoint = this.back ? nextTurn(p, cr) : null;
    const aim = waypoint || t;
    const angle =
      g.player.yaw -
      Math.atan2(p.x - aim.x, p.z - aim.z) +
      (g.view === "front" ? Math.PI : 0);
    const text =
      (this.back ? "洞口" : dest && a.goal !== "home" ? dest.name : "家") +
      " · " +
      d +
      " 格";
    if (this.label.lastElementChild.textContent !== text)
      this.label.lastElementChild.textContent = text;
    this.label.firstElementChild.style.transform = "rotate(" + angle + "rad)";
    this.label.hidden = !!g.fight;
    if (dest && d >= 2) this.search(now, t);
    else if (this.worker) this.clear();
    const trail =
      this.back || (this.under && !dest) ? cr.slice(-100).reverse() : this.path;
    if (!trail.length) {
      this.mesh.visible = false;
      return;
    }
    const mesh = this.mesh,
      obj = new T.Object3D(),
      lit = !!dest || this.back;
    mesh.material.color.set(lit ? 0xffef84 : 0x8bffff);
    mesh.material.opacity = lit ? 0.91 : 0.45;
    let n = 0,
      last = p;
    for (const q of trail) {
      if (n >= 480) break;
      const dx = q.x - last.x,
        dz = q.z - last.z,
        len = Math.hypot(dx, dz);
      last = q;
      if (len < 0.1 || dist(q, p) > 30) continue;
      const angle = Math.atan2(dx, dz);
      for (const side of [-1, 1]) {
        obj.position.set(
          q.x + (side * (0.11 * dz + 0.18 * dx)) / len,
          q.y + 0.035,
          q.z + (side * (0.18 * dz - 0.11 * dx)) / len,
        );
        obj.rotation.set(-Math.PI / 2, angle, 0, "YXZ");
        obj.scale.set(0.125, 0.24, 1);
        obj.updateMatrix();
        mesh.setMatrixAt(n++, obj.matrix);
        obj.position.x += (0.175 * dx) / len;
        obj.position.z += (0.175 * dz) / len;
        obj.scale.set(0.133, 0.068, 1);
        obj.updateMatrix();
        mesh.setMatrixAt(n++, obj.matrix);
      }
    }
    mesh.visible = n > 0;
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  }
}

export function nextTurn(p, crumbs) {
  for (let i = crumbs.length - 1; i >= 0; i--) {
    const q = crumbs[i];
    if (Math.hypot(p.x - q.x, p.z - q.z) > 0.72) return q;
  }
  return crumbs[0];
}
