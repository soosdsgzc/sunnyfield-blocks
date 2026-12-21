export { SaveStore } from "./store.js";
import { migrateSave, SAVE_VERSION } from "./migrations.js";
import { freshEquipment } from "../game/equipment.js";
import { freshCreatures, savedCreatures } from "../game/creatures.js";
import { freshSecret } from "../world/sky-secret.js";
import { normalizeMap } from "../data/maps.js";
import {
  freshJourney,
  freshVitals,
  normalizeAppearance,
} from "../game/tasks.js";
import { ITEMS, BLOCKS, HEIGHT, bid } from "../data/index.js";
export function validateSave(s) {
  Object.assign(s, migrateSave(s));
  if (
    !Number.isInteger(s.seed) ||
    Math.abs(s.seed) > 2147483647 ||
    !Array.isArray(s.edits) ||
    s.edits.length > 400000 ||
    !Array.isArray(s.inventory) ||
    s.inventory.length !== 36
  )
    throw Error("世界备份内容不完整。");
  for (const e of s.edits) {
    if (
      !Array.isArray(e) ||
      e.length !== 4 ||
      !e.every(Number.isInteger) ||
      Math.abs(e[0]) > 100000 ||
      Math.abs(e[2]) > 100000 ||
      e[1] <= 0 ||
      e[1] >= HEIGHT ||
      e[3] < 0 ||
      e[3] > 2047 ||
      (!BLOCKS[bid(e[3])] && e[3] !== 0)
    )
      throw new Error("世界备份含有无效方块。");
  }
  const validStack = (x) =>
    x === null ||
    (x &&
      ITEMS[x.id] &&
      Number.isInteger(x.n) &&
      x.n > 0 &&
      x.n <= ITEMS[x.id].stack &&
      Number.isFinite(x.dur) &&
      x.dur >= 0 &&
      x.dur <= 10000);
  if (!s.inventory.every(validStack)) throw new Error("背包数据不正确。");
  if (
    !s.player ||
    ![s.player.x, s.player.y, s.player.z, s.player.yaw, s.player.pitch].every(
      Number.isFinite,
    ) ||
    Math.abs(s.player.x) > 100000 ||
    Math.abs(s.player.z) > 100000 ||
    s.player.y < 0 ||
    s.player.y > HEIGHT + 8
  )
    throw new Error("角色位置不正确。");
  if (
    !s.entities ||
    typeof s.entities !== "object" ||
    Array.isArray(s.entities) ||
    Object.keys(s.entities).length > 20000
  )
    throw new Error("储物数据不正确。");
  for (const [key, e] of Object.entries(s.entities)) {
    if (
      !/^-?\d+,-?\d+,-?\d+$/.test(key) ||
      !e ||
      !["chest", "furnace", "growth"].includes(e.type)
    )
      throw new Error("方块状态不正确。");
    if (
      e.slots &&
      (!Array.isArray(e.slots) ||
        e.slots.length > 27 ||
        !e.slots.every(validStack))
    )
      throw new Error("箱子数据不正确。");
    for (const k of ["input", "fuel", "output"])
      if (e[k] != null && !validStack(e[k]))
        throw new Error("熔炉数据不正确。");
  }
  for (const e of Object.values(s.entities)) {
    if (e.type === "chest" && (!e.slots || e.slots.length !== 27))
      throw new Error("箱子内容不完整。");
    if (e.type === "furnace") {
      for (const k of ["burn", "progress", "totalBurn"]) {
        if (
          e[k] != null &&
          (!Number.isFinite(e[k]) || e[k] < 0 || e[k] > 10000)
        )
          throw new Error("熔炉时间不正确。");
      }
      e.burn = e.burn || 0;
      e.progress = e.progress || 0;
    }
    if (
      e.type === "growth" &&
      (![38, 39, 41, 68, 69, 71, 72, 74, 75].includes(e.id) ||
        !Number.isFinite(e.due) ||
        e.due < 0)
    )
      throw new Error("植物状态不正确。");
  }
  if (
    (s.animals != null && !Array.isArray(s.animals)) ||
    (s.drops != null && !Array.isArray(s.drops))
  )
    throw new Error("世界生物数据不正确。");
  s.elapsed = Number.isFinite(s.elapsed) && s.elapsed >= 0 ? s.elapsed : 0;
  s.drops = (s.drops || [])
    .filter(
      (d) =>
        d &&
        ITEMS[d.id] &&
        Number.isInteger(d.n) &&
        d.n > 0 &&
        d.n <= 64 &&
        [d.x, d.y, d.z].every(Number.isFinite),
    )
    .slice(0, 128)
    .map((d) => ({
      ...d,
      dur: Number.isFinite(d.dur)
        ? Math.max(0, d.dur)
        : ITEMS[d.id].durability || 0,
      age: Number.isFinite(d.age) ? d.age : 0,
    }));
  s.name = String(s.name || "我的晴野").slice(0, 24);
  s.mode = ["creative", "survival", "peaceful"].includes(s.mode)
    ? s.mode
    : "peaceful";
  s.time = Number.isFinite(s.time) ? ((s.time % 1) + 1) % 1 : 0.32;
  s.home =
    s.home &&
    [s.home.x, s.home.y, s.home.z].every(Number.isFinite) &&
    Math.abs(s.home.x) <= 100000 &&
    Math.abs(s.home.z) <= 100000 &&
    s.home.y >= 0 &&
    s.home.y <= HEIGHT + 8
      ? s.home
      : { x: 2.5, y: 21, z: 7.5 };
  s.version = SAVE_VERSION;
  s.generation = {
    ...(s.generation?.version === 4 && s.generation.coast === true
      ? {
          coast: true,
          ...(s.generation.spring === true ? { spring: true } : {}),
        }
      : {}),
    version: [2, 3, 4].includes(s.generation?.version)
      ? s.generation.version
      : 1,
  };
  s.equipment = freshEquipment(s.equipment);
  s.mobs = savedCreatures(freshCreatures(s.mobs));
  s.mobSerial =
    Number.isSafeInteger(s.mobSerial) && s.mobSerial >= 0
      ? s.mobSerial
      : s.mobs.length;
  s.secret = freshSecret(s.secret);
  s.mapType = normalizeMap(s.mapType);
  s.journey = freshJourney(s.journey);
  s.vitals = freshVitals(s.vitals);
  s.appearance = normalizeAppearance(s.appearance);
  s.view = ["first", "back", "front"].includes(s.view) ? s.view : "first";
  return s;
}
export function downloadFile(name, text, type = "application/json") {
  const blob = new Blob([text], { type }),
    url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
