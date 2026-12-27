import { compass } from "../game/atlas.js";
import { careHint } from "../game/ranch.js";
import { adventureHUD } from "./campaign-book.js";
import { route } from "./field-guide.js";
import { byKind } from "../data/expedition.js";
import { TEXT, formatCopy } from "./text.js";
import { CREATURES } from "../game/creatures.js";
import { equipmentStats } from "../game/equipment.js";
import { QUESTS, questStatus } from "../game/tasks.js";
import { ITEMS, BLOCKS } from "../data/index.js";
import { $ } from "./dom.js";

// Avoid rewriting the same label on every frame. Rotate pointers separately.
function label(id, value) {
  const el = $(id);
  if (el.textContent !== value) el.textContent = value;
}
function shortKey(input, action) {
  return input.label(action).replace(/^鼠标/, "");
}

export const hudMethods = {
  startTutorial(returning = false, force = false) {
    this.notices.reset();
    this.discovery = null;
    this.region = null;
    clearTimeout(this.selectionTimer);
    $("selected-name").hidden = true;
    let seen = false;
    try {
      seen = localStorage.getItem("sunnyfield-guide-v2") === "seen";
    } catch {}
    this.guideUntil = !force && (returning || seen) ? 0 : this.game.elapsed + 8;
    if (this.guideUntil)
      try {
        localStorage.setItem("sunnyfield-guide-v2", "seen");
      } catch {}
  },
  foldTask(collapsed = !$("quest-hud").classList.contains("collapsed")) {
    const task = $("quest-hud");
    if (task.hidden || this.game.fight || !$("boss-bar").hidden) return;
    task.classList.toggle("collapsed", collapsed);
    const toggle = $("quest-toggle");
    toggle.textContent = collapsed ? "+" : "−";
    toggle.setAttribute(
      "aria-label",
      collapsed ? TEXT.HUD_EXPAND : TEXT.HUD_FOLD,
    );
    toggle.setAttribute("aria-expanded", String(!collapsed));
  },
  navigation(nav) {
    const signal = route(this.game);
    const hide =
      this.game.atlas?.goal ||
      this.game.wayfinder?.back ||
      this.game.fight ||
      (!signal && (!nav || this.game.mode === "creative"));
    if ($("navigation").hidden !== !!hide) $("navigation").hidden = !!hide;
    if (hide) return;
    // Folding the automatic quest must not turn off a route the player picked.
    $("navigation").classList.toggle("quest-nav", !!nav?.questId && !signal);
    const arrow = $("nav-arrow");
    arrow.hidden = !!signal;
    if (signal) {
      label("nav-label", signal);
      label("nav-hint", "");
      label("nav-distance", "");
      return;
    }

    // Fold closely related instructions into one row instead of saying
    // “collect wood” in the task, the destination and a second hint.
    const short = nav.ready
      ? TEXT.HUD_GIFT
      : nav.questId === "wood" && nav.point
        ? TEXT.HUD_CHOP + shortKey(this.input, "dig")
        : "";
    label("nav-label", short || nav.label);
    label("nav-hint", short ? "" : formatCopy(nav.hint));
    if (nav.point) {
      const p = this.game.player.p,
        dx = nav.point.x - p.x,
        dz = nav.point.z - p.z;
      const yaw =
        this.game.player.yaw + (this.game.view === "front" ? Math.PI : 0);
      const angle = Math.atan2(-dx, -dz) - yaw;
      label("nav-arrow", "↑");
      arrow.style.transform = `rotate(${-angle}rad)`;
      label("nav-distance", `${Math.round(Math.hypot(dx, dz))} 米`);
    } else {
      label("nav-arrow", nav.ready ? "✦" : "◇");
      arrow.style.transform = "";
      label("nav-distance", "");
    }
  },
  actionFeedback(hit) {
    const c = $("crosshair");
    c.classList.remove("tap", "hit");
    void c.offsetWidth;
    c.classList.toggle("hit", hit);
    c.classList.add("tap");
  },
  hurtFeedback() {
    clearTimeout(this.hurtTimer);
    $("hurt-tint").classList.add("show");
    this.hurtTimer = setTimeout(
      () => $("hurt-tint").classList.remove("show"),
      250,
    );
  },
  vitals() {
    const v = this.game.vitals,
      on = this.game.mode === "survival";
    $("vitals").hidden = !on;
    $("air-vital").hidden = v.air >= 12;
    const key = [
      on,
      Math.ceil(v.health),
      Math.ceil(v.hunger),
      Math.ceil(v.air),
    ].join(":");
    if (this.vitalKey === key) return;
    this.vitalKey = key;
    for (const [name, max] of [
      ["health", 20],
      ["hunger", 20],
      ["air", 12],
    ]) {
      $(name + "-value").textContent = `${Math.ceil(v[name])} / ${max}`;
      $(name + "-fill").style.width = (v[name] / max) * 100 + "%";
      $(name + "-fill").parentElement.parentElement.classList.toggle(
        "low",
        v[name] <= max * 0.3,
      );
    }
  },
  journeyHUD() {
    $("quest-hud").hidden = this.game.mode === "creative";
    if (this.game.mode === "creative") return;
    const progress = this.game.journey,
      index = QUESTS.findIndex((q) => !progress[q.id].claimed),
      q = QUESTS[index] || QUESTS.at(-1),
      p = progress[q.id],
      status = index < 0 ? "claimed" : questStatus(progress, index);
    $("quest-title").textContent = index < 0 ? TEXT.UI_016 : q.title;
    $("quest-count").textContent =
      status === "complete"
        ? TEXT.HUD_REWARD
        : index < 0
          ? TEXT.HUD_ALL_DONE
          : `${p.count} / ${q.need}`;
    $("quest-fill").style.width = (p.count / q.need) * 100 + "%";
    $("quest-hint").textContent = index < 0 ? TEXT.UI_019 : formatCopy(q.hint);
    $("quest-hud").classList.toggle("quest-ready", status === "complete");
    if (!$("overlay").hidden && !$("journal-panel").hidden) this.journal();
  },
  toast(text, options) {
    // Announce a new biome once, in the region indicator. Structure discoveries
    // and non-location notices keep their usual priorities and timing.
    if (this.game.biome?.name && text === "发现了 " + this.game.biome.name) {
      this.discovery = this.game.biome.name;
      this.regionUntil = this.game.elapsed + 2;
      return;
    }
    // Scrolling through slots must not queue nine separate notifications.
    if (options?.key === "selected") {
      const name = $("selected-name");
      clearTimeout(this.selectionTimer);
      name.textContent = text;
      name.hidden = false;
      this.selectionTimer = setTimeout(() => {
        name.hidden = true;
      }, 1650);
      return;
    }
    this.notices.push(text, options);
  },
  hotbar() {
    const b = $("hotbar");
    b.replaceChildren();
    for (let i = 0; i < 9; i++) {
      const selected = i === this.game.selected;
      const slot = this.slot(this.game.slots[i], {
        key: String(i + 1),
        selected,
        click: () => this.game.select(i),
      });
      slot.setAttribute("aria-pressed", String(selected));
      slot.setAttribute("aria-keyshortcuts", String(i + 1));
      b.append(slot);
    }
    const name = $("selected-name");
    if (!name.hidden)
      name.textContent = ITEMS[this.game.current()?.id]?.name || TEXT.UI_034;
  },
  targetCard() {
    const g = this.game,
      e = g.inspection?.entity,
      card = $("target-label"),
      block = g.target;
    // The nearby stele and the active boss already have a dedicated panel.
    card.hidden =
      (!e && !block) ||
      e?.type === "boss" ||
      (e?.type === "stele" && !$("boss-bar").hidden);
    if (card.hidden) return;
    const place = shortKey(this.input, "place");
    let tone = "block";
    let help;
    if (!e) {
      if (block.id >= 140 && block.id <= 144) help = place + TEXT.HUD_DOOR;
      else
        help = BLOCKS[block.id].use
          ? place + TEXT.HUD_USE
          : shortKey(this.input, "dig") + TEXT.HUD_DIG;
    } else if (e.type === "creature") {
      const d = CREATURES[e.kind];
      tone = d.friendly || g.mode !== "survival" ? "friendly" : "hostile";
      help = d.friendly
        ? TEXT.TARGET_FRIEND
        : `${Math.ceil(e.ref.hp)} / ${d.hp}`;
    } else if (e.type === "animal") {
      tone = "friendly";
      help = byKind[e.kind]
        ? place +
          " " +
          (e.tamed
            ? e.following
              ? TEXT.HUD_STAY
              : TEXT.HUD_FOLLOW
            : TEXT.HUD_FEED + (e.bonds || 0) + "/2")
        : g.generation?.version >= 4
          ? place + " " + careHint(g, e.ref)
          : TEXT.TARGET_FRIEND;
    } else if (e.type === "resident") {
      tone = "friendly";
      help = place + TEXT.HUD_TALK;
    } else {
      tone = "secret";
      help = place + (e.type === "stele" ? TEXT.HUD_CHALLENGE : TEXT.HUD_USE);
    }
    if (card.dataset.tone !== tone) card.dataset.tone = tone;
    label("target-name", e ? e.name : BLOCKS[block.id].name);
    label("target-help", help);
  },
  hud(settings) {
    const g = this.game,
      h = g.target,
      creative = g.mode === "creative";
    $("journal-hint").hidden = creative;
    $("hud").classList.toggle("fighting", !!g.fight);
    $("flight-hint").hidden = !creative || g.player.flying || g.player.swimming;
    $("descend-hint").hidden = !creative || !g.player.flying;
    $("guide-label").textContent = creative
      ? TEXT.CREATIVE_LABEL
      : TEXT.ADVENTURE_LABEL;
    const hour = Math.floor(g.time * 24),
      minute = Math.floor(g.time * 1440) % 60;
    const daylight =
      hour < 6
        ? TEXT.UI_083
        : hour < 10
          ? TEXT.UI_084
          : hour < 17
            ? TEXT.UI_085
            : hour < 20
              ? TEXT.UI_086
              : TEXT.UI_083;
    $("clock-label").textContent =
      `${daylight} ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
    $("time-dot").style.background =
      hour < 6 || hour >= 20 ? "#9bbfd1" : "#f2b849";
    $("mode-label").textContent =
      g.mode === "creative"
        ? g.player.flying
          ? TEXT.UI_087
          : TEXT.UI_030
        : g.mode === "survival"
          ? TEXT.UI_032
          : TEXT.UI_031;
    $("view-label").textContent = {
      first: TEXT.UI_088,
      back: TEXT.UI_089,
      front: TEXT.UI_090,
    }[g.view];
    const region =
      g.biome?.name || (g.generation?.version >= 2 ? "朝露原野" : "经典世界");
    const banner = $("region-banner");
    if (region !== this.region) {
      this.region = region;
      this.regionUntil = g.elapsed + 2;
      $("biome-label").textContent = region;
      banner.textContent = region;
    }
    banner.hidden = !(g.elapsed < this.regionUntil) || !!g.fight;
    banner.classList.toggle(
      "discovery",
      !banner.hidden && this.discovery === region,
    );
    if (banner.hidden) this.discovery = null;

    // Keep explicit pins, the active home route and cave breadcrumbs visible
    // all the way to their destination. Only park the passive home compass.
    const p = g.player.p;
    const nearHome =
      g.home &&
      Math.hypot(p.x - g.home.x, p.z - g.home.z, p.y - (g.home.y ?? p.y)) < 2.5;
    $("wayfinder").classList.toggle(
      "at-home",
      !!nearHome && !g.atlas?.goal && !g.wayfinder?.back,
    );
    $("map-heading").textContent = compass(g).split("　")[0];
    if (g.cart || g.mount)
      this.notices.condition(
        "transport",
        g.cart ? "矿车 · W 行驶 C 下车" : "骑行 · C 下马",
      );
    else this.notices.condition("transport", "");
    adventureHUD(g, this.input);
    this.targetCard();
    this.notices.condition(
      "ride",
      g.skyRide ? (g.skyRide.up ? TEXT.UI_091 : TEXT.UI_092) : "",
    );
    const armor = equipmentStats(g.equipment).defense;
    $("equipment-hud").hidden = !armor && !g.equipment.offhand;
    $("equipment-hud").textContent =
      TEXT.UI_093 +
      armor +
      (g.equipment.offhand
        ? performance.now() < this.blockedUntil
          ? TEXT.UI_094
          : g.blocking
            ? TEXT.UI_095
            : TEXT.UI_096
        : "");
    $("mine-meter").hidden =
      !g.mine || !Number.isFinite(g.mine.progress) || g.mine.progress === 0;
    if (g.mine)
      $("mine-meter").firstElementChild.style.width =
        Math.min(100, g.mine.progress * 100) + "%";
    const remaining = (this.guideUntil || 0) - g.elapsed;
    $("guide").hidden = !settings.guide || remaining <= 0 || !!g.fight;
    $("guide").style.opacity = String(
      Math.min(1, Math.max(0, remaining / 0.5)),
    );
    const hints = [
      [TEXT.UI_097, TEXT.UI_098],
      [TEXT.UI_099, TEXT.UI_100],
      [TEXT.UI_101, TEXT.UI_102],
      [TEXT.UI_103, TEXT.UI_104],
    ];
    const hint =
      g.mode === "creative"
        ? [TEXT.UI_105, TEXT.UI_106]
        : hints[Math.min(3, g.guide)];
    $("guide-title").textContent = hint[0];
    $("guide-text").textContent = hint[1];
    $("water-tint").hidden = !g.player.underwater;
    this.notices.condition(
      "swim",
      g.player.swimming ? "按住 Shift 或 C 下潜 · 空格上浮" : "",
    );
    this.vitals();
    this.progress();
  },
};
