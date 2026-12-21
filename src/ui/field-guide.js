import { destination } from "../game/atlas.js";
import { townGoal } from "../game/town.js";
import { TRAIL } from "../data/expedition.js";
import { BIOMES } from "../world/biomes.js";
import { ITEMS } from "../data/items.js";
import { TEXT } from "./text.js";
import { $ } from "./dom.js";

function make(tag, className, text = "") {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
}
// The first descent has three turns, unlike a surface landmark.
// Advance the arrow using the current position, including after reloading underground.
export function route(g) {
  const town = destination(g) || townGoal(g);
  const goal =
    town ||
    g.world.sites?.[
      g.trailIndex === 5 && g.player.p.y < (g.world.sites?.[5]?.y || 120) - 3
        ? 3
        : g.trailIndex
    ];
  if (!goal) return "";
  const p = g.player.p;
  let { x, z, name } = goal;
  if (g.trailIndex === 5 && goal.index === 3) {
    name = "右键蓝色星台";
    z += 2;
  }
  if (goal.index === 4) {
    if (p.y > 69 && (Math.abs(p.z + 95.5) > 3 || p.x > 34)) {
      x = 32;
      z = -96;
      name = TEXT.START_CAVE;
    } else if (p.y > 8 || p.x > -95) {
      x = -96;
      z = -96;
      name = "沿阶向西";
    }
  }
  const dx = x + 0.5 - p.x,
    dz = z + 0.5 - p.z;
  const a =
    Math.atan2(-dx, -dz) - g.player.yaw - (g.view === "front" ? Math.PI : 0);
  const distance = Math.round(Math.hypot(dx, dz));
  const turn = ["↑", "↖", "←", "↙", "↓", "↘", "→", "↗"][
    ((Math.round((a * 4) / Math.PI) % 8) + 8) % 8
  ];
  return distance <= (name === "沿阶向西" ? 0 : 3)
    ? name + " · 已到达"
    : turn + " " + name + " " + distance + "格";
}
function portrait(d) {
  const head = make("canvas", "friend-portrait");
  head.width = head.height = 32;
  const c = head.getContext("2d");
  const r = (color, x, y, w, h) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  r("#25494223", 6, 27, 20, 3);
  for (const x of [0, 1]) {
    c.save();
    if (x) {
      c.translate(32, 0);
      c.scale(-1, 1);
    }
    if (d.index === 0) {
      r(d.fur, 7, 1, 6, 14);
      r("#ee948a", 9, 3, 2, 8);
    }
    if (d.index === 1) {
      for (let j = 0; j < 8; j++) r(d.accent, 4, j + 4, j + 1, 1);
      r(d.fur, 5, 8, 2, 5);
    }
    if (d.index === 2) {
      r("#f89c51", 11, 4, 4, 8);
      r(d.accent, 2, 17, 6, 7);
    }
    if (d.index === 3) {
      r("#b57943", 10, 2, 3, 11);
      r("#e2a95c", 6, 6, 6, 3);
      r(d.accent, 2, 11, 7, 4);
    }
    if (d.index === 4) {
      r("#ffc561", 7, 3, 3, 11);
      r("#ffe396", 8, 2, 2, 6);
      r(d.accent, 1, 13, 5, 8);
    }
    c.restore();
  }
  r(d.fur, 5, 10, 22, 17);
  r(d.fur, 4, 13, 24, 11);
  r("#fffbea", 11, 20, 10, 6);
  for (const x of [8, 21]) {
    r("#253848", x, 15, 3, 5);
    r("#fff", x, 15, 1, 2);
    r("#ff9483", x === 8 ? 6 : 22, 21, 4, 2);
  }
  r(d.index === 2 ? "#ffc151" : "#38414a", 14, 20, 4, d.index === 2 ? 4 : 2);
  return head;
}
export function openFieldGuide(ui) {
  const g = ui.game,
    p = g.player.p;
  ui.panel("field");
  const list = $("field-list");
  list.replaceChildren();
  const sites = g.world.sites || [];
  for (const d of TRAIL) {
    const site = sites[d.index];
    if (!site) continue;
    const pet = g.animals.find((a) => a.kind === d.kind && a.tamed);
    const row = make("div", "trail-row");
    row.style.setProperty("--ink", d.accent);
    const area = make("div", "trail-area");
    area.append(
      make("strong", "", BIOMES[d.region].name),
      make("span", "", site.name),
    );
    const ore = make("img", "trail-ore");
    ore.src = ui.visuals.icon(d.ore);
    ore.alt = ITEMS[d.ore].name;
    const gear = make("div", "trail-gear");
    gear.append(
      make("strong", "", ITEMS[d.ore].name),
      make("span", "", ITEMS[d.requires].name + "可挖"),
    );
    const friend = make("div", "trail-friend");
    friend.append(make("strong", "", d.friend));
    if (pet) {
      const call = make(
        "button",
        "call-friend",
        pet.following ? "原地等候" : "召回身边",
      );
      call.onclick = () => {
        pet.following = !pet.following;
        g.changed();
        openFieldGuide(ui);
      };
      friend.append(call);
    } else friend.append(make("span", "", "尚未结伴"));
    const active = g.trailIndex === d.index;
    const pin = make(
      "button",
      "btn small" + (active ? "" : " primary"),
      active ? "取消引路" : "带我去",
    );
    pin.dataset.pin = d.index;
    pin.onclick = () => {
      if (g.atlas) g.atlas.goal = null;
      if (g.town) g.town.pin = false;
      g.trailIndex = active ? null : d.index;
      g.changed();
      ui.actions.resume();
    };
    const dist = Math.round(Math.hypot(site.x + 0.5 - p.x, site.z + 0.5 - p.z));
    row.append(
      portrait(d),
      friend,
      area,
      ore,
      gear,
      make("span", "trail-distance", d.index === 4 ? "经双晶柱" : dist + " 格"),
      pin,
    );
    list.append(row);
  }
}
