import { inFront } from "../game/equipment.js";
import { inZone, behindCore, guardWindow } from "../game/trial-rules.js";
import { markers, locked, beginTrial } from "../game/challenges.js";
import { distance } from "../game/campaign.js";
import { $ } from "./dom.js";
import { on, craftJourney, trials, power, level } from "../game/campaign.js";
import { ARMORY, ITEMS } from "../data/items.js";
export function book(ui) {
  const g = ui.game,
    c = g.campaign,
    root = $("campaign-book"),
    active = on(g) && ui.showTrials;
  $("flip-book").hidden = !on(g);
  $("flip-book").textContent = active ? "日常手记" : "冒险手记";
  document.querySelector(".journal-layout").hidden = active;
  root.hidden = !active;
  if (!active) return false;
  const next = c.wins.indexOf(false),
    i = ui.trialIndex ?? (next < 0 ? 5 : next),
    b = trials[i],
    a = ARMORY[c.rank];
  $("journal-total").textContent =
    "星光之旅 · " + c.wins.filter(Boolean).length + " / 6";
  const button = (id, label) =>
    '<button data-trip="' + id + '">' + label + "</button>";

  root.innerHTML = `<div class="trip-head"><b>✦ 等级 ${level(g)}　战力 ${power(g)}</b><span>${level(g) === 30 ? "已满级" : "经验 " + (c.xp % 60) + " / 60"}　 星币 ${c.coins}　 经验之石 ${c.stones}</span></div>
 <div class="trip-pages"><nav>${trials.map((t) => '<button data-site="' + t.i + '" class="' + (t.i === i ? "chosen" : "") + '">' + (c.wins[t.i] ? "★" : t.i === next ? "➜" : "○") + "　" + t.region + "</button>").join("")}</nav>
 <article>${c.ending ? '<div class="secret-end">✦ 六星归家 · 隐藏结局<br>六点星光沿着来时的小路，飞回了你的窗前。小石灵轻轻一碰，家的灯就亮了。欢迎回来，晴野守护者！</div>' : ""}<strong>${b.name}</strong>　建议战力 ${b.power}<p>${b.tip}</p>
 <p>星图 ${c.wins
   .slice(0, 4)
   .map((w) => (w ? "★" : "☆"))
   .join(
     "",
   )}　信物 · ${b.reward}　${c.wins[i] ? "已收集" : i < 4 ? "＋星图碎片" : ""}</p>
 ${button("route", "指路去这里")} ${c.wins[4] && c.wins[i] ? button("hard", c.hard[i] ? "★ 困难再战" : "困难再战") : ""} ${!c.key && c.wins.slice(0, 4).every(Boolean) ? button("key", "合成石像钥匙") : ""}
 <hr><strong>行囊工坊</strong>　${c.rank ? ARMORY[c.rank - 1].name + "套装" : "先合成一块木板吧"}
 <p>${a ? "下一套 · " + a.name + "　需要 " + ITEMS[a.cost].name + " ×1" + (c.rank ? " 和 " + trials[c.rank === 5 ? 5 : c.rank - 1].reward : "（任意木板）") : "六套装备都已解锁"}</p>
 ${a ? button("kit", c.rank ? "升级剑甲" : "领剑甲、弓和盾") : ""} ${c.rank ? button("repair", "补齐装备") : ""} ${button("camp", "扎营 · 木板 1")} ${button("potion", "喝护盾药水 · 石 5")}
 ${c.wins[4] ? "<br>" + button("pet", c.pet ? "小石灵在家等" : "小石灵跟我走") + " " + button("cape", "穿守护披风") + " " + button("beacon", c.beacon ? "移动家园信标" : "用核心合成信标") : ""}
 <footer>${ui.bookMessage || "挖矿、合成、种田能升级。右键星碑开场，橙圈合拢时按 R 举盾，休息时按住左键。"}</footer>
 </article></div>`;
  root.querySelectorAll("[data-site]").forEach(
    (el) =>
      (el.onclick = () => {
        ui.trialIndex = Number(el.dataset.site);
        ui.bookMessage = "";
        ui.journal();
      }),
  );
  root.querySelectorAll("[data-trip]").forEach(
    (el) =>
      (el.onclick = () => {
        const cmd = el.dataset.trip;
        if (cmd === "hard") {
          const near = markers(g).find(
            (m) =>
              m.type === "stele" && m.i === i && distance(g.player.p, m) < 5,
          );
          if (!near) {
            ui.bookMessage = "走到这座星碑旁，再点困难再战。";
            ui.journal();
            return;
          }
          beginTrial(g, i, true);
          ui.actions.closeJournal();
          return;
        }
        if (cmd === "route") {
          if (g.atlas) g.atlas.goal = null;
          if (g.town) g.town.pin = false;
          g.trailIndex = b.site;
          g.changed();
          ui.actions.closeJournal();
          return;
        }
        ui.bookMessage = craftJourney(g, cmd);
        ui.journal();
      }),
  );
  return true;
}
export function adventureHUD(g, input) {
  const bar = $("boss-bar");
  let html = "";
  const note = $("trial-feedback"),
    f0 = g.fight,
    signal = f0?.feedback;
  note.hidden =
    !on(g) ||
    !signal ||
    g.elapsed - signal.t > (signal.kind === "hit" ? 0.32 : 0.64);
  if (!note.hidden && note.signal !== signal) {
    note.signal = signal;
    note.dataset.kind = signal.kind;
    note.textContent = {
      perfect: "✦ 完美举盾！",
      guard: "挡住了",
      safe: "躲开啦",
      back: "绕到背后",
      closed: "等它休息",
      tool: "选中剑或弓",
      gem: "用弓瞄准宝石",
      hit: "✦ −" + signal.value,
    }[signal.kind];
  }
  const active = on(g);
  $("quest-hud").classList.toggle("adventure", active);
  if (!active) {
    bar.hidden = true;
    return;
  }
  const c = g.campaign,
    i = c.wins.indexOf(false),
    f = g.fight;
  if (f) {
    const b = trials[f.i];
    const guard = input?.label("block") || "R",
      ready = f.left <= guardWindow(g);
    const text = f.air
      ? "用弓瞄准头顶金宝石"
      : f.state === "warn"
        ? f.name +
          " · " +
          (!inZone(f, g.player.p)
            ? "圈外安全"
            : g.blocking
              ? inFront(g.player, f)
                ? "稳稳举盾"
                : "转身面对它"
              : ready
                ? "现在按 " + guard + " 举盾！"
                : "离开橙圈或按 " + guard + " 举盾")
        : f.state === "cast"
          ? "准备反击"
          : f.state === "stun"
            ? f.i === 4 && f.phase === 1 && !behindCore(f, g.player.p)
              ? "绕到背后，点亮核心！"
              : g.blocking
                ? "松开 " + guard + "，按住左键"
                : "好机会！按住左键"
            : "留意脚下的光圈";
    html =
      "<b>" +
      (f.hard ? "困难 · " : "") +
      b.name +
      "　" +
      Math.ceil(f.hp) +
      " / " +
      f.max +
      '</b><div><i style="width:' +
      (f.hp / f.max) * 100 +
      '%"></i></div><span>' +
      text +
      "</span>";
    bar.dataset.state = f.state;
  } else {
    const e = markers(g).find((m) => distance(g.player.p, m) < 8);
    if (e) {
      const b = trials[e.i],
        m = c.memory[e.i];

      bar.dataset.state = "stone";
      html =
        "<b>" +
        b.name +
        " · 建议战力 " +
        b.power +
        "，你现在 " +
        power(g) +
        "</b><br>" +
        (locked(g, e.i) ||
          "右键星碑挑战" +
            (m?.until > Date.now()
              ? " · 剩余 " +
                m.hp +
                " 点，保留 " +
                Math.ceil((m.until - Date.now()) / 60000) +
                " 分钟"
              : "")) +
        (c.losses[e.i] >= 3 ? "<br>" + b.tip : "");
    }
  }
  const timer =
    f?.state === "warn" ? f.duration : f?.state === "stun" ? f.openFor : 0;
  if (timer) {
    const pct = Math.ceil((f.left / timer) * 100);
    bar.style.setProperty("--remaining", pct + "%");
  }
  bar.hidden = !html;
  if (html && bar._content !== html) {
    bar.innerHTML = html;
    bar._content = html;
  }
  $("quest-title").textContent =
    c.wins[4] && i === 5
      ? "守护者 · 探深渊"
      : i < 0
        ? "晴野守护者"
        : !c.rank
          ? "按 J 领装备"
          : i === 4 && !c.key
            ? "按 J 合成钥匙"
            : "去" + trials[i].region;
  $("quest-count").textContent = "战力 " + power(g);
  $("quest-fill").style.width = (c.xp / 1740) * 100 + "%";
  // Health already has its own gauge and must not appear again under the quest.
  $("quest-hint").textContent =
    level(g) + " 级" + (c.ward ? " · 盾 " + Math.ceil(c.ward) + "秒" : "");
}
