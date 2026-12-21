import { byKind } from "../data/expedition.js";
import { level, ride, dismount, groom, sniff } from "../game/pets.js";
import { $ } from "./dom.js";
const regions = {
  meadow: "草原",
  mountain: "雪山",
  desert: "沙地",
  cave: "洞穴",
  jungle: "丛林",
};
export function openPets(ui, close) {
  const panel = $("pets-panel"),
    g = ui.game;
  ui.panel("pets");
  panel.innerHTML = `<header class="window-head"><h2>动物图鉴　·　我的伙伴</h2><button class="close">返回 Esc</button></header><div class="pet-body"><div id="species"></div><div id="pet-card"></div></div>`;
  panel.querySelector(".close").onclick = () => close(false);
  const species = [
    ...Object.values(byKind),
    { friend: "奶绒羊", kind: "sheep", fur: "#fffce4" },
    { friend: "金绒鸭", kind: "duck", fur: "#ffdc59" },
  ];
  function show(d, msg = "") {
    const a = g.animals.find((a) => a.kind === d.kind),
      owned = a?.tamed,
      pony = d.kind === "pony";
    $("species").innerHTML = species
      .map(
        (s) =>
          '<button class="btn small ' +
          (s === d ? "primary" : "") +
          '" data-species="' +
          s.kind +
          '">' +
          s.friend +
          (g.animals.some((a) => a.kind === s.kind && a.tamed) ? " ♥" : "") +
          "</button>",
      )
      .join("");
    $("species")
      .querySelectorAll("button")
      .forEach((b, i) => (b.onclick = () => show(species[i])));
    const pet = $("pet-card");
    pet.innerHTML = `<div class="pet-face" style="--fur:${d.fur};--ear:${d.accent || "#e59a44"}"><i></i><i></i></div>
 <h2>${d.friend}　·　${regions[d.region] || "牧场"}</h2>
 ${
   owned
     ? `<b>伙伴 ${level(a)} 级　♥ ${a.love || 0} / 16</b><progress max="16" value="${a.love || 0}"></progress>
 <div><input maxlength="10" id="nickname" placeholder="给伙伴起名"><button class="btn small" id="rename">保存名字</button></div>
 <div class="plan-line"><button class="btn small" id="groom">摸摸</button><button class="btn small" id="heel">${a.following ? "等一等" : "跟我走"}</button><button class="btn small" id="sniff">找宝箱</button>${pony ? '<button class="btn primary small" id="mount">' + (g.mount ? "下马" : "骑上小马") + "</button>" : ""}</div>
<div class="plan-line"><button class="btn small" id="play-pet">玩传球</button><button class="btn small" id="ribbon">换领结</button></div>
 <span>2 级跟紧你 · 3 级捡东西 · 4 级找矿 · 5 级金星。一起走路、喂食、玩耍都能升级。</span>`
     : d.region
       ? "在" +
         regions[d.region] +
         "拿着麦种、小麦、面包或苹果靠近它，右键喂两次。" +
         (pony ? "成为伙伴后按 P 骑马，按 C 下马。" : "")
       : d.kind === "sheep"
         ? "拿剪刀右键收绒毛。给两只成年羊喂麦子，等小羊出生。"
         : "喂麦子，半分钟后右键收蛋。两只鸭子吃饱还会有小宝宝。"
 }
 <b role="status"></b>`;
    pet.querySelector("[role=status]").textContent = msg;
    if (!owned) return;
    const face = pet.querySelector(".pet-face");
    const bow = document.createElement("b");
    bow.textContent = "◀◆▶";
    bow.style.cssText =
      "position:absolute;bottom:-5px;left:50%;transform:translateX(-50%);font-size:18px;color:" +
      ["#dc4432", "#218cce", "#158957", "#9451d1", "#ffb624"][a.ribbon || 0];
    face.append(bow);
    $("ribbon").onclick = () => {
      a.ribbon = ((a.ribbon || 0) + 1) % (g.album?.wins[3] ? 5 : 4);
      g.emit("checkpoint");
      show(
        d,
        ["番茄红", "晴空蓝", "薄荷绿", "葡萄紫", "蜜金"][a.ribbon] + "领结",
      );
    };
    $("play-pet").onclick = () => {
      const msg = groom(g, a);
      if (msg?.startsWith("好开心")) a.ball = g.elapsed + 5;
      show(d, msg);
    };
    $("nickname").value = a.nickname || "";
    $("rename").onclick = () => {
      a.nickname = $("nickname").value.trim().slice(0, 10);
      g.changed();
      g.emit("checkpoint");
      show(d, "名字保存好了");
    };
    $("groom").onclick = () => show(d, groom(g, a));
    $("heel").onclick = () => {
      if (a === g.mount) dismount(g);
      a.following = !a.following;
      g.changed();
      show(d);
    };
    $("sniff").onclick = () => {
      const why = sniff(g, a);
      if (why) show(d, why);
      else close(true);
    };
    if (pony)
      $("mount").onclick = () => {
        if (g.mount) dismount(g);
        else if (!ride(g, a))
          return show(d, "请站在平地上，走到小马身边再骑。");
        close(true);
      };
  }
  show(byKind.pony);
}
