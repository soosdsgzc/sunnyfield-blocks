import { book } from "./campaign-book.js";
import { on } from "../game/campaign.js";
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

export const journalMethods = {
  giftMachine(q, p, status) {
    const box = document.createElement("div"),
      rolling = this.rewardReveal?.id === q.id;
    box.className =
      "gift-machine" +
      (rolling ? " rolling" : status === "claimed" ? " claimed" : "");
    const title = document.createElement("h4");
    title.textContent = TEXT.UI_008;
    const window = document.createElement("div");
    window.className = "gift-window";
    const icon = document.createElement("img");
    icon.id = "gift-roll-icon";
    icon.alt = "";
    const prize = p.prize >= 0 ? PRIZES[p.prize] : null;
    icon.src = this.visuals.icon(
      status === "claimed" && prize && !rolling ? prize[0] : 23,
    );
    const name = document.createElement("strong");
    name.textContent = rolling
      ? TEXT.UI_009
      : status === "claimed"
        ? prize
          ? `${ITEMS[prize[0]].name} × ${prize[1]}`
          : TEXT.UI_010
        : TEXT.UI_011;
    window.append(icon, name);
    const lever = document.createElement("button");
    lever.className = "lever";
    lever.id = "gift-lever";
    lever.setAttribute("aria-label", TEXT.UI_012);
    lever.disabled = status !== "complete" || !!this.rewardReveal;
    const rod = document.createElement("span");
    rod.className = "lever-rod";
    lever.append(rod);
    const note = document.createElement("small");
    note.textContent =
      status === "claimed"
        ? TEXT.UI_013 + (prize ? TEXT.UI_014 : "")
        : TEXT.UI_015;
    lever.onclick = () => {
      if (this.rewardReveal) return;
      this.rewardReveal = { id: q.id, elapsed: 0, frame: -1 };
      if (!this.game.claimQuest(q.id)) {
        this.rewardReveal = null;
        return;
      }
      this.actions.checkpoint();
      this.actions.save();
      this.journal();
    };
    box.append(title, window, lever, note);
    return box;
  },
  openJournal() {
    this.showTrials = on(this.game);
    this.trialIndex = null;
    this.bookMessage = "";
    this.questIndex = Math.max(
      0,
      QUESTS.findIndex((q) => !this.game.journey[q.id].claimed),
    );
    this.panel("journal");
    $("hud").hidden = true;
    this.journal();
  },
  journal() {
    if (book(this)) return;
    const progress = this.game.journey,
      list = $("quest-list");
    list.replaceChildren();
    $("journal-total").textContent =
      `${QUESTS.filter((q) => progress[q.id].claimed).length} / ${QUESTS.length} 枚印章`;
    QUESTS.forEach((q, i) => {
      const status = questStatus(progress, i),
        b = document.createElement("button");
      b.className = `quest-row ${status}${i === this.questIndex ? " active" : ""}`;
      const number = document.createElement("span");
      number.className = "quest-number";
      number.textContent =
        status === "claimed" ? "✓" : String(i + 1).padStart(2, "0");
      const text = document.createElement("span"),
        name = document.createElement("strong"),
        sub = document.createElement("small");
      name.textContent = q.title;
      sub.textContent =
        status === "claimed"
          ? TEXT.UI_020
          : status === "complete"
            ? TEXT.UI_021
            : status === "locked"
              ? TEXT.UI_022
              : `${q.chapter} · ${progress[q.id].count}/${q.need}`;
      text.append(name, sub);
      b.append(number, text);
      b.onclick = () => {
        this.questIndex = i;
        this.journal();
      };
      list.append(b);
    });
    const q = QUESTS[this.questIndex],
      p = progress[q.id],
      status = questStatus(progress, this.questIndex),
      detail = $("quest-detail");
    detail.replaceChildren();
    const chapter = document.createElement("span");
    chapter.className = "quest-kicker";
    chapter.textContent = `第 ${this.questIndex + 1} 页 · ${q.chapter}`;
    const title = document.createElement("h3");
    title.textContent = q.title;
    const text = document.createElement("p");
    text.textContent = formatCopy(q.text);
    const count = document.createElement("strong");
    count.textContent = `进度 ${p.count} / ${q.need}`;
    const track = document.createElement("span");
    track.className = "quest-track";
    const fill = document.createElement("i");
    fill.style.width = (p.count / q.need) * 100 + "%";
    track.append(fill);
    const label = document.createElement("p");
    label.className = "muted";
    label.textContent = TEXT.UI_023;
    const rewards = document.createElement("div");
    rewards.className = "quest-rewards";
    for (const [id, n] of q.rewards) {
      const item = document.createElement("span");
      item.className = "quest-reward";
      const icon = document.createElement("img");
      icon.src = this.visuals.icon(id);
      icon.alt = "";
      item.append(icon, document.createTextNode(`${ITEMS[id].name} × ${n}`));
      rewards.append(item);
    }
    detail.append(
      chapter,
      title,
      text,
      count,
      track,
      label,
      rewards,
      this.giftMachine(q, p, status),
    );
    const caption = document.createElement("p");
    caption.className = "gift-caption";
    caption.textContent =
      status === "active"
        ? TEXT.UI_024
        : status === "locked"
          ? TEXT.UI_025
          : status === "complete"
            ? TEXT.UI_026
            : "";
    detail.append(caption);
    if (status === "claimed" && !this.rewardReveal) {
      const next = document.createElement("button");
      next.className = "btn primary gift-next";
      next.textContent =
        this.questIndex < QUESTS.length - 1 ? TEXT.UI_027 : TEXT.UI_028;
      next.onclick = () => {
        if (this.questIndex < QUESTS.length - 1) {
          this.questIndex++;
          this.journal();
        } else this.actions.closeJournal();
      };
      detail.append(next);
    }
  },
};
