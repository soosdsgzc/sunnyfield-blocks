import { cheer, openAlbum } from "./ui/album.js";
import { albumTick } from "./game/album.js";
import { riddleLights } from "./render/album.js";
import { voices } from "./audio/timbres.js";
import { changeStep, rotateFurniture } from "./game/construction.js";
import { Wayfinder } from "./game/wayfinder.js";
let wayfinder;
import { Vault } from "./save/vault.js";
import { vaultUI } from "./ui/vault.js";
let vault;
async function refreshList() {
  const catalog = await loadCatalog(store, vault);
  worldList = catalog.worlds;
  ui.saveIssues = catalog.issues;
  ui.showWorlds(worldList);
}
import { starter } from "./game/companions.js";
import { gallery } from "./ui/timber.js";
import { openStory } from "./ui/story.js";
import { openPets } from "./ui/pets.js";
import { openPlans } from "./ui/plans.js";
import { openAtlas } from "./ui/atlas.js";
import { survey } from "./game/atlas.js";
import { loadCatalog } from "./save/catalog.js";
import { openTown } from "./ui/town.js";
import { safeLanding } from "./game/borders.js";
import { locateRegion } from "./world/regions.js";
import { findBiome } from "./world/biomes.js";
import { QUALITY, QualityMonitor } from "./render/performance.js";
const qualityMonitor = new QualityMonitor();
let lastWorldBegin = 0;
import { InputRouter } from "./input/actions.js";
import { TEXT, useCopyInput } from "./ui/text.js";
import { questNavigation } from "./game/navigation.js";
import { Visuals } from "./render/visuals.js";
import { World } from "./world/world.js";
import { Game } from "./game/game.js";
import { DesktopInput } from "./input/desktop.js";
import { UI, $ } from "./ui/ui.js";
import { AudioEngine } from "./audio/audio.js";
import { SaveStore, validateSave, downloadFile } from "./save/storage.js";
import { addItems, bid, hash } from "./data/index.js";

const defaults = {
  quality: "medium",
  volume: 100,
  ambient: 50,
  sfx: 65,
  music: 28,
  sensitivity: 50,
  fov: 72,
  bob: true,
  weather: true,
  autoStep: true,
  guide: true,
  ctrlSneak: false,
  muted: false,
};
let settings = { ...defaults };
try {
  const saved = JSON.parse(localStorage.getItem("sunnyfield-settings") || "{}");
  for (const k of Object.keys(defaults))
    if (typeof saved[k] === typeof defaults[k]) settings[k] = saved[k];
} catch {}
let state = "boot",
  ui,
  input,
  game,
  visuals,
  world,
  audio,
  store,
  persistent = false,
  loadTarget = "menu",
  lastSave = 0,
  lastHUD = 0,
  lastStream = 0,
  lastLight = 0,
  lastNavigation = 0,
  savePending = null,
  lastRevision = 0,
  debug = false,
  journalReturn = "playing",
  started = performance.now();
const errors = [],
  frames = [];
let worldList = [];
function fatal(error) {
  const text = error?.message || String(error);
  errors.push(text);
  $("fatal-message").textContent = text;
  $("fatal").hidden = false;
  input?.setActive(false);
  state = "error";
  console.error(error);
}
addEventListener("error", (e) => fatal(e.error || e.message));
addEventListener("unhandledrejection", (e) => fatal(e.reason));
function applySettings() {
  if (!["low", "medium", "high"].includes(settings.quality))
    settings.quality = "medium";
  for (const k of ["sfx", "ambient", "volume", "music", "sensitivity"])
    settings[k] = Math.max(0, Math.min(100, settings[k]));
  settings.fov = Math.max(60, Math.min(100, settings.fov));
  visuals.qualitySet(settings.quality);
  world.radius = QUALITY[settings.quality].radius;
  audio.volume = settings.volume / 100;
  audio.ambient = settings.ambient / 100;
  audio.sfx = settings.sfx / 100;
  audio.music = settings.music / 100;
  audio.muted = settings.muted;
  audio.apply();
  ui.settings(settings);
  try {
    localStorage.setItem("sunnyfield-settings", JSON.stringify(settings));
  } catch {}
}
function snapshot() {
  const s = game.snapshot(settings);
  for (const item of [ui.cursor, ...ui.craftSlots])
    if (item) {
      const left = addItems(s.inventory, item.id, item.n, item.dur);
      if (left) s.drops.push({ ...item, n: left, ...game.player.p, age: 0 });
    }
  return s;
}
// Capture immediately, even if an older IndexedDB transaction is still running.
// A close event may be the last synchronous turn the browser gives this tab.
function save(notify = false, emergency = false, reason = "") {
  if (!persistent || state === "boot" || state === "menu")
    return Promise.resolve();
  const s = snapshot();
  lastRevision = s.updated = Math.max(s.updated, lastRevision + 1);
  if (emergency) {
    try {
      localStorage.setItem(
        "sunnyfield-recovery:" + s.id,
        JSON.stringify(
          reason === "退出" ? { ...s, exitImage: vault.image || "" } : s,
        ),
      );
    } catch {
      // The regular save still runs if local storage is unavailable or full.
    }
  }
  const write = () => writeSave(s, notify, reason);
  const pending = savePending ? savePending.then(write, write) : write();
  savePending = pending;
  const done = () => {
    if (savePending === pending) savePending = null;
  };
  pending.then(done, done);
  return pending;
}
async function writeSave(s, notify, reason) {
  $("save-status").textContent = TEXT.MAIN_001;
  try {
    const ok = await store.put(s);
    if (ok)
      try {
        await vault.saved(s, reason);
      } catch {
        ui.toast("时光机没有保存，请导出世界或清理回收站");
      }

    worldList = [s, ...worldList.filter((w) => w.id !== s.id)].sort(
      (a, b) => b.updated - a.updated,
    );
    lastSave = performance.now();
    $("save-status").textContent = ok ? TEXT.MAIN_002 : TEXT.MAIN_003;
    $("pause-save-note").textContent = ok ? TEXT.MAIN_004 : TEXT.MAIN_005;
    if (ok)
      try {
        const key = "sunnyfield-recovery:" + s.id;
        const recovery = JSON.parse(localStorage.getItem(key) || "null");
        if (!recovery || recovery.updated <= s.updated)
          localStorage.removeItem(key);
      } catch {}
    if (notify) ui.toast(ok ? TEXT.MAIN_006 : TEXT.MAIN_007);
  } catch (e) {
    ui.toast(TEXT.MAIN_008);
    $("save-status").textContent = TEXT.MAIN_009;
  }
}
function checkpoint() {
  return save(false, true);
}
function closeJournal() {
  if (state !== "journal") return;
  if (journalReturn === "paused") {
    state = "paused";
    ui.pause();
  } else resume();
}
function openJournal() {
  if (state === "journal") {
    closeJournal();
    return;
  }
  if (!["playing", "paused"].includes(state)) return;
  if (game.mode === "creative") {
    if (state === "playing") ui.toast(TEXT.CREATIVE_GUIDE);
    return;
  }
  journalReturn = state;
  state = "journal";
  input.setActive(false);
  audio.setPlaying(false);
  game.mine = null;
  ui.openJournal();
}
function changeView(view) {
  game.view =
    view ||
    { first: "back", back: "front", front: "first" }[game.view] ||
    "first";
  game.mine = null;
  ui.toast(
    { first: TEXT.MAIN_010, back: TEXT.MAIN_011, front: TEXT.MAIN_012 }[
      game.view
    ],
  );
  game.changed();
  $("view-setting").value = game.view;
}
let closeBook = null;
function showBook(kind, open) {
  if (state === kind) {
    closeBook(false);
    return;
  }
  if (!["playing", "paused"].includes(state)) return;
  const back = state;
  state = kind;
  game.mine = null;
  input.setActive(false);
  audio.setPlaying(false);
  $("hud").hidden = true;
  let release;
  closeBook = (go) => {
    release?.();
    closeBook = null;
    if (back === "paused" && !go) {
      state = "paused";
      ui.pause();
    } else resume();
  };
  release = open(ui, closeBook);
}
function pause(reason) {
  if (reason === "escape") {
    if (closeBook) {
      closeBook(false);
      return;
    }
    if (state === "discovery" || state === "town") {
      resume();
      return;
    }
    if (state === "journal") {
      closeJournal();
      return;
    }
    if (state === "inventory") {
      resume();
      return;
    }
    if (state === "paused") {
      if (
        !$("help-panel").hidden ||
        !$("field-panel").hidden ||
        !$("town-panel").hidden
      ) {
        ui.panel("pause");
        return;
      }
      resume();
      return;
    }
    if (state === "menu") {
      ui.hide();
      return;
    }
  }
  if (!["playing", "inventory"].includes(state)) return;
  state = "paused";
  input.setActive(false);
  audio.setPlaying(false);
  ui.pause();
  game.mine = null;
  visuals.target(null);
  save();
}
// The periodic navigation scan can be up to 750 ms away. Change the DOM
// and the in-world marker together, before displaying the next frame.
function refreshModeHUD() {
  game.navigation = questNavigation(game);
  visuals.navigation(game.navigation, state === "playing");
  ui.navigation(game.navigation);
  ui.journeyHUD();
  ui.hud(settings);
}
function resume(lock = true) {
  if (!persistent || state === "loading" || game.exhausted) return;
  state = "playing";
  refreshModeHUD();
  ui.play();
  audio.unlock();
  audio.setPlaying(true);
  input.setActive(true, lock);
}
function openInventory(data = { kind: "hand" }) {
  if (state === "inventory") {
    resume();
    return;
  }
  if (state !== "playing") return;
  state = "inventory";
  input.setActive(false);
  ui.openInventory(data);
  audio.sound("ui");
}
function begin(options, lock = true) {
  lastWorldBegin = performance.now();
  qualityMonitor.reset();
  ui.closeInventory();
  if (!options.format && !options.generation)
    options = {
      ...options,
      generation: { version: 4, coast: true, spring: true },
    };
  game.load(options);
  wayfinder.reset(game);
  game.wayfinder = wayfinder;
  game.firstBuddy = !options.format && !!options.appearance?.partner;
  if (options.id?.startsWith("rescue-")) game.checkLanding = true;
  visuals.lift = game.lift;
  visuals.biome = game.biome = world.describe(
    game.player.p.x,
    game.player.p.y,
    game.player.p.z,
  );
  lastRevision = Number.isSafeInteger(options.updated) ? options.updated : 0;
  ui.region = null;
  ui.regionUntil = 0;
  ui.startTutorial(!!options.format);
  visuals.setAppearance(game.appearance);
  persistent = true;
  vault.nextFrame = 0;
  vault.image = null;
  state = "loading";
  loadTarget = "playing";
  ui.hide();
  $("menu").hidden = true;
  $("hud").hidden = true;
  ui.loading(true, 0, TEXT.MAIN_013);
  audio.unlock();
  input.setActive(true, lock);
  world.stream(game.player.p.x, game.player.p.z, world.radius);
  lastSave = performance.now();
}
function seedValue(text) {
  if (!text.trim()) return 240812;
  const n = Number(text);
  if (Number.isInteger(n) && Math.abs(n) < 2147483647) return n;
  let h = 0;
  for (const ch of text) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
  return h;
}
async function init() {
  visuals = new Visuals($("world"));
  wayfinder = new Wayfinder(visuals.scene);
  audio = new AudioEngine();
  document.addEventListener(
    "click",
    (e) => {
      if (!e.isTrusted) return;
      if (!audio.activated) {
        audio.activated = true;
        audio.unlock();
      }
      if (e.target.closest("button")) audio.sound("ui");
    },
    true,
  );
  world = new World(
    (key, result) => visuals.chunk(key, result),
    (key) => visuals.removeChunk(key),
    fatal,
  );
  world.onEdit = (key, chunk, x, y, z) => {
    const cached = visuals.meshes.get(key);
    if (cached?.cover) {
      cached.cover = 0;
      visuals.coverToken = null;
    }
    visuals.edits.update(key, chunk, x, y, z);
  };
  game = new Game(world, visuals, audio, (kind, data) => {
    if (!ui) return;
    // The ride condition already supplies a single notice in each direction.
    if (
      kind === "toast" &&
      data !== TEXT.ADVENTURE_024 &&
      data !== TEXT.ADVENTURE_025
    ) {
      if ([TEXT.GAME_022, TEXT.GAME_023, TEXT.GAME_024].includes(data)) {
        ui.notices.items = ui.notices.items.filter(
          (n) => n.level === 2 && n.key !== "mode",
        );
        ui.toast(data, { key: "mode", level: 2 });
      } else ui.toast(data);
    }
    if (kind === "selected") ui.toast(data, { key: "selected", level: 2 });
    if (kind === "pickup") ui.toast("获得 " + data.name + " ×" + data.count);
    if (kind === "story") showBook("story", openStory);
    if (kind === "open") openInventory(data);
    if (kind === "sleep") {
      visuals.sleepEnd = visuals.elapsed + 1.06;
      queueMicrotask(() => save(false, true, "睡觉"));
      $("sleep").classList.add("active");
      setTimeout(() => $("sleep").classList.remove("active"), 1100);
    }
    if (kind === "trial") {
      ui.notices.reset();
      ui.guideUntil = 0;
    }
    if (kind === "checkpoint")
      data === "胜利" ? save(false, true, "星碑胜利") : checkpoint();
    if (kind === "town") {
      state = "town";
      input.setActive(false);
      audio.setPlaying(false);
      game.mine = null;
      $("hud").hidden = true;
      openTown(ui, data);
    }
    if (kind === "discovery") {
      state = "discovery";
      input.setActive(false);
      audio.setPlaying(false);
      ui.panel("discovery");
      $("hud").hidden = true;
      save();
    }
    if (kind === "blocked") ui.blockedUntil = performance.now() + 800;
    if (kind === "changed") game.uiDirty = true;
    if (kind === "mode") refreshModeHUD();
    if (kind === "journey") ui.journeyHUD();
    if (kind === "vitals") ui.vitals();
    if (kind === "action") ui.actionFeedback(data.hit);
    if (kind === "hurt") {
      visuals.hurtEnd = visuals.elapsed + 0.33;
      ui.hurtFeedback();
      ui.toast(data || "受伤了，先歇一会儿", { level: 0 });
    }
    if (kind === "questReady")
      ui.toast(TEXT.MAIN_014 + data.title + TEXT.MAIN_015);
    if (kind === "questClaimed") ui.toast(TEXT.MAIN_016);
    if (kind === "rest") {
      state = "resting";
      input.setActive(false);
      audio.setPlaying(false);
      ui.closeInventory();
      ui.panel("rest");
      $("hud").hidden = true;
      $("rest-reason").textContent = (data || "").replace(/^[\s·]+/, "");
      save();
    }
  });
  store = await new SaveStore().init();
  vault = new Vault(store);
  try {
    await vault.open();
  } catch {
    store.lastError = "无法读取部分历史，请先导出世界";
  }
  const actions = {
    create: (name, seed, mode, appearance, mapType) =>
      begin({
        name: name.trim().slice(0, 24) || TEXT.MAIN_017,
        seed: seedValue(seed),
        campaign: {
          difficulty:
            mode === "survival"
              ? document.getElementById("new-adventure").value
              : "off",
        },
        mode,
        appearance,
        mapType,
        view: "first",
      }),
    load: (s) => begin(validateSave(structuredClone(s))),
    resume: () => resume(),
    home: () => {
      ui.closeInventory();
      game.goHome();
      state = "loading";
      loadTarget = "playing";
      ui.hide();
      ui.loading(true);
      input.setActive(true);
    },
    mode: (mode) => {
      game.setMode(mode);
      ui.pause();
      save();
    },
    view: changeView,
    pets: () => showBook("pets", openPets),
    album: () => showBook("album", openAlbum),
    story: () => showBook("story", openStory),
    atlas: () => showBook("atlas", openAtlas),
    plans: () => showBook("plans", openPlans),
    journal: openJournal,
    closeJournal,
    rest: () => {
      game.restAtHome();
      state = "loading";
      loadTarget = "playing";
      ui.hide();
      ui.loading(true);
      input.setActive(true);
    },
    save,
    checkpoint,
    export: () => {
      downloadFile(`${game.name}-世界备份.json`, JSON.stringify(snapshot()));
      ui.toast(TEXT.MAIN_018);
    },
    menu: async () => {
      ui.closeInventory();
      state = "paused";
      input.setActive(false);
      audio.setPlaying(false);
      await save(false, false, "退出");
      ui.showWorlds(worldList);
      // The title camera uses the original meadow, even after leaving a cavern.
      if (game.lift) {
        persistent = false;
        state = "loading";
        loadTarget = "menu";
        ui.hide();
        $("hud").hidden = true;
        ui.loading(true);
        game.load({ seed: 240812 });
        visuals.lift = 0;
        visuals.biome = null;
        visuals.subsurface = 0;
      } else {
        state = "menu";
        ui.menu();
      }
    },
    import: async (file) => {
      try {
        if (file.size > 32000000) throw new Error(TEXT.MAIN_019);
        const s = validateSave(JSON.parse(await file.text()));
        s.id = "import-" + Date.now();
        s.name = s.name + TEXT.MAIN_020;
        await store.put(s);
        worldList.unshift(s);
        ui.showWorlds(worldList);
        ui.toast(TEXT.MAIN_021);
      } catch (e) {
        ui.toast(e.message || TEXT.MAIN_022);
      }
    },
    setting: (key, value) => {
      if (key === "quality") qualityMonitor.reset();
      settings[key] = value;
      if (key === "guide" && value) ui.startTutorial(false, true);
      applySettings();
      if (state === "playing") ui.hud(settings);
    },
  };
  ui = new UI(game, visuals, actions);
  input = new DesktopInput($("world"), {
    pause,
    help: () => {
      if (state === "playing") pause("help");
      if (state !== "paused") return;
      if (!$("help-panel").hidden) ui.panel("pause");
      else if (!$("pause-panel").hidden) {
        ui.helpReturn = "pause";
        ui.panel("help");
      }
    },
    pets: () => showBook("pets", openPets),
    home: () => {
      if (state === "playing") wayfinder.home();
    },
    album: () => showBook("album", openAlbum),
    story: () => showBook("story", openStory),
    atlas: () => showBook("atlas", openAtlas),
    plans: () => showBook("plans", openPlans),
    journal: openJournal,
    foldTask: (collapsed) => {
      if (state === "playing") ui.foldTask(collapsed);
    },
    view: () => changeView(),
    eat: () => {
      if (state === "playing") game.eat();
    },
    buildKey: (k) => {
      if (state === "playing")
        k === "KeyT" ? rotateFurniture(game) : changeStep(game, k === "KeyY");
    },
    focusTap: () => {
      visuals.action(null);
      audio.sound("swing");
      ui.actionFeedback(false);
    },
    inventory: () => openInventory(),
    pick: () => {
      if (state === "playing") game.pickBlock();
    },
    select: (n) => game.select(n),
    wheel: (d) => game.select(game.selected + d),
    use: () => {
      if (state === "playing") game.use();
    },
    mute: () => {
      settings.muted = !settings.muted;
      applySettings();
      ui.toast(settings.muted ? TEXT.MAIN_023 : TEXT.MAIN_024);
    },
    debug: () => {
      debug = !debug;
      $("debug").hidden = !debug;
    },
    space: () => {
      // Repeated swimming strokes must not accidentally switch on flight.
      if (game.player.swimming) {
        game.player.lastSpace = -1000;
        return;
      }
      const now = performance.now();
      if (game.mode === "creative" && now - game.player.lastSpace < 280) {
        game.player.flying = !game.player.flying;
        game.player.v.y = 0;
        ui.toast(game.player.flying ? TEXT.MAIN_025 : TEXT.MAIN_026);
        game.player.lastSpace = -1000;
      } else game.player.lastSpace = now;
    },
    lockError: () => {
      if (state === "playing") ui.toast(TEXT.MAIN_027);
    },
  });
  input = new InputRouter(input, input.handlers);
  ui.input = input;
  useCopyInput(input);
  input.refreshLabels();
  applySettings();
  ui.vault = vaultUI(vault, refreshList);
  await refreshList();
  game.load({ seed: 240812 });
  persistent = false;
  state = "loading";
  loadTarget = "menu";
  ui.loading(true);
  if (store.lastError) ui.toast(store.lastError);
  requestAnimationFrame(frame);
  addEventListener("pagehide", () => save(false, true, "退出"));
  addEventListener("beforeunload", (e) => {
    if (persistent && !["menu", "boot"].includes(state)) {
      e.preventDefault();
      e.returnValue = true;
      input.clear();
      checkpoint();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) checkpoint();
  });
  if (location.hash.includes("qa"))
    window.__SUNNY_QA__ = {
      game,
      world,
      visuals,
      audio,
      input,
      ui,
      errors,
      frames,
      get state() {
        return state;
      },
      get settings() {
        return settings;
      },
      start: (opts = {}) =>
        begin(
          { name: TEXT.MAIN_028, seed: 240812, mode: "creative", ...opts },
          false,
        ),
      resume: () => resume(false),
      pause,
      save,
      snapshot,
      validateSave,
      setTime: (t) => {
        game.time = t;
      },
      teleport: (x, y, z, yaw = 0, pitch = 0) => {
        game.player.reset({ x, y, z });
        game.player.yaw = yaw;
        game.player.pitch = pitch;
        world.stream(x, z);
      },
      store,
      vault,
      findBiome: (id) =>
        game.lift
          ? locateRegion(game.seed, id, game.mapType)
          : findBiome(game.seed, id, game.mapType),
      get storage() {
        return store.backend;
      },
      metrics: () => ({
        fps:
          1000 /
          (frames.reduce((a, b) => a + b, 0) / Math.max(1, frames.length)),
        p95: frames.toSorted((a, b) => a - b)[Math.floor(frames.length * 0.95)],
        drawCalls: visuals.renderer.info.render.calls,
        triangles: visuals.renderer.info.render.triangles,
        chunks: world.chunks.size,
        mesh: { ...visuals.stats },
        jobs: { ...world.metrics },
        editPreviewMs: visuals.edits.timings.length
          ? Math.max(...visuals.edits.timings)
          : 0,
        geometry: visuals.renderer.info.memory.geometries,
        errors: [...errors],
        gpu: visuals.renderer
          .getContext()
          .getParameter(visuals.renderer.getContext().RENDERER),
      }),
      setQuality: (q) => actions.setting("quality", q),
    };
}
let previous = 0;
function frame(now) {
  if (state === "error") return;
  requestAnimationFrame(frame);
  const raw = previous ? now - previous : 16.67,
    dt = Math.min(0.05, raw / 1000);
  previous = now;
  if (document.hidden) return;
  if (state === "playing" && now - started > 2000) {
    frames.push(raw);
    if (frames.length > 1800) frames.shift();
  }
  visuals.frameMs = (visuals.frameMs || 16.67) * 0.96 + raw * 0.04;
  if (state === "playing" && now - lastWorldBegin > 5000) {
    const quality = qualityMonitor.sample(raw, now, settings.quality);
    if (quality) {
      settings.quality = quality;
      applySettings();
      ui.toast(TEXT.AUTO_QUALITY);
    }
  } else qualityMonitor.reset();
  world.pump();
  if (state === "loading") {
    const p = game.player.p,
      ready = world.ready(p.x, p.z);
    const loaded = [...world.chunks.values()].filter((c) => c.data).length;
    ui.loading(true, Math.min(1, loaded / 9));
    if (ready) {
      ui.loading(false);
      if (loadTarget === "menu") {
        state = "menu";
        ui.menu();
      } else {
        state = "playing";
        safeLanding(game);
        if (game.firstBuddy) {
          starter(game);
          game.firstBuddy = false;
        }
        refreshModeHUD();
        ui.play();
        audio.setPlaying(true);
        if (game.exhausted) {
          state = "resting";
          input.setActive(false);
          audio.setPlaying(false);
          ui.panel("rest");
          $("hud").hidden = true;
          $("rest-reason").textContent = TEXT.MAIN_029;
        }
        save();
      }
    }
  }
  if (state === "playing") {
    const intent = input.sample(settings.ctrlSneak),
      sensitivity = 0.0006 + settings.sensitivity * 0.000035;
    game.player.yaw -= intent.lookX * sensitivity;
    game.player.pitch = Math.max(
      -1.53,
      Math.min(1.53, game.player.pitch - intent.lookY * sensitivity),
    );
    intent.hoverRay = visuals.pointerRay(intent.pointer);
    game.player.autoStep = settings.autoStep;
    game.tick(dt, intent);
  } else if (state === "inventory") game.tick(dt, {}, false);
  if (now - lastStream > 250) {
    lastStream = now;
    world.stream(game.player.p.x, game.player.p.z, world.radius);
  }
  if (now - lastLight > 500) {
    lastLight = now;
    const p = game.player.p,
      lights = [...world.chunks.values()]
        .filter(
          (c) =>
            Math.abs(c.cx - Math.floor(p.x / 16)) <= 1 &&
            Math.abs(c.cz - Math.floor(p.z / 16)) <= 1,
        )
        .flatMap((c) => c.lights || [])
        .filter((e) => e[3] !== 18 || visuals.skyUniforms.air.value.z > 0.04)
        .filter((e) => Math.hypot(e[0] - p.x, e[1] - p.y, e[2] - p.z) < 15)
        .sort(
          (a, b) =>
            (a[0] - p.x) ** 2 +
            (a[1] - p.y) ** 2 +
            (a[2] - p.z) ** 2 -
            ((b[0] - p.x) ** 2 + (b[1] - p.y) ** 2 + (b[2] - p.z) ** 2),
        )
        .sort((a, b) => Number(a[3] === 18) - Number(b[3] === 18));
    // Stop at the four existing point lights, including at large glass builds.
    const picked = [];
    for (const e of lights) {
      if (
        e[3] === 18 &&
        picked.some(
          (b) =>
            b[3] === 18 &&
            Math.hypot(e[0] - b[0], e[1] - b[1], e[2] - b[2]) < 2,
        )
      )
        continue;
      picked.push(e);
      if (picked.length === 4) break;
    }
    visuals.torchLights.forEach((l, i) => {
      const e = picked[i];
      l.intensity = e
        ? e[3] === 34
          ? 10.8
          : e[3] === 18
            ? 3.6 * visuals.skyUniforms.air.value.z
            : game.lift
              ? 9
              : 5
        : 0;
      if (e) {
        l.position.set(e[0], e[1], e[2]);
        l.color.set(
          e[3] === 57 ? "#e7a1ff" : e[3] === 51 ? "#96e4ee" : "#ffc274",
        );
      }
    });
  }
  if (state === "playing" && now - lastNavigation > 750) {
    lastNavigation = now;
    game.explore();
    survey(game);
    albumTick(game);
    visuals.biome = game.biome;
    game.navigation = questNavigation(game);
  }
  riddleLights(visuals, game, state === "playing");
  cheer(game, state === "playing", now);
  wayfinder.update(now, state === "playing");
  visuals.navigation(game.navigation, state === "playing");
  ui.navigation(game.navigation);
  visuals.sculpt.begin(visuals.quality);
  visuals.contacts.begin(game, visuals.quality);
  visuals.adventure.update(game, game.elapsed);
  visuals.weatherEnabled = settings.weather;
  visuals.storyGame = game;
  visuals.animateAnimals(
    game.cart
      ? [
          {
            ...game.player.p,
            kind: "cart",
            yaw: (-(game.cart.heading || 0) * Math.PI) / 2,
          },
          ...game.animals,
        ]
      : game.animals,
    world,
    game.elapsed,
  );
  visuals.renderDrops(game.drops, game.elapsed);
  visuals.render(game.player, state === "menu" ? 0.36 : game.time, dt, {
    menu: state === "menu" || (loadTarget === "menu" && state === "loading"),
    bob: settings.bob,
    mining: !!game.mine,
    fov: settings.fov,
    view: game.view,
    world,
    appearance: game.appearance,
    equipment: game.equipment,
    blocking: game.blocking,
  });
  if (state === "playing") vault.capture(visuals.renderer, now);
  ui.animate(dt);
  if (audio.filter && audio.submerged !== game.player.underwater) {
    audio.submerged = game.player.underwater;
    audio.filter.frequency.setTargetAtTime(
      audio.submerged ? 780 : 21000,
      audio.ctx.currentTime,
      0.075,
    );
  }
  audio.tick(
    game.fight
      ? "festival"
      : game.biome?.id === "cave"
        ? "cave"
        : game.time < 0.24 || game.time > 0.76
          ? "night"
          : game.biome?.id,
  );
  if (state === "playing") voices(audio, game);
  if (now - lastHUD > 120) {
    lastHUD = now;
    if (state === "playing" || state === "inventory") ui.hud(settings);
    if (game.uiDirty) {
      game.uiDirty = false;
      ui.hotbar();
      if (state === "inventory") ui.refreshInventory();
    }
    if (debug) {
      const avg =
        frames.slice(-120).reduce((a, b) => a + b, 0) /
          Math.min(120, frames.length) || 16.67;
      $("debug").textContent =
        `${$("mode-label").textContent} · ${$("view-label").textContent}\n${Math.round(1000 / avg)} FPS · ${world.chunks.size} 区块\n${visuals.renderer.info.render.calls} 绘制 · ${visuals.renderer.info.render.triangles.toLocaleString()} 三角形\n${game.player.p.x.toFixed(1)}, ${game.player.p.y.toFixed(1)}, ${game.player.p.z.toFixed(1)}\n${store.backend}`;
    }
  }
  if (
    persistent &&
    ["playing", "inventory"].includes(state) &&
    !savePending &&
    now - lastSave > 5000
  )
    save();
}
if (location.hash === "#ui-gallery") gallery();
else init().catch(fatal);
