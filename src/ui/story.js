import { storySites, secret } from "../world/isles.js";
import { $ } from "./dom.js";
export function openStory(ui, close) {
  const g = ui.game,
    story = g.story,
    panel = $("story-panel"),
    p = g.player.p;
  ui.panel("story");
  let timer;
  const list = [...storySites, secret];
  const near = list.findIndex(
    (s) => Math.hypot(s.x + 0.5 - p.x, s.z + 0.5 - p.z, s.y + 1 - p.y) < 8,
  );
  const page = (body) => {
    clearTimeout(timer);
    panel.innerHTML =
      '<header class="window-head"><h2>星潮奇遇　·　双星之歌</h2><button class="close">返回 Esc</button></header><div class="tale">' +
      body +
      "</div>";
    panel.querySelector(".close").onclick = () => close(false);
  };
  function book(note = "") {
    if (!g.generation.coast) {
      page(
        "<h2>这片土地保留着原来的模样</h2><p>从主菜单新建一个世界，就能去杉林和海湾探险。旧世界里的家会留在这里。</p>",
      );
      return;
    }
    page(`<div class="story-sky">✦　♬　✧</div><h2>${story[2] ? "结局 · 让星星回家" : "一封来自海底的信"}</h2>
 <p>${story[2] ? "海与森林重新听到了彼此的歌。小星星搭上鳐王的背，回到月亮身边。它留给你一盏灯，照亮每一条回家的路。" : "风把星星的歌吹散了。去西边找角鹿王，潜入东边的海湾找鳐王，找回两个音符。蓝湾里有会呼吸的泡泡，放心潜水！"}</p>
 ${list.map((s, i) => `<div class="story-stop"><b>${story[i] ? "★" : "☆"}　${i === 2 && !(story[0] && story[1]) ? "集齐两个音符，打开月牙宝藏" : s.name}</b><button class="btn small ${i === near ? "primary" : ""}" data-stop="${i}" ${i === 2 && (!(story[0] && story[1]) || story[2]) ? "disabled" : ""}>${i === near ? (i === 2 ? "打开宝藏" : "接受挑战") : "带我去"}</button></div>`).join("")}
 <p>在目的地按 Shift+H 或右键点发光的石台。跟着提示挑战，不限次数。</p><b role="status"></b>`);
    panel.querySelector("[role=status]").textContent = note;
    panel.querySelectorAll("[data-stop]").forEach(
      (b) =>
        (b.onclick = () => {
          const i = +b.dataset.stop;
          if (i !== near) {
            g.atlas.goal = "tale" + i;
            g.town.pin = false;
            g.changed();
            g.emit("checkpoint");
            close(true);
            return;
          }
          if (i === 2) {
            if (story[0] && story[1] && !story[2]) finish(2);
            return;
          }
          round(i, 0);
        }),
    );
  }
  function finish(i) {
    const fresh = !story[i];
    story[i] = true;
    if (fresh) {
      g.give(i === 2 ? 157 : i ? 131 : 145, i === 2 ? 1 : 3);
      if (i === 2) g.campaign.coins = Math.min(999999, g.campaign.coins + 30);
    }
    if (g.atlas.goal === "tale" + i) g.atlas.goal = null;
    g.changed();
    g.emit("checkpoint");
    g.audio.sound("reward");
    book(
      i === 2
        ? "获得星贝长明灯和 30 星币"
        : fresh
          ? "获得音符和建造礼物！"
          : "合奏成功！",
    );
  }
  function round(i, n) {
    const symbols = ["◆", "●", "▲", "★"],
      tones = [392, 494, 587, 784];
    const phrase = (
      i
        ? [
            [2, 1, 3],
            [0, 3, 2, 1],
            [3, 0, 1, 2, 0],
          ]
        : [
            [0, 1],
            [2, 0, 1],
            [1, 3, 0, 2],
          ]
    )[n];
    const answer = i ? [...phrase].reverse() : phrase;
    let pos = 0,
      step = 0,
      busy = true;
    page(`<h2>${list[i].guardian}　·　第 ${n + 1} / 3 轮</h2><p>${i ? "海浪倒着回来。请从右到左，倒着点图案。" : "跟着鹿角上的钟声，从左往右点图案。"}</p>
 <div class="notes">${phrase.map((k) => '<b data-tone="' + k + '">' + symbols[k] + "</b>").join("")}</div><p id="chant" aria-live="polite">先看它唱一遍</p>
 <div class="notes">${symbols.map((c, k) => '<button data-play="' + k + '">' + c + "</button>").join("")}</div>
 <button class="btn small" id="again">再听一次</button>`);
    const play = (k) =>
      g.audio.tone(tones[k], g.audio.ctx?.currentTime || 0, 0.36, 0.12, "sine");
    function pulse() {
      const items = panel.querySelectorAll("[data-tone]");
      items.forEach((el, k) => el.classList.toggle("beat", k === step));
      if (step === phrase.length) {
        busy = false;
        $("chant").textContent = "轮到你啦！";
        return;
      }
      play(phrase[step++]);
      timer = setTimeout(pulse, 480);
    }
    $("again").onclick = () => round(i, n);
    panel.querySelectorAll("[data-play]").forEach(
      (b) =>
        (b.onclick = () => {
          if (busy) return;
          const k = +b.dataset.play;
          play(k);
          if (k !== answer[pos]) {
            $("chant").textContent = "再试试这个 " + symbols[answer[pos]];
            return;
          }
          panel
            .querySelectorAll("[data-tone]")
            [i ? answer.length - 1 - pos : pos].classList.add("sung");
          pos++;
          $("chant").textContent = "唱对了 " + pos + " / " + answer.length;
          if (pos === answer.length) {
            busy = true;
            timer = setTimeout(
              () => (n === 2 ? finish(i) : round(i, n + 1)),
              420,
            );
          }
        }),
    );
    pulse();
  }
  book();
  return () => {
    clearTimeout(timer);
    panel.replaceChildren();
  };
}
