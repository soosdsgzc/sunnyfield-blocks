import { stock } from "../game/cooperative.js";
import { people, deal, order } from "../game/town.js";
import { ITEMS, countItems } from "../data/index.js";
import { $ } from "./dom.js";
function face(i) {
  const d = people[i],
    c = d.color;
  return `<svg width="80" height="80" viewBox="0 0 20 20" shape-rendering="crispEdges" aria-hidden="true">
 <rect x="3" y="16" width="14" height="4" fill="${c}"/><rect x="7" y="17" width="6" height="3" fill="#fff2ce"/>
 <rect x="3" y="6" width="14" height="10" fill="#613f36"/><rect x="4" y="8" width="12" height="8" fill="${["#ffcd91", "#cd8a58", "#ffdfb9"][i]}"/>
 <path fill="#453538" d="M6 10h2v2H6zm6 0h2v2h-2zm-3 3h2v1H9z"/><path fill="#ef8467" d="M5 12h2v1H5zm8 0h2v1h-2z"/>
 <path fill="${i ? "#fffde5" : "#ffc53b"}" d="${["M1 6h18v2H1zM4 2h12v4H4z", "M3 2h4V1h6v1h4v4h-1v2H4V6H3z", "M2 3h3v2h10V3h3v9h-2V8H4v4H2z"][i]}"/>
 <rect x="4" y="5" width="12" height="1" fill="${c}"/></svg>`;
}
export function openTown(ui, m = null, note = "") {
  const g = ui.game,
    t = g.town,
    i = m?.i ?? t.active,
    d = people[i],
    panel = $("town-panel"),
    can = g.mode !== "creative";
  ui.panel("town");
  const item = (id, n) =>
    `<span class="stall-item"><img data-item="${id}" alt=""><b>${ITEMS[id].name} × ${n}</b><small>拥有 ${countItems(g.slots, id)}</small></span>`;
  const btn = (key, label, ok = true) =>
    `<button data-deal="${key}" class="btn ${ok ? "primary" : ""}" ${ok && can ? "" : "disabled"}>${label}</button>`;
  let request = "";
  if (d) {
    const [title, id, n, coins] = order(g, i);
    request = `<div class="stall-quest"><b>${t.active === i ? "进行中" : "小镇委托"} · ${title}　✦ +${coins} 星币</b>
 <div class="stall-row">${item(id, n)}${!m ? "找" + d.name + "交付" : t.active === i ? btn("cancel", "放下") + btn("finish", "交付", countItems(g.slots, id) >= n) : t.active === null ? btn("accept", "接下委托") : "先去找" + people[t.active].name}</div></div>`;
  }
  panel.innerHTML = `<div class="window-head"><h2>${m ? g.village.name + " · 小铺" : "小镇生活"}</h2><strong>✦ ${g.campaign.coins} 星币　完成 ${t.done.reduce((a, b) => a + b, 0)} 份</strong><button class="close" id="town-close">${m ? "再见" : "返回"}</button></div>
 <div class="stall-body">
 ${
   m
     ? `<div class="stall-lead" style="background:${d.color}">${face(i)}<div><b>${d.name}　·　${d.role}</b><br>${d.line}</div></div>`
     : `<div class="stall-lead">${people.map((p, k) => face(k) + "<b>" + p.name + "<br>" + p.role + "</b>").join("")}</div>
 <p>早晨和午后去井边赶集，用${ui.input.prompt("place")}和村民聊天。上午芽芽在菜地，晚上大家回家睡觉。带两块蜜木原木就能找芽芽换星币。</p>
 <p>向芽芽买锄头和种子。在水边翻土、播种，等到成熟再收。萝卜、番茄、玉米各一份能合成彩虹田园碗，也可以卖给栗子。</p><p>手拿麦子引来羊或鸭。45 秒内喂两只同类，空地上会出现宝宝。喂鸭半分钟后收蛋，成年羊可以剪毛。每种最多养十只。</p>
 <button class="btn primary" id="town-pin">${t.pin ? "收起小镇路标" : "指路去小镇　➜"}</button>`
 }
 ${request}
 ${m && m.i === 1 ? '<div class="stall-row fresh-bread">' + item(110, 1) + "<b>本村特价 · 余 " + (stock(g)?.bread || 0) + "</b>" + btn("loaf", "买入　−1 星币", stock(g)?.bread > 0 && g.campaign.coins > 0) + "</div>" : ""}
 ${!m || m.i === 0 ? "<p>上午在村里时，芽芽会收割公共麦田，随手补种。栗子用两份麦子烤一份特价面包。你种的庄稼归你收！</p>" : ""}
 ${m ? d.offers.map(([id, n, c], k) => `<div class="stall-row">${item(id, n)}${btn(k, (c > 0 ? "买入　−" : "卖出　+") + Math.abs(c) + " 星币", c > 0 ? g.campaign.coins >= c : countItems(g.slots, id) >= n)}</div>`).join("") : ""}
 <div class="stall-note" role="status">${!can ? "创造模式可以聊天，换到和平或生存就能交易啦。" : note || (m ? "买卖时，星币和背包会一起更新。" : "一次接一份委托，随时可以回到这里查看。")}</div></div>`;
  for (const img of panel.querySelectorAll("img[data-item]"))
    img.src = ui.visuals.icon(+img.dataset.item);
  $("town-close").onclick = () => (m ? ui.actions.resume() : ui.panel("pause"));
  if (!m)
    $("town-pin").onclick = () => {
      if (g.atlas) g.atlas.goal = null;
      t.pin = !t.pin;
      g.changed();
      g.emit("checkpoint");
      ui.actions.resume();
    };
  for (const b of panel.querySelectorAll("[data-deal]"))
    b.onclick = () => {
      const a = b.dataset.deal;
      openTown(ui, m, deal(g, m, /^\d+$/.test(a) ? Number(a) : a));
    };
}
