import { compass } from "../game/atlas.js";
import { careHint } from "../game/ranch.js";
import { adventureHUD } from "./campaign-book.js";
import { route } from "./field-guide.js";
import { byKind } from "../data/expedition.js";
import { TEXT, formatCopy } from "./text.js";
import { CREATURES } from "../game/creatures.js";
import {
  EQUIPMENT_SLOTS,
  equipmentStats,
  weaponDamage,
} from "../game/equipment.js";
import { MAP_TYPES } from "../data/maps.js";
import { groundHeight } from "../world/terrain.js";
import {
  QUESTS,
  PRIZES,
  questStatus,
  OUTFITS,
  SKIN_TONES,
  normalizeAppearance,
} from "../game/tasks.js";
import { AvatarPreview } from "../render/avatar.js";
import {
  ITEMS,
  BLOCKS,
  RECIPES,
  inventory,
  stack,
  addItems,
  countItems,
  countIngredient,
  canCraft,
  matchRecipe,
  FUELS,
  SMELT,
} from "../data/index.js";
import { $ } from "./dom.js";

export const hudMethods = {
  startTutorial(returning = false, force = false) {
    this.notices.reset();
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
  navigation(nav) {
    const signal = route(this.game);
    const hide =
      this.game.atlas?.goal ||
      this.game.wayfinder?.back ||
      this.game.fight ||
      (!signal && (!nav || this.game.mode === "creative"));
    $("navigation").hidden = !!hide;
    if (hide) return;
    $("nav-arrow").hidden = $("nav-hint").hidden = !!signal;
    if (signal) {
      $("nav-label").textContent = signal;
      $("nav-hint").textContent = $("nav-distance").textContent = "";
      return;
    }
    $("nav-label").textContent = nav.label;
    $("nav-hint").textContent = formatCopy(nav.hint);
    const arrow = $("nav-arrow");
    if (nav.point) {
      const p = this.game.player.p,
        dx = nav.point.x - p.x,
        dz = nav.point.z - p.z;
      const yaw =
        this.game.player.yaw + (this.game.view === "front" ? Math.PI : 0);
      const angle = Math.atan2(-dx, -dz) - yaw;
      arrow.textContent = "↑";
      arrow.style.transform = `rotate(${-angle}rad)`;
      $("nav-distance").textContent = `${Math.round(Math.hypot(dx, dz))} 米`;
    } else {
      arrow.textContent = nav.ready ? "✦" : "◇";
      arrow.style.transform = "";
      $("nav-distance").textContent = "";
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
        ? TEXT.UI_017
        : index < 0
          ? TEXT.UI_018
          : `${p.count} / ${q.need}`;
    $("quest-fill").style.width = (p.count / q.need) * 100 + "%";
    $("quest-hint").textContent = index < 0 ? TEXT.UI_019 : formatCopy(q.hint);
    $("quest-hud").classList.toggle("quest-ready", status === "complete");
    if (!$("overlay").hidden && !$("journal-panel").hidden) this.journal();
  },
  toast(text, options) {
    this.notices.push(text, options);
  },
  hotbar() {
    const b = $("hotbar");
    b.replaceChildren();
    for (let i = 0; i < 9; i++)
      b.append(
        this.slot(this.game.slots[i], {
          key: String(i + 1),
          selected: i === this.game.selected,
          click: () => this.game.select(i),
        }),
      );
    $("selected-name").textContent =
      ITEMS[this.game.current()?.id]?.name || TEXT.UI_034;
  },
  targetCard() {
    const g = this.game,
      hit = g.inspection,
      e = hit?.entity,
      card = $("target-label"),
      block = g.target;
    card.hidden = e?.type === "boss" || (!e && !block);
    if (card.hidden) return;
    let kind = TEXT.UI_063,
      name = block ? BLOCKS[block.id].name : "",
      help = block ? (BLOCKS[block.id].use ? TEXT.UI_064 : TEXT.UI_065) : "",
      tone = "block",
      health = null;
    if (e) {
      name = e.name;
      const distance = Math.max(0, Math.round(hit.distance));
      if (e.type === "resident") {
        kind = "小镇邻居";
        tone = "friendly";
      } else if (e.type === "stele" || e.type === "boss") {
        kind = "星光之旅";
        tone = "secret";
      } else if (e.type === "creature") {
        const d = CREATURES[e.kind],
          m = e.ref;
        kind = d.category + " · " + distance + TEXT.UI_066;
        tone = d.friendly
          ? "friendly"
          : g.mode === "survival"
            ? "hostile"
            : "friendly";
        if (!d.friendly) {
          health = m.hp / d.hp;
          help =
            g.mode !== "survival"
              ? TEXT.UI_067
              : m.state === "windup"
                ? TEXT.UI_068
                : m.state === "chase" || m.state === "alert"
                  ? TEXT.UI_069
                  : TEXT.UI_070;
        } else help = TEXT.UI_071 + d.food;
        if (distance > 4) help = TEXT.UI_072 + help;
      } else if (e.type === "animal") {
        kind = TEXT.UI_073 + distance + TEXT.UI_066;
        tone = "friendly";
        help = e.kind === "sheep" ? TEXT.UI_074 : TEXT.UI_075;
      } else {
        kind = TEXT.UI_076 + distance + TEXT.UI_066;
        tone = "secret";
        help =
          e.type === "station"
            ? TEXT.UI_077
            : e.type === "return"
              ? TEXT.UI_078
              : e.type === "bell"
                ? g.secret.bells & (1 << e.index)
                  ? TEXT.UI_079
                  : TEXT.UI_080
                : g.secret.claimed
                  ? TEXT.UI_081
                  : TEXT.UI_082;
      }
    }
    card.dataset.tone = tone;
    $("target-kind").textContent = kind;
    $("target-name").textContent = name;
    card.title = help;
    if (!e && block?.id >= 140 && block.id <= 144)
      help = this.input.prompt("place") + " · 开关门";
    else if (e?.type === "resident")
      help = this.input.prompt("place") + " · 聊天";
    else if (e?.type === "stele") help = this.input.prompt("place") + " · 挑战";
    else if (e?.type === "boss") help = Math.ceil(e.ref.hp) + " / " + e.ref.max;
    else if (e?.type === "creature")
      help =
        health !== null
          ? `${Math.ceil(e.ref.hp)} / ${CREATURES[e.kind].hp}`
          : TEXT.TARGET_FRIEND;
    else if (e?.type === "animal")
      help = byKind[e.kind]
        ? this.input.prompt("place") +
          " · " +
          (e.tamed
            ? e.following
              ? "原地等我"
              : "跟我走"
            : "喂食 " + (e.bonds || 0) + "/2")
        : g.generation?.version >= 4
          ? this.input.prompt("place") + " · " + careHint(g, e.ref)
          : TEXT.TARGET_FRIEND;
    else
      help =
        this.input?.prompt(block && !BLOCKS[block.id].use ? "dig" : "place") ||
        help;
    $("target-help").textContent = help;
    $("target-health").hidden = health === null;
    if (health !== null) {
      $("target-health-fill").style.width = health * 100 + "%";
      $("target-health-value").textContent =
        Math.ceil(e.ref.hp) + " / " + CREATURES[e.kind].hp;
    }
  },
  hud(settings) {
    const g = this.game,
      h = g.target,
      creative = g.mode === "creative";
    $("journal-hint").hidden = creative;
    $("flight-hint").hidden = !creative || g.player.flying || g.player.swimming;
    $("descend-hint").hidden = !creative || !g.player.flying;
    $("guide-label").textContent = creative
      ? TEXT.CREATIVE_LABEL
      : TEXT.ADVENTURE_LABEL;
    const hour = Math.floor(g.time * 24),
      minute = Math.floor(g.time * 1440) % 60;
    const label =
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
      `${label} ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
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
    const biomeLabel = $("biome-label");
    if (biomeLabel)
      biomeLabel.textContent = g.biome?.raised
        ? [
            g.biome.name,

            (g.biome.id === "cave"
              ? TEXT.UNDER + g.biome.depth
              : Math.round(g.biome.distance)) + TEXT.BLOCK_DISTANCE,
          ].join(" · ")
        : g.generation?.version >= 2
          ? g.biome?.name || "朝露原野"
          : "经典世界";
    if (g.biome?.name) biomeLabel.textContent = g.biome.name;
    const region = g.biome?.name;
    const banner = $("region-banner");
    if (g.biome && region !== this.region) {
      this.region = region;
      this.regionUntil = g.elapsed + 2;
      banner.textContent = g.biome.name;
    }
    banner.hidden = !(g.elapsed < this.regionUntil) || !!g.fight;
    $("map-heading").textContent = compass(g).split("　")[0];
    if (g.cart || g.mount)
      this.notices.condition(
        "transport",
        g.cart ? "矿车 · W 行驶 C 下车" : "骑行 · C 下马",
      );
    else this.notices.condition("transport", "");
    this.targetCard();
    adventureHUD(g, this.input);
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
    $("guide").hidden = !settings.guide || remaining <= 0;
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
