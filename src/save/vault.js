import { validateSave } from "./storage.js";
import { SAVE_VERSION } from "./migrations.js";
import { checksum } from "./sum.js";
const prefix = "__sfvault|",
  week = 7 * 86400000;
export const when = (t) =>
  new Date(t).toLocaleString("zh-CN", { hour12: false });
function entry(save, reason, image) {
  const s = structuredClone(save);
  validateSave(structuredClone(s));
  return { s, reason, image, at: Date.now(), sum: checksum(s) };
}
function read(e, id) {
  if (!e || e.s.id !== id || e.sum !== checksum(e.s))
    throw Error("这份备份不完整");
  return validateSave(structuredClone(e.s));
}
export class Vault {
  constructor(store) {
    this.store = store;
    this.records = new Map();
    this.last = new Map();
    this.nextFrame = 0;
  }
  capture(renderer, now) {
    if (now < this.nextFrame) return;
    this.nextFrame = now + 5000;
    const c = document.createElement("canvas");
    c.width = 192;
    c.height = 120;
    c.getContext("2d").drawImage(renderer.domElement, 0, 0, 192, 120);
    this.image = c.toDataURL("image/webp", 0.65);
  }
  get(id) {
    return this.records.get(id) || { id: prefix + id, history: [] };
  }
  async commit(id, value) {
    const key = prefix + id,
      st = this.store;
    if (st.db)
      await st.transaction("readwrite", (s) =>
        value ? s.put(value) : s.delete(key),
      );
    else if (st.backend === "localStorage")
      value
        ? localStorage.setItem(key, JSON.stringify(value))
        : localStorage.removeItem(key);
    else throw Error("请先导出世界，本机无法保存");
    if (value) this.records.set(id, value);
    else this.records.delete(id);
  }
  async open() {
    const st = this.store;
    const take = (r) => {
      if (r?.id?.startsWith(prefix) && Array.isArray(r.history))
        this.records.set(r.id.slice(prefix.length), r);
    };
    if (st.db) {
      const records = await st.transaction("readonly", (s, done) => {
        const req = s.getAll(IDBKeyRange.bound(prefix, prefix + "\uffff"));
        req.onsuccess = () => done(req.result);
      });
      records.forEach(take);
    } else if (st.backend === "localStorage")
      for (const k of Object.keys(localStorage))
        if (k.startsWith(prefix))
          try {
            take(JSON.parse(localStorage[k]));
          } catch {}
    for (const [id, r] of this.records)
      if (r.trash) await this.clear(id, Date.now() - r.trash.at >= week);
  }
  async backup(s, reason, image = this.image) {
    const r = this.get(s.id);
    if (r.trash) throw Error("这个世界已在回收站");
    const item = entry(s, reason, image);
    await this.commit(s.id, {
      ...r,
      history: [item, ...r.history].slice(0, 10),
    });
    if (reason === "定时" || !this.last.has(s.id))
      this.last.set(s.id, Date.now());
  }
  async saved(s, reason) {
    if (!reason && Date.now() - (this.last.get(s.id) || 0) < 600000) return;
    await this.backup(s, reason || "定时");
  }
  async clear(id, permanent) {
    await this.store.remove(id);
    try {
      localStorage.removeItem("sunnyfield-recovery:" + id);
    } catch {}
    if (permanent) await this.commit(id, null);
  }
  async trash(s) {
    const r = this.get(s.id);
    await this.commit(s.id, {
      ...r,
      trash: entry(s, "删除", r.history[0]?.image),
    });
    await this.clear(s.id, false);
  }
  async replace(s) {
    const st = this.store,
      id = s.id;
    const bad = st.damaged.get(id);
    st.damaged.delete(id);
    try {
      if (!(await st.put(s))) throw Error("请检查存储空间");
    } catch (e) {
      if (bad) st.damaged.set(id, bad);
      throw e;
    }
    try {
      localStorage.removeItem("sunnyfield-recovery:" + id);
    } catch {}
  }
  async restore(id) {
    const { trash, ...r } = this.get(id);
    const s = read(trash, id);
    s.updated = Date.now();
    await this.replace(s);
    await this.commit(id, r);
    return s;
  }
  async rewind(current, e) {
    const s = read(e, current.id);
    await this.backup(current, "回档前", this.get(s.id).history[0]?.image);
    s.updated = Date.now();
    await this.replace(s);
    return s;
  }
  async repair(id, raw, recovery) {
    if (raw.version > SAVE_VERSION) return;
    const all = this.get(id).history.slice();
    if (!all.length) return;
    if (recovery) all.push(entry(recovery, "上次退出"));
    all.sort((a, b) => (b?.s?.updated || 0) - (a?.s?.updated || 0));
    for (const e of all) {
      let s;
      try {
        s = read(e, id);
      } catch {
        continue;
      }
      try {
        await this.replace(s);
      } catch {
        return;
      }
      return s;
    }
  }
}
