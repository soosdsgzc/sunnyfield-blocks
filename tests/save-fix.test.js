import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SaveStore } from "../src/save/store.js";
import { loadCatalog } from "../src/save/catalog.js";
const example = JSON.parse(
  readFileSync(
    new URL("fixtures/legacy/world-v3.json", import.meta.url),
    "utf8",
  ),
);
function storage(t) {
  const data = new Map(),
    old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      get length() {
        return data.size;
      },
      key: (i) => [...data.keys()][i],
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => data.set(k, v),
      removeItem: (k) => data.delete(k),
    },
  });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, "localStorage", old);
    else delete globalThis.localStorage;
  });
  const s = new SaveStore();
  s.backend = "localStorage";
  return { s, data };
}
const world = {
  ...example,
  id: "house",
  edits: [
    [-2, 77, 1, 11],
    [17, 77, 2, 12],
  ],
  updated: 400,
};
test("localStorage · skip malformed headers, isolate unreadable chunks, never rewrite damaged original", async (t) => {
  const { s, data } = storage(t);
  await s.put(world);
  await s.put({ ...world, id: "good" });
  const ref = JSON.parse(data.get("sunnyfield-save:house")).chunkRefs["1,0"];
  data.set("sunnyfield-chunk:" + ref, "invalid");
  data.set("sunnyfield-save:oops", "{");
  data.set("sunnyfield-recovery:oops", "null");
  const original = [...data],
    catalog = await loadCatalog(s);
  assert.deepEqual(
    catalog.worlds.map((w) => w.id),
    ["good"],
  );
  const copy = catalog.issues.find((i) => i.copy).copy;
  assert.deepEqual(copy.edits, world.edits.slice(0, 1));
  assert.notEqual(copy.id, world.id);
  await assert.rejects(s.put(world));
  assert.deepEqual([...data], original);
  await s.put(copy);
  assert.equal((await loadCatalog(s)).worlds.length, 2);
});
test("localStorage · check emergency identity and prefer a matching complete snapshot", async (t) => {
  const { s, data } = storage(t);
  await s.put(world);
  const ref = JSON.parse(data.get("sunnyfield-save:house")).chunkRefs["1,0"];
  data.delete("sunnyfield-chunk:" + ref);
  data.set(
    "sunnyfield-recovery:house",
    JSON.stringify({ ...world, seed: world.seed + 1 }),
  );
  assert.equal((await loadCatalog(s)).issues[0].copy.edits.length, 1);
  data.set("sunnyfield-recovery:house", JSON.stringify(world));
  assert.deepEqual((await loadCatalog(s)).issues[0].copy.edits, world.edits);
});
test("localStorage · unchanged edits rewrite a lost backing record from live memory", async (t) => {
  const { s, data } = storage(t);
  await s.put(world);
  const ref = JSON.parse(data.get("sunnyfield-save:house")).chunkRefs["1,0"];
  data.delete("sunnyfield-chunk:" + ref);
  await s.put(world);
  assert.equal(s.lastWrite.chunksWritten, 1);
  assert.deepEqual((await s.all())[0].edits, world.edits);
});
