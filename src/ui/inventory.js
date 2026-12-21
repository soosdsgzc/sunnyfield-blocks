import { describeStack } from "./slot-tip.js";
import { sortChest } from "../game/inventory.js";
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

export const inventoryMethods = {
  slot(s, { key = "", selected = false, click = null, label = null } = {}) {
    const b = document.createElement("button");
    b.className = "slot" + (selected ? " selected" : "");
    b.type = "button";
    if (s) b.dataset.stack = describeStack(s);
    b.setAttribute(
      "aria-label",
      s
        ? [label, b.dataset.stack].filter(Boolean).join(" · ")
        : label || TEXT.UI_033,
    );
    if (s) {
      const img = document.createElement("img");
      img.src = this.visuals.icon(s.id);
      img.alt = "";
      b.append(img);
      if (s.n > 1) {
        const n = document.createElement("span");
        n.className = "slot-count";
        n.textContent = s.n;
        b.append(n);
      }
      if (ITEMS[s.id]?.durability) {
        const bar = document.createElement("span");
        bar.className = "durability";
        const fill = document.createElement("i");
        fill.style.width = (100 * s.dur) / ITEMS[s.id].durability + "%";
        if (s.dur < ITEMS[s.id].durability * 0.2)
          fill.style.background = "#ed816a";
        bar.append(fill);
        b.append(bar);
      }
    }
    if (key) {
      const k = document.createElement("span");
      k.className = "slot-key";
      k.textContent = key;
      b.append(k);
    }
    if (click) {
      b.addEventListener("click", (e) => click(e, false));
      b.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        click(e, true);
      });
    }
    return b;
  },
  openInventory({ kind = "hand", key = null } = {}) {
    this.closeInventory();
    this.kind = kind;
    this.key = key;
    this.width = kind === "craft" ? 3 : 2;
    this.craftSlots = Array(this.width * this.width).fill(null);
    this.query = "";
    const search = $("find-pack");
    search.value = "";
    search.placeholder =
      this.game.mode === "creative" ? "找背包物品" : "找物品或配方";
    search.oninput = () => {
      this.matchPack();
      this.recipes();
    };
    search.onkeydown = (e) => {
      if (e.key === "Enter") search.blur();
    };
    $("pack-sort").onclick = () => {
      if (this.cursor) {
        $("pack-count").textContent = TEXT.BAG_WAIT;
        return;
      }
      const bag = this.game.slots.slice(9);
      if (sortChest(bag)) {
        this.game.slots.splice(9, bag.length, ...bag);
        this.game.changed();
        this.game.emit("checkpoint");
        this.game.audio.sound("place", 11);
        this.refreshInventory();
        if (!search.value) $("pack-count").textContent = TEXT.BAG_DONE;
      }
    };
    this.recipeIndex = 0;
    this.panel("inventory");
    $("hud").hidden = true;
    $("inventory-title").textContent =
      this.game.mode === "creative" && kind === "hand"
        ? TEXT.UI_035
        : {
            hand: TEXT.UI_036,
            craft: TEXT.UI_037,
            chest: TEXT.UI_038,
            furnace: TEXT.UI_039,
          }[kind];
    this.refreshInventory();
  },
  closeInventory() {
    if (this.cursor) {
      this.game.give(this.cursor.id, this.cursor.n, null, this.cursor.dur);
      this.cursor = null;
    }
    for (const s of this.craftSlots)
      if (s) this.game.give(s.id, s.n, null, s.dur);
    this.craftSlots.fill(null);
    this.cursorView();
  },
  cursorView() {
    const c = $("cursor-item");
    c.hidden = !this.cursor;
    c.replaceChildren();
    if (this.cursor) {
      const img = document.createElement("img");
      img.src = this.visuals.icon(this.cursor.id);
      const n = document.createElement("span");
      n.textContent = this.cursor.n;
      c.append(img, n);
    }
  },
  transfer(slots, index) {
    const src = slots[index];
    if (!src) return;
    let dest = this.game.slots,
      indices = null;
    if (slots === this.game.slots) {
      if (this.kind === "chest") dest = this.game.entities[this.key].slots;
      else if (this.kind === "furnace") {
        const e = this.game.entities[this.key],
          field = FUELS[src.id] && !SMELT[src.id] ? "fuel" : "input";
        if (
          (field === "fuel" && !FUELS[src.id]) ||
          (field === "input" && !SMELT[src.id])
        )
          return;
        const arr = [e[field]],
          left = addItems(arr, src.id, src.n, src.dur);
        e[field] = arr[0];
        src.n = left;
        if (!left) slots[index] = null;
        return;
      } else {
        indices =
          index < 9
            ? Array.from({ length: 27 }, (_, i) => i + 9)
            : Array.from({ length: 9 }, (_, i) => i);
        dest = indices.map((i) => this.game.slots[i]);
      }
    }
    const left = addItems(dest, src.id, src.n, src.dur);
    if (indices) indices.forEach((j, i) => (this.game.slots[j] = dest[i]));
    src.n = left;
    if (!left) slots[index] = null;
  },
  clickSlot(
    slots,
    index,
    e,
    right = false,
    { readOnly = false, accept = null } = {},
  ) {
    const s = slots[index];
    if (
      right &&
      !this.cursor &&
      slots === this.game.slots &&
      ITEMS[s?.id]?.equipSlot
    ) {
      this.game.equipIndex(index);
      this.refreshInventory();
      return;
    }
    if (e.shiftKey && !this.cursor) {
      this.transfer(slots, index);
    } else if (!this.cursor) {
      if (s) {
        if (right && s.n > 1) {
          const n = Math.ceil(s.n / 2);
          this.cursor = { ...s, n };
          s.n -= n;
        } else {
          this.cursor = s;
          slots[index] = null;
        }
      }
    } else if (!readOnly) {
      if (accept && !accept(this.cursor.id)) {
        this.toast(TEXT.UI_040);
        return;
      }
      if (!s) {
        const n = right ? 1 : this.cursor.n;
        slots[index] = { ...this.cursor, n };
        this.cursor.n -= n;
      } else if (s.id === this.cursor.id && s.n < ITEMS[s.id].stack) {
        const n = Math.min(right ? 1 : this.cursor.n, ITEMS[s.id].stack - s.n);
        s.n += n;
        this.cursor.n -= n;
      } else if (!right) {
        slots[index] = this.cursor;
        this.cursor = s;
      }
    }
    if (this.cursor?.n <= 0) this.cursor = null;
    this.cursorView();
    this.game.changed();
    this.refreshInventory();
  },
  grid(target, slots, indices, keyLabels = false, opts = {}) {
    target.replaceChildren();
    for (const i of indices)
      target.append(
        this.slot(slots[i], {
          key: keyLabels ? String(i + 1) : "",
          selected: slots === this.game.slots && i === this.game.selected,
          click: (e, r) => this.clickSlot(slots, i, e, r, opts),
        }),
      );
  },
  matchPack() {
    const q = $("find-pack").value.trim();
    let total = 0;
    for (const [name, offset] of [
      ["backpack-grid", 9],
      ["inventory-hotbar", 0],
    ]) {
      Array.from($(name).children).forEach((el, i) => {
        const s = this.game.slots[i + offset],
          ok = !!(s && q && ITEMS[s.id].name.includes(q));
        el.classList.toggle("pack-found", ok);
        el.classList.toggle("pack-muted", !!q && !ok);
        if (ok) total += s.n;
      });
    }
    $("pack-count").textContent = q ? "共 " + total + " 个" : "";
  },
  refreshInventory() {
    if ($("inventory-panel").hidden) return;
    this.equipmentView();
    const station = $("station");
    station.replaceChildren();
    $("tidy").hidden = this.kind !== "chest";
    if (this.kind === "chest") {
      const e = this.game.entities[this.key];
      if (!e) return;
      $("tidy").onclick = () => {
        if (sortChest(e.slots)) {
          this.game.changed();
          this.game.emit("checkpoint");
          this.game.audio.sound("place", 11);
          this.refreshInventory();
        }
      };
      const g = document.createElement("div");
      g.className = "slots-grid";
      this.grid(
        g,
        e.slots,
        Array.from({ length: 27 }, (_, i) => i),
      );
      station.append(g);
    } else if (this.kind === "furnace") this.furnaceStation(station);
    else if (this.game.mode === "creative") this.catalog(station);
    else this.craftStation(station);
    this.grid(
      $("backpack-grid"),
      this.game.slots,
      Array.from({ length: 27 }, (_, i) => i + 9),
    );
    this.grid(
      $("inventory-hotbar"),
      this.game.slots,
      Array.from({ length: 9 }, (_, i) => i),
      true,
    );
    this.matchPack();
    this.recipes();
    this.hotbar();
  },
  craftStation(station) {
    const row = document.createElement("div");
    row.className = "craft-workspace";
    const grid = document.createElement("div");
    grid.className = "craft-grid";
    grid.style.setProperty("--cols", this.width);
    this.grid(
      grid,
      this.craftSlots,
      Array.from({ length: this.width * this.width }, (_, i) => i),
    );
    const arrow = document.createElement("span");
    arrow.className = "craft-arrow";
    arrow.textContent = "→";
    const result = document.createElement("div");
    result.className = "craft-result";
    const r = matchRecipe(this.craftSlots, this.width);
    result.append(
      this.slot(r ? stack(r.out, r.count) : null, {
        label: r ? `制作 ${r.name}` : TEXT.UI_041,
        click: () => {
          if (!r) return;
          const copy = this.game.slots.map((s) => (s ? { ...s } : null));
          if (addItems(copy, r.out, r.count)) {
            this.toast(TEXT.UI_042);
            return;
          }
          this.game.slots.splice(0, 36, ...copy);
          for (let i = 0; i < this.craftSlots.length; i++)
            if (this.craftSlots[i] && --this.craftSlots[i].n === 0)
              this.craftSlots[i] = null;
          this.game.stats.crafted++;
          this.game.record("craft", r.out, r.count);
          this.game.guide = Math.max(3, this.game.guide);
          this.game.audio.sound("craft");
          this.game.changed();
          this.refreshInventory();
        },
      }),
    );
    row.append(grid, arrow, result);
    station.append(row);
    const p = document.createElement("p");
    p.className = "station-description";
    p.textContent = this.width === 2 ? TEXT.UI_043 : TEXT.UI_044;
    station.append(p);
  },
  furnaceStation(station) {
    const e = this.game.entities[this.key];
    if (!e) return;
    const wrap = document.createElement("div");
    wrap.className = "furnace-wrap";
    const left = document.createElement("div");
    left.className = "furnace-input";
    const field = (name, label, readOnly = false) => {
      const arr = [e[name]],
        btn = this.slot(arr[0], {
          label,
          click: (ev, right) => {
            this.clickSlot(arr, 0, ev, right, {
              readOnly,
              accept: name === "fuel" ? (id) => !!FUELS[id] : null,
            });
            e[name] = arr[0];
            this.game.changed();
            this.refreshInventory();
          },
        });
      return btn;
    };
    left.append(field("input", TEXT.UI_045), field("fuel", TEXT.UI_046));
    const mid = document.createElement("div");
    mid.innerHTML =
      '<div class="furnace-progress"><i id="furnace-progress"></i></div><div class="furnace-caption" id="furnace-caption"></div>';
    wrap.append(left, mid, field("output", TEXT.UI_047, true));
    station.append(wrap);
    const p = document.createElement("p");
    p.className = "station-description";
    p.textContent = TEXT.UI_048;
    station.append(p);
    this.progress();
  },
  progress() {
    if (this.kind !== "furnace" || $("inventory-panel").hidden) return;
    const e = this.game.entities[this.key];
    if (!e) return;
    const fill = $("furnace-progress"),
      caption = $("furnace-caption");
    if (fill)
      fill.style.width = Math.min(100, ((e.progress || 0) / 5) * 100) + "%";
    if (caption)
      caption.textContent =
        e.burn > 0 ? TEXT.UI_049 : !e.input ? TEXT.UI_050 : TEXT.UI_051;
  },
  catalog(station) {
    const header = document.createElement("div");
    header.className = "creative-header";
    const search = document.createElement("input");
    search.className = "search";
    search.placeholder = TEXT.UI_052;
    search.value = this.query;
    const tip = document.createElement("span");
    tip.className = "muted";
    tip.style.whiteSpace = "nowrap";
    tip.textContent = TEXT.UI_053;
    header.append(search, tip);
    const grid = document.createElement("div");
    grid.className = "catalog";
    const draw = () => {
      grid.replaceChildren();
      for (const it of Object.values(ITEMS).filter(
        (i) => !i.hidden && i.name.includes(this.query),
      ))
        grid.append(
          this.slot(stack(it.id, it.stack), {
            click: () => {
              this.game.slots[this.game.selected] = stack(it.id, it.stack);
              this.game.changed();
              this.refreshInventory();
            },
          }),
        );
    };
    search.oninput = () => {
      this.query = search.value;
      draw();
    };
    station.append(header, grid);
    draw();
  },
  recipes() {
    const side = $("recipes");
    side.replaceChildren();
    const title = document.createElement("h3");
    title.textContent =
      this.game.mode === "creative" ? TEXT.UI_054 : TEXT.UI_055;
    side.append(title);
    if (this.game.mode === "creative") {
      const p = document.createElement("p");
      p.className = "muted";
      p.innerHTML = TEXT.UI_056;
      side.append(p);
      return;
    }
    const term = $("find-pack").value.trim(),
      bench = this.kind === "craft",
      valid = RECIPES.map((r, i) => ({ ...r, i })).filter(
        (r) =>
          (bench || r.station === "hand") &&
          (!term ||
            r.name.includes(term) ||
            ITEMS[r.out]?.name.includes(term)) &&
          (r.out < 270 || this.game.generation.version >= 4),
      );
    let chosen = valid.find((r) => r.i === this.recipeIndex) || valid[0];
    if (!chosen) {
      side.append(TEXT.BAG_EMPTY + "匹配的配方");
      return;
    }
    const detail = document.createElement("div");
    detail.className = "recipe-detail";
    const name = document.createElement("strong");
    name.textContent = `${chosen.name} × ${chosen.count}`;
    const req = document.createElement("p");
    for (const [id, n] of Object.entries(chosen.need)) {
      const line = document.createElement("span");
      line.textContent = `${+id === 11 ? TEXT.UI_057 : ITEMS[id].name}　${countIngredient(this.game.slots, +id)} / ${n}`;
      line.style.display = "block";
      line.style.color =
        countIngredient(this.game.slots, +id) >= n ? "#688b49" : "#ac8067";
      req.append(line);
    }
    const make = document.createElement("button");
    make.className = "btn small primary wide";
    make.textContent = TEXT.UI_058;
    make.disabled = !canCraft(this.game.slots, chosen, bench);
    make.onclick = () => {
      this.game.craftRecipe(chosen, bench);
      this.refreshInventory();
    };
    detail.append(name, req, make);
    side.append(detail);
    if (!bench) {
      const p = document.createElement("p");
      p.className = "muted";
      p.style.fontSize = "16px";
      p.textContent = TEXT.UI_059;
      side.append(p);
    }
    for (const r of valid) {
      const b = document.createElement("button");
      b.className =
        "recipe-row" +
        (canCraft(this.game.slots, r, bench) ? " available" : "") +
        (r.i === chosen.i ? " selected" : "");
      const img = document.createElement("img");
      img.src = this.visuals.icon(r.out);
      const text = document.createElement("span");
      text.textContent = r.name;
      const sub = document.createElement("small");
      sub.textContent = `制作 ${r.count} 件`;
      text.append(sub);
      b.append(img, text);
      b.onclick = () => {
        this.recipeIndex = r.i;
        this.recipes();
      };
      side.append(b);
    }
  },
  equipmentView() {
    const target = $("equipment-slots");
    target.replaceChildren();
    for (const [key, name] of EQUIPMENT_SLOTS) {
      const wrap = document.createElement("div");
      wrap.className = "equipment-cell";
      const s = this.game.equipment[key],
        button = this.slot(s, {
          label: name + " · " + (ITEMS[s?.id]?.name || TEXT.UI_060),
          click: () => {
            if (this.cursor) {
              if (ITEMS[this.cursor.id]?.equipSlot !== key) {
                this.toast(TEXT.UI_061 + name + TEXT.UI_062);
                return;
              }
              const old = this.game.equipment[key];
              this.game.equipment[key] = this.cursor;
              this.cursor = old;
              this.game.changed();
              this.game.audio.sound("equip");
              this.cursorView();
            } else this.game.unequip(key);
            this.refreshInventory();
          },
        });
      const label = document.createElement("small");
      label.textContent = name;
      wrap.append(button, label);
      target.append(wrap);
    }
    const stats = equipmentStats(this.game.equipment);
    $("equipment-stats").textContent =
      `护甲 ${stats.defense} · 减伤 ${Math.round(stats.mitigation * 100)}% · 手持伤害 ${weaponDamage(ITEMS[this.game.current()?.id])}`;
  },
};
