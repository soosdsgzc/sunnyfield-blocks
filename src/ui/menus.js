import { renderChoices } from "./character.js";
import { on } from "../game/campaign.js";
import { TEXT } from "./text.js";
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

export const menusMethods = {
  panel(name) {
    this.notices.setPanel(name);
    $("overlay").hidden = false;
    for (const n of [
      "new",
      "pause",
      "field",
      "inventory",
      "help",
      "journal",
      "town",
      "pets",
      "story",
      "album",
      "atlas",
      "plans",
      "rest",
      "discovery",
    ])
      $(n + "-panel").hidden = n !== name;
    if (name === "help") {
      const creative =
        this.helpReturn === "pause" && this.game.mode === "creative";
      for (const row of $("help-panel").querySelectorAll(
        "[data-adventure-help]",
      ))
        row.hidden = creative;
    }
    if (name === "rest") {
      $("rest-home").textContent = on(this.game)
        ? "去最近的营火或床 →"
        : "回家休息 →";
      $("rest-note").textContent = on(this.game)
        ? "再试一次吧！星碑会记住进度 " +
          (this.game.campaign.difficulty === "gentle" ? "30" : "5") +
          " 分钟。"
        : "回家后补充一些食物，再出发。";
    }
    if (name === "pause") {
      $("difficulty-row").hidden =
        this.game.mode !== "survival" || this.game.generation?.version !== 4;
      $("difficulty").value = this.game.campaign.difficulty;
      $("town-open").hidden = $("field-open").hidden =
        this.game.generation.version < 4;
      $("play-mode").value = this.game.mode;
      $("view-setting").value = this.game.view;
    }
    if (name === "new") {
      if (!this.preview) this.preview = new AvatarPreview($("avatar-preview"));
      this.preview.setAppearance(this.appearance);
      $("new-name").focus();
    } else if (name === "help") {
      const panel = $("help-panel");
      panel.tabIndex = -1;
      panel.focus({ preventScroll: true });
      panel.scrollTop = 0;
    } else
      $(name + "-panel")
        .querySelector("button:not(:disabled),input,select")
        ?.focus();
  },
  appearanceControls() {
    renderChoices(this);
    const outfits = $("outfit-options");
    outfits.replaceChildren();
    for (const o of OUTFITS) {
      const b = document.createElement("button");
      b.className = o.id === this.appearance.outfit ? "active" : "";
      b.setAttribute("aria-label", o.name);
      b.setAttribute("aria-pressed", String(o.id === this.appearance.outfit));
      const icon = document.createElement("i");
      icon.style.background = o.shirt;
      b.append(
        icon,
        document.createTextNode(
          o.name
            .replace(TEXT.UI_004, "")
            .replace(TEXT.UI_005, "")
            .replace(TEXT.UI_006, ""),
        ),
      );
      b.onclick = () => {
        this.appearance.outfit = o.id;
        this.appearanceControls();
      };
      outfits.append(b);
    }
    const skin = $("skin-options");
    skin.replaceChildren();
    SKIN_TONES.forEach((c, i) => {
      const b = document.createElement("button");
      b.style.background = c;
      b.className = i === this.appearance.skin ? "active" : "";
      b.setAttribute("aria-label", TEXT.UI_007 + (i + 1));
      b.setAttribute("aria-pressed", String(i === this.appearance.skin));
      b.onclick = () => {
        this.appearance.skin = i;
        this.appearanceControls();
      };
      skin.append(b);
    });
    $("outfit-name").textContent = OUTFITS.find(
      (o) => o.id === this.appearance.outfit,
    ).name;
    this.preview?.setAppearance(this.appearance);
  },
  mapControls() {
    const list = $("map-options");
    list.replaceChildren();
    for (const m of MAP_TYPES) {
      const b = document.createElement("button");
      b.className = "map-option" + (m.id === this.mapType ? " active" : "");
      b.dataset.map = m.id;
      b.setAttribute("aria-pressed", String(m.id === this.mapType));
      const canvas = document.createElement("canvas");
      canvas.width = 80;
      canvas.height = 40;
      canvas.setAttribute("aria-hidden", "true");
      const ctx = canvas.getContext("2d");
      for (let z = 0; z < 40; z++)
        for (let x = 0; x < 80; x++) {
          const h = groundHeight(x * 1.8 - 72, z * 2.4 - 40, 240812, m.id, 2);
          ctx.fillStyle =
            h < 15
              ? "#49bfd0"
              : h < 17
                ? "#e8d59f"
                : m.id === "highlands" && h >= 30
                  ? "#9fa8b0"
                  : h > 23
                    ? "#68964f"
                    : "#83bd55";
          ctx.fillRect(x, z, 1, 1);
        }
      const label = document.createElement("strong");
      label.textContent = m.name;
      b.append(canvas, label);
      b.onclick = () => {
        this.mapType = m.id;
        this.mapControls();
      };
      list.append(b);
    }
    $("map-description").textContent = MAP_TYPES.find(
      (m) => m.id === this.mapType,
    ).description;
  },
  hide() {
    this.hideTip();
    this.closeInventory();
    $("overlay").hidden = true;
    this.notices.setPanel(null);
  },
  loading(show, progress = 0, text = "") {
    $("loading").hidden = !show;
    $("loading-progress").style.width = Math.min(100, progress * 100) + "%";
    if (text) $("loading-text").textContent = text;
  },
  menu() {
    document.body.append($("toast"));
    this.hide();
    $("menu").hidden = false;
    $("hud").hidden = true;
  },
  play() {
    $("hud-notices").append($("toast"));
    this.hide();
    $("menu").hidden = true;
    $("hud").hidden = false;
    $("world-name").textContent = this.game.name;
    this.hotbar();
  },
  pause() {
    this.hideTip();
    this.closeInventory();
    this.panel("pause");
    const hint = $("cave-hint"),
      p = this.game.player.p;
    hint.hidden = !this.game.lift;
    if (!hint.hidden) {
      const x = 32 - Math.floor(p.x),
        z = -96 - Math.floor(p.z);
      const dirs = [
        x && TEXT.COMPASS[x > 0 ? 6 : 2] + Math.abs(x) + TEXT.BLOCK_DISTANCE,
        z && TEXT.COMPASS[z > 0 ? 4 : 0] + Math.abs(z) + TEXT.BLOCK_DISTANCE,
      ].filter(Boolean);
      hint.textContent =
        TEXT.START_CAVE + " · " + (dirs.join("，") || TEXT.AT_CAVE);
    }
    $("journal-pause").hidden = this.game.mode === "creative";
    $("hud").hidden = true;
  },
  settings(values) {
    const ids = { guide: "guide-enabled", ctrlSneak: "original-keys" };
    for (const [k, v] of Object.entries(values)) {
      const el = $(ids[k] || k);
      if (!el) continue;
      if (el.type === "checkbox") el.checked = !!v;
      else el.value = v;
    }
    this.settingsLabels();
  },
  settingsLabels() {
    for (const id of [
      "sfx",
      "ambient",
      "volume",
      "music",
      "sensitivity",
      "fov",
    ])
      $(id + "-value").textContent =
        $(id).value + (id === "fov" ? "°" : id === "sensitivity" ? "" : "%");
  },
  showWorlds(worlds) {
    this.worlds = worlds;
    $("continue").hidden = !worlds.length;
    $("new-world").classList.toggle("primary", !worlds.length);
    const rescue = $("rescue-list");
    rescue.replaceChildren();
    for (const { name, message, copy } of this.saveIssues || []) {
      if (copy && worlds.some((w) => w.id === copy.id)) continue;
      const box = document.createElement("div"),
        label = document.createElement("strong"),
        detail = document.createElement("div");
      label.textContent = name ? "「" + name + "」需要恢复" : "本地存档";
      detail.textContent = message;
      box.append(label, detail);
      if (copy) {
        const button = document.createElement("button");
        button.textContent = "打开副本，保留原档";
        button.className = "btn small";
        button.onclick = () => this.actions.load(copy);
        box.append(button);
      }
      rescue.append(box);
    }
    rescue.hidden = !rescue.childElementCount;
    rescue.parentElement.classList.toggle("has-recovery", !rescue.hidden);
    const list = $("world-list");
    list.replaceChildren();
    for (const save of worlds) {
      const b = document.createElement("button");
      b.className = "world-row";
      const text = document.createElement("span"),
        name = document.createElement("strong"),
        small = document.createElement("small");
      name.textContent = save.name || TEXT.UI_029;
      small.textContent = `${{ creative: TEXT.UI_030, peaceful: TEXT.UI_031, survival: TEXT.UI_032 }[save.mode] || TEXT.UI_031} · ${new Date(save.updated).toLocaleDateString("zh-CN")} · ${save.stats?.placed || 0} 次建造`;
      text.append(name, small);
      const arrow = document.createElement("span");
      arrow.textContent = "↗";
      b.append(text, arrow);
      b.onclick = () => this.actions.load(save);
      list.append(this.vault?.row(save, b) || b);
    }
    this.vault?.list(worlds, list);
  },
};
