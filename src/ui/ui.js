import { character } from "./character.js";
import { slotTip } from "./slot-tip.js";
import { Notices } from "./notices.js";
import { openTown } from "./town.js";
import { difficulty } from "../game/campaign.js";
import { openFieldGuide } from "./field-guide.js";
import { hudMethods } from "./hud.js";
import { menusMethods } from "./menus.js";
import { inventoryMethods } from "./inventory.js";
import { journalMethods } from "./journal.js";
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
export { $ } from "./dom.js";
export class UI {
  constructor(game, visuals, actions) {
    this.game = game;
    this.visuals = visuals;
    this.actions = actions;
    this.kind = "hand";
    this.key = null;
    this.cursor = null;
    this.craftSlots = Array(4).fill(null);
    this.recipeIndex = 0;
    this.query = "";
    this.notices = new Notices($("toast"));
    this.hideTip = slotTip($("inventory-panel"), $("slot-tip"));
    this.worlds = [];
    this.newMode = "survival";
    this.appearance = normalizeAppearance({
      hairStyle: 0,
      hairColor: 0,
      partner: 0,
    });
    character(this);
    this.questIndex = 0;
    this.vitalKey = "";
    this.preview = null;
    this.helpReturn = "menu";
    this.mapType = "classic";
    this.rewardReveal = null;
    const bind = (id, fn) => $(id).addEventListener("click", fn);
    $("difficulty").onchange = () =>
      difficulty(this.game, $("difficulty").value);
    bind("flip-book", () => {
      this.showTrials = !this.showTrials;
      this.journal();
    });
    bind("close-discovery", () => actions.resume());
    bind("new-world", () => {
      if (!$("world-choices").hidden) $("scene-settings").click();
      this.panel("new");
    });
    bind("cancel-new", () => this.hide());
    bind("create-world", () =>
      actions.create(
        $("new-name").value.trim() || "小栗子",
        $("new-seed").value,
        this.newMode,
        this.appearance,
        this.mapType,
      ),
    );
    bind("continue", () => {
      if (this.worlds[0]) actions.load(this.worlds[0]);
    });
    document.querySelectorAll("[data-mode]").forEach(
      (b) =>
        (b.onclick = () => {
          this.newMode = b.dataset.mode;
          $("new-adventure-row").hidden = this.newMode !== "survival";
          document
            .querySelectorAll("[data-mode]")
            .forEach((x) => x.classList.toggle("active", x === b));
          $("mode-description").textContent = {
            survival: TEXT.UI_001,
            peaceful: TEXT.UI_002,
            creative: TEXT.UI_003,
          }[this.newMode];
        }),
    );
    bind("pets-open", actions.pets);
    bind("album-open", actions.album);
    bind("story-open", actions.story);
    bind("atlas-open", actions.atlas);
    bind("plans-open", actions.plans);
    bind("town-open", () => openTown(this));
    bind("field-open", () => openFieldGuide(this));
    bind("field-back", () => this.pause());
    bind("resume", () => actions.resume());
    bind("go-home", () => actions.home());
    $("play-mode").addEventListener("change", () =>
      actions.mode($("play-mode").value),
    );
    $("view-setting").addEventListener("change", () =>
      actions.view($("view-setting").value),
    );
    bind("save-now", () => actions.save(true));
    bind("export-world", () => actions.export());
    bind("to-menu", () => actions.menu());
    bind("close-inventory", () => actions.resume());
    bind("open-journal", () => actions.journal());
    bind("journal-pause", () => actions.journal());
    bind("close-journal", () => actions.closeJournal());
    bind("rest-home", () => actions.rest());
    bind("avatar-left", () => {
      if (this.preview) this.preview.angle += 0.6;
    });
    bind("avatar-right", () => {
      if (this.preview) this.preview.angle -= 0.6;
    });
    this.appearanceControls();
    this.mapControls();
    bind("import-menu", () => $("import-file").click());
    $("import-file").addEventListener("change", (e) => {
      if (e.target.files[0]) actions.import(e.target.files[0]);
      e.target.value = "";
    });
    bind("help-menu", () => {
      this.helpReturn = "menu";
      this.panel("help");
    });
    bind("help-pause", () => {
      this.helpReturn = "pause";
      this.panel("help");
    });
    bind("close-help", () => {
      if (this.helpReturn === "pause") this.panel("pause");
      else this.hide();
    });
    bind("quest-toggle", () => {
      const collapsed = $("quest-hud").classList.toggle("collapsed");
      $("quest-toggle").textContent = collapsed ? "+" : "−";
      $("quest-toggle").setAttribute("aria-expanded", String(!collapsed));
    });
    bind("guide-close", () => {
      actions.setting("guide", false);
      $("guide-enabled").checked = false;
    });
    for (const id of [
      "quality",
      "sfx",
      "ambient",
      "volume",
      "music",
      "sensitivity",
      "fov",
      "bob",
      "weather",
      "autoStep",
      "guide-enabled",
      "original-keys",
      "muted",
    ])
      $(id).addEventListener("input", () => {
        const el = $(id);
        actions.setting(
          { "guide-enabled": "guide", "original-keys": "ctrlSneak" }[id] || id,
          el.type === "checkbox"
            ? el.checked
            : el.tagName === "SELECT"
              ? el.value
              : +el.value,
        );
        this.settingsLabels();
      });
    document.addEventListener("mousemove", (e) => {
      const c = $("cursor-item");
      c.style.left = e.clientX + "px";
      c.style.top = e.clientY + "px";
    });
    $("overlay").addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      e.preventDefault();
      e.stopPropagation();
      const nodes = [
        ...$("overlay").querySelectorAll(
          "button:not(:disabled),input:not([hidden]),select",
        ),
      ].filter((el) => el.getClientRects().length);
      if (!nodes.length) return;
      const i = nodes.indexOf(document.activeElement);
      nodes[(i + (e.shiftKey ? -1 : 1) + nodes.length) % nodes.length].focus();
    });
    $("inventory-panel").addEventListener("contextmenu", (e) =>
      e.preventDefault(),
    );
  }

  animate(dt) {
    if (!$("new-panel").hidden && !$("overlay").hidden)
      this.preview?.render(dt);
    const r = this.rewardReveal;
    if (!r) return;
    if ($("journal-panel").hidden || $("overlay").hidden) {
      this.rewardReveal = null;
      return;
    }
    r.elapsed += dt;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (r.elapsed > 1.25 || reduced) {
      this.rewardReveal = null;
      this.game.audio.sound("reward");
      this.journal();
      this.actions.save();
      return;
    }
    const frame = Math.floor(r.elapsed / 0.12);
    if (frame !== r.frame) {
      r.frame = frame;
      const icon = $("gift-roll-icon");
      if (icon) icon.src = this.visuals.icon(PRIZES[frame % PRIZES.length][0]);
      if (frame % 2 === 0) this.game.audio.sound("rattle");
    }
  }
}

Object.assign(
  UI.prototype,
  hudMethods,
  menusMethods,
  inventoryMethods,
  journalMethods,
);
