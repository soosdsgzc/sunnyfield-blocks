import { checksum } from "./sum.js";
import { changedChunks, splitEdits } from "./chunks.js";
const CHUNK_ROW = "sunnyfield-chunk-v1";
const rowId = (world, key) => `__sfchunk|${world}|${key}`;

/** World headers and individual modified chunks share one atomic IDB transaction.
 * Keeping the existing object-store schema avoids blocking already-open legacy tabs. */
export class SaveStore {
  constructor() {
    this.db = null;
    this.backend = "memory";
    this.memory = new Map();
    this.damaged = new Map();
    this.signatures = new Map();
    this.lastError = "";
    this.lastWrite = { chunksWritten: 0 };
  }
  async init() {
    try {
      this.db = await new Promise((resolve, reject) => {
        const request = indexedDB.open("sunnyfield-worlds", 1),
          timeout = setTimeout(() => reject(Error("存储连接超时")), 4000);
        request.onupgradeneeded = () =>
          request.result.createObjectStore("worlds", { keyPath: "id" });
        request.onsuccess = () => {
          clearTimeout(timeout);
          resolve(request.result);
        };
        request.onerror = () => {
          clearTimeout(timeout);
          reject(request.error);
        };
      });
      this.backend = "indexedDB";
      await this.put({ id: "__probe", updated: 0, edits: [] });
      await this.remove("__probe");
    } catch (error) {
      this.db = null;
      try {
        localStorage.setItem("sunnyfield-probe", "1");
        localStorage.removeItem("sunnyfield-probe");
        this.backend = "localStorage";
      } catch {
        this.backend = "memory";
        this.lastError = "浏览器未允许本地保存，请使用导出世界备份。";
      }
    }
    return this;
  }
  transaction(mode, work) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction("worlds", mode),
        store = tx.objectStore("worlds");
      let result;
      try {
        work(store, (value) => (result = value));
      } catch (e) {
        tx.abort();
        reject(e);
        return;
      }
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error || Error("保存失败"));
      tx.onabort = () => reject(tx.error || Error("保存中断"));
    });
  }
  remember(save) {
    this.signatures.set(
      save.id,
      new Map(
        [...splitEdits(save.edits)].map(([k, v]) => [k, JSON.stringify(v)]),
      ),
    );
    return save;
  }
  async all() {
    this.damaged = new Map();
    this.signatures.clear();
    const worlds = [];
    // A bad header or a single unreadable chunk must not stop other worlds
    // or prevent startup from reaching the emergency snapshots.
    const read = (meta, getChunk) => {
      if (!meta || typeof meta.id !== "string" || meta.id === "__probe") return;
      try {
        if (!meta.chunked) {
          worlds.push(meta);
          return;
        }
        const { chunked, chunkKeys, chunkRefs, integrity, ...header } = meta;
        if (
          integrity &&
          checksum([header, chunkKeys, integrity.groups]) !== integrity.head
        )
          throw Error("世界信息不完整");
        if (!Array.isArray(chunkKeys)) throw Error("缺少区块清单");
        const edits = [],
          missing = [];
        for (const key of new Set(chunkKeys)) {
          try {
            const values = getChunk(key);
            if (integrity && checksum(values) !== integrity.groups[key])
              throw Error("区块校验失败");
            const group = Array.isArray(values) && splitEdits(values);
            if (!group || group.size !== 1 || !group.has(key))
              throw Error("区块不匹配");
            for (const edit of values) edits.push(edit);
          } catch {
            missing.push(key);
          }
        }
        const save = { ...header, edits };
        if (missing.length) {
          this.damaged.set(meta.id, { save, missing });
          return;
        }
        worlds.push(this.remember(save));
      } catch {
        this.damaged.set(meta.id, { save: meta, missing: null });
      }
    };
    if (this.db) {
      const rows = await this.transaction("readonly", (store, done) => {
        const r = store.getAll();
        r.onsuccess = () => done(r.result);
      });
      const byId = new Map(rows.map((r) => [r.id, r]));
      for (const meta of rows) {
        if (
          String(meta.id).startsWith("__sfvault|") ||
          meta.kind === CHUNK_ROW ||
          String(meta.id).startsWith("__sfchunk|")
        )
          continue;
        read(meta, (key) => {
          const row = byId.get(rowId(meta.id, key));
          if (
            row?.kind !== CHUNK_ROW ||
            row.worldId !== meta.id ||
            row.chunk !== key
          )
            return null;
          return row.edits;
        });
      }
    } else if (this.backend === "localStorage") {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key?.startsWith("sunnyfield-save:")) continue;
        const id = key.slice("sunnyfield-save:".length);
        try {
          const meta = JSON.parse(localStorage.getItem(key));
          if (meta.id !== id) throw Error("存档标记不匹配");
          read(meta, (k) =>
            JSON.parse(
              localStorage.getItem("sunnyfield-chunk:" + meta.chunkRefs[k]),
            ),
          );
        } catch {
          this.damaged.set(id, { save: { id }, missing: null });
        }
      }
    } else worlds.push(...this.memory.values());
    return worlds.sort((a, b) => b.updated - a.updated);
  }
  async put(save) {
    if (this.damaged.has(save.id)) throw Error("请使用存档副本。");
    const delta = changedChunks(save.edits, this.signatures.get(save.id));
    const { edits, ...header } = save,
      meta = { ...header, chunked: true, chunkKeys: [...delta.groups.keys()] };
    const groups = Object.fromEntries(
      [...delta.groups].map(([k, v]) => [k, checksum(v)]),
    );
    meta.integrity = {
      groups,
      head: checksum([header, meta.chunkKeys, groups]),
    };
    if (this.db) {
      await this.transaction("readwrite", (store) => {
        // The in-memory signature can outlive a record removed by a second tab.
        const write = (c) =>
          store.put({
            id: rowId(save.id, c.key),
            kind: CHUNK_ROW,
            worldId: save.id,
            chunk: c.key,
            edits: c.values,
          });
        const dirty = new Set(delta.changes.map((c) => c.key));
        for (const c of delta.changes) write(c);
        for (const [key, values] of delta.groups) {
          if (dirty.has(key)) continue;
          const check = store.getKey(rowId(save.id, key));
          check.onsuccess = () => {
            if (check.result === undefined) {
              write({ key, values });
              delta.changes.push({
                key,
                values,
                json: delta.signatures.get(key),
              });
            }
          };
        }
        for (const key of delta.removed) store.delete(rowId(save.id, key));
        store.put(meta);
      });
    } else if (this.backend === "localStorage") {
      const old = (() => {
          try {
            return (
              JSON.parse(
                localStorage.getItem("sunnyfield-save:" + save.id) || "{}",
              ) || {}
            );
          } catch {
            return {};
          }
        })(),
        refs = { ...(old.chunkRefs || {}) },
        created = [];
      for (const [key, values] of delta.groups) {
        if (
          this.signatures.get(save.id)?.get(key) ===
            delta.signatures.get(key) &&
          (!refs[key] ||
            localStorage.getItem("sunnyfield-chunk:" + refs[key]) === null)
        )
          delta.changes.push({ key, values, json: delta.signatures.get(key) });
      }
      // Immutable chunk versions are written first; one metadata replacement commits the save.
      try {
        for (const [i, c] of delta.changes.entries()) {
          const ref = `${save.id}|${c.key}|${crypto.randomUUID()}|${i}`;
          localStorage.setItem("sunnyfield-chunk:" + ref, c.json);
          created.push(ref);
          refs[c.key] = ref;
        }
        for (const key of delta.removed) delete refs[key];
        localStorage.setItem(
          "sunnyfield-save:" + save.id,
          JSON.stringify({ ...meta, chunkRefs: refs }),
        );
      } catch (e) {
        for (const ref of created)
          localStorage.removeItem("sunnyfield-chunk:" + ref);
        throw e;
      }
      for (const [k, ref] of Object.entries(old.chunkRefs || {}))
        if (refs[k] !== ref) localStorage.removeItem("sunnyfield-chunk:" + ref);
    } else this.memory.set(save.id, structuredClone(save));
    this.signatures.set(save.id, delta.signatures);
    this.lastWrite = {
      worldId: save.id,
      chunksWritten: delta.changes.length,
      chunksRemoved: delta.removed.length,
      modifiedChunks: delta.groups.size,
      chunkBytes: delta.changes.reduce((n, c) => n + c.json.length, 0),
      backend: this.backend,
    };
    return this.backend !== "memory";
  }
  async remove(id) {
    if (this.db)
      await this.transaction("readwrite", (store) => {
        store.delete(id);
        const r = store.openCursor();
        r.onsuccess = () => {
          const cursor = r.result;
          if (!cursor) return;
          if (cursor.value.kind === CHUNK_ROW && cursor.value.worldId === id)
            cursor.delete();
          cursor.continue();
        };
      });
    else if (this.backend === "localStorage") {
      const old = JSON.parse(
        localStorage.getItem("sunnyfield-save:" + id) || "{}",
      );
      localStorage.removeItem("sunnyfield-save:" + id);
      for (const ref of Object.values(old.chunkRefs || {}))
        localStorage.removeItem("sunnyfield-chunk:" + ref);
    } else this.memory.delete(id);
    this.signatures.delete(id);
  }
}
