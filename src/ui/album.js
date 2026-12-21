import { stops, badges, solve, pages } from "../game/album.js";
import { $ } from "./dom.js";
// Each stamp is a tiny original pixel drawing, with a shared ribbon and gold rim.
const masks = [
  [8, 28, 28, 62, 62, 127, 8],
  [127, 65, 99, 85, 73, 65, 127],
  [65, 99, 54, 28, 54, 99, 65],
  [62, 65, 127, 107, 119, 65, 127],
  [28, 48, 96, 96, 113, 62, 28],
  [8, 28, 62, 127, 54, 54, 54],
  [20, 42, 73, 119, 62, 28, 8],
  [34, 85, 34, 8, 28, 62, 54],
  [8, 73, 62, 28, 62, 73, 8],
  [8, 8, 127, 62, 28, 54, 34],
];
function stamp(i, done) {
  const c = document.createElement("canvas");
  c.width = 23;
  c.height = 26;
  c.className = "badge-art";
  const x = c.getContext("2d");
  function rect(color, ...args) {
    x.fillStyle = color;
    x.fillRect(...args);
  }
  for (const a of [4, 13]) {
    rect("#763933", a, 17, 6, 8);
    rect("#eb6653", a + 1, 18, 4, 6);
    x.clearRect(a + 2, 24, 2, 1);
  }
  for (let j = 0; j < 4; j++)
    for (let y = j; y < 23 - j; y++) {
      const r = Math.max(0, Math.abs(y - 11) - 6);
      rect(
        [
          "#693d26",
          "#ffbc31",
          "#ffe593",
          ["#269693", "#bf6169", "#785fbf", "#d87a33", "#4967a9"][i % 5],
        ][j],
        j + r,
        y,
        23 - 2 * (r + j),
        1,
      );
    }
  masks[i].forEach((row, y) => {
    for (let a = 0; a < 7; a++)
      if (row & (64 >> a)) rect("#fffada", 5 + a * 2, 5 + y * 2, 2, 2);
  });
  if (!done) c.style.filter = "grayscale(1) opacity(.45)";
  return c;
}
export function cheer(g, active, now) {
  if (!active || !g.cheers?.length || g.nextCheer > now) return;
  const i = g.cheers.shift(),
    el = $("celebrate");
  el.replaceChildren(
    stamp(i, true),
    document.createTextNode("新成就 · " + badges[i][0]),
  );
  el.hidden = false;
  g.nextCheer = now + 2120;
  g.audio.sound("upgrade");
  setTimeout(() => {
    el.hidden = true;
  }, 2000);
}
export function openAlbum(ui, close) {
  const g = ui.game,
    a = g.album,
    root = $("album-panel"),
    p = g.player.p;
  ui.panel("album");
  root.innerHTML =
    '<header class="window-head"><h2>星糖探险社</h2><button class="close">返回 Esc</button></header><nav id="album-tabs"></nav><div id="album-content"></div>';
  root.querySelector(".close").onclick = () => close(false);
  const page = $("album-content");
  let timer;
  function button(parent, label, fn, id = "") {
    const b = document.createElement("button");
    b.className = "btn small";
    b.textContent = label;
    b.onclick = fn;
    b.id = id;
    parent.append(b);
    return b;
  }
  function pageOf(i) {
    clearTimeout(timer);
    Array.from($("album-tabs").children).forEach((b, j) =>
      b.classList.toggle("primary", i === j),
    );
    if (i === 0) map();
    if (i === 1) wall();
    if (i === 2) collection(0);
  }
  ["藏宝图", "成就墙", "收藏册"].forEach((name, i) =>
    button($("album-tabs"), name, () => pageOf(i), "album-tab" + i),
  );
  function map() {
    const count = a.wins.slice(0, 3).filter(Boolean).length;
    page.innerHTML =
      '<div class="quest-map"><b>' +
      (a.wins[3]
        ? "找到宝箱啦！去 B 看星光书角，P 换蜜金领结"
        : count < 3
          ? "找齐三张图角 · " + count + " / 3"
          : "跟着脚印，在金星下挖一格") +
      "</b><p>先选指路，靠近星灯后按 K。</p></div>";
    page.firstChild.append(drawTrail(a, count, p));
    stops.forEach((name, i) => {
      const goal = a.locations[i],
        done = a.wins[i],
        locked = i === 3 && count < 3;
      const near =
        goal &&
        Math.hypot(p.x - goal.x - 0.5, p.z - goal.z - 0.5, p.y - goal.y) < 5;
      const row = document.createElement("div");
      row.className = "album-row";
      page.append(row);
      const text = document.createElement("b");
      text.textContent =
        i +
        1 +
        "　" +
        (locked ? "神秘宝藏" : name) +
        (goal && !locked
          ? " · " + Math.round(Math.hypot(p.x - goal.x, p.z - goal.z)) + " 格"
          : "");
      row.append(stamp(i, done || !locked), text);
      const b = button(
        row,
        locked ? "集齐图角" : done ? "已完成" : near && i < 3 ? "解谜" : "指路",
        () => {
          if (near && i < 3) return puzzle(i);
          g.atlas.goal = "riddle" + i;
          g.town.pin = false;
          g.emit("checkpoint");
          close(true);
        },
        "stop" + i,
      );
      b.disabled = locked || done || !goal;
      if (!goal && !locked) b.textContent = "回出生地探索";
      if (!b.disabled) b.classList.add("primary");
    });
  }
  function wall() {
    page.innerHTML =
      "<h3>我的徽章　" +
      a.earned.filter(Boolean).length +
      " / " +
      badges.length +
      '</h3><div class="badge-wall"></div>';
    badges.forEach(([name, task], i) => {
      const card = document.createElement("div");
      card.className = "stamp" + (a.earned[i] ? " earned" : "");
      card.append(stamp(i, a.earned[i]));
      const title = document.createElement("b"),
        sub = document.createElement("span");
      title.textContent = name;
      sub.textContent = task;
      card.append(title, sub);
      page.lastChild.append(card);
    });
  }
  function collection(i) {
    page.innerHTML =
      '<div class="album-pages"></div><div class="collection"></div>';
    pages.forEach(([label, list], j) => {
      const b = button(
        page.firstChild,
        label +
          " " +
          list.filter(([id]) => a.seen.includes(id)).length +
          "/" +
          list.length,
        () => collection(j),
        "page" + j,
      );
      b.classList.toggle("primary", j === i);
    });
    for (const [id, name] of pages[i][1]) {
      const card = document.createElement("div"),
        done = a.seen.includes(id);
      card.className = "collect-card" + (done ? " found" : "");
      if (Number.isInteger(id)) {
        const im = document.createElement("img");
        im.src = ui.visuals.icon(id);
        card.append(im);
      } else card.append(stamp(i === 2 ? 7 : +id[3], done));
      card.append(document.createTextNode(name));
      page.lastChild.append(card);
    }
    const note = document.createElement("p");
    note.textContent = "对准方块或植物片刻，靠近动物，解开星糖谜题。";
    page.prepend(note);
  }
  function puzzle(i) {
    clearTimeout(timer);
    page.innerHTML =
      "<h2>" +
      stops[i] +
      "</h2><p>" +
      [
        "照着顺序点亮四盏灯",
        "点方向，把箱子推到星星上",
        "点图角旋转，让箭头都朝上",
      ][i] +
      '</p><div id="riddle-board"></div><p id="pet-clue" role="status"></p><div class="album-pages"></div>';
    const board = $("riddle-board"),
      controls = page.lastChild,
      clue = $("pet-clue");
    let hint = () => {},
      done = false;
    const help = () => {
      if (!done) clue.textContent = "伙伴提示 · " + hint();
    };
    const win = () => {
      done = true;
      clearTimeout(timer);
      solve(g, i);
      page.innerHTML =
        '<div class="solved"><h2>拿到一张图角！</h2><p>藏宝图　' +
        a.wins.slice(0, 3).filter(Boolean).length +
        " / 3</p></div>";
      page.firstChild.prepend(stamp(i, true));
      button(page.firstChild, "看藏宝图", map, "view-map").classList.add(
        "primary",
      );
    };
    if (i === 0) {
      const seq = [2, 0, 3, 1],
        names = ["月", "花", "星", "云"];
      let at = 0;
      board.innerHTML = "<h2>星　→　月　→　云　→　花</h2>";
      hint = () => "下一盏是「" + names[seq[at]] + "」。";
      names.forEach((name, j) => {
        const b = button(
          board,
          name,
          () => {
            if (seq[at] !== j) return help();
            b.disabled = true;
            b.classList.add("lit");
            g.audio.sound("bell");
            clue.textContent = "亮了 " + ++at + " / 4";
            if (at === 4) win();
          },
          "lamp" + j,
        );
      });
    } else if (i === 1) {
      let box = 11,
        me = 10;
      const walls = [1, 6, 8, 15, 18, 23];
      function draw() {
        board.innerHTML = '<div class="push-grid"></div>';
        for (let k = 0; k < 25; k++) {
          const tile = document.createElement("b");
          tile.textContent =
            k === me
              ? "●"
              : k === box
                ? "箱"
                : k === 7
                  ? "★"
                  : walls.includes(k)
                    ? "▦"
                    : "";
          tile.className =
            k === box
              ? "crate"
              : k === me
                ? "mover"
                : k === 7
                  ? "goal"
                  : walls.includes(k)
                    ? "stone"
                    : "";
          board.firstChild.append(tile);
        }
      }
      const ok = (k, d) =>
        k + d >= 0 &&
        k + d < 25 &&
        !walls.includes(k + d) &&
        (Math.abs(d) === 5 || Math.floor(k / 5) === Math.floor((k + d) / 5));
      hint = () =>
        box === 11
          ? "第一步向右推。"
          : box === 12
            ? "站在箱子下方，再向上推。"
            : "点重新来，再试试右、下、右、上。";
      for (const [label, d] of [
        ["←", -1],
        ["↑", -5],
        ["↓", 5],
        ["→", 1],
      ])
        button(
          board.parentElement.querySelector(".album-pages"),
          label,
          () => {
            if (!ok(me, d)) return help();
            if (me + d === box) {
              if (!ok(box, d)) return help();
              box += d;
            }
            me += d;
            g.audio.sound("place");
            if (box === 7) win();
            else draw();
          },
          "push" + d,
        );
      draw();
    } else {
      const angles = [1, 2, 3],
        tiles = ["杉林", "星河", "金谷"];
      hint = () => {
        const k = angles.findIndex((x) => x);
        return "点「" + tiles[k] + "」" + (4 - angles[k]) + " 次。";
      };
      tiles.forEach((name, j) => {
        const b = button(
          board,
          "",
          () => {
            angles[j] = (angles[j] + 1) % 4;
            flip();
            g.audio.sound("bell");
            if (angles.every((x) => !x)) win();
          },
          "tile" + j,
        );
        function flip() {
          b.textContent = name + " " + ["↑", "→", "↓", "←"][angles[j]];
          b.classList.toggle("lit", !angles[j]);
        }
        flip();
      });
    }
    button(controls, "伙伴提示", help, "hint");
    button(controls, "重新来", () => puzzle(i), "restart");
    timer = setTimeout(help, 8000);
  }
  pageOf(0);
  return () => {
    clearTimeout(timer);
    root.replaceChildren();
  };
}
// Compact parchment map in world coordinates. The fourth location stays concealed.
function drawTrail(a, count, p) {
  const c = document.createElement("canvas");
  c.width = 760;
  c.height = 172;
  c.id = "sugar-map";
  c.setAttribute("aria-label", "星灯位置，北方朝上");
  const ctx = c.getContext("2d");
  ctx.scale(2, 2);
  const visible = a.locations.slice(0, count === 3 ? 4 : 3).filter(Boolean);
  const pos = (q) => [190 + q.x * 4.9, 34 + q.z * 1.32];
  for (let i = 0; i < 20; i++) {
    const x = (i * 107) % 365,
      y = 13 + ((i * 37) % 69);
    ctx.fillStyle = "#806242";
    ctx.fillRect(x - 1, y - 4, 3, 6);
    for (let j = 0; j < 3; j++) {
      ctx.fillStyle = ["#69975f", "#89ad65", "#aac875"][j];
      ctx.fillRect(x - 6 + j * 2, y - j * 4 - 5, 12 - j * 4, 4);
    }
  }
  ctx.lineWidth = 4;
  ctx.setLineDash([3, 5]);
  ctx.strokeStyle = "#97613c";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  visible.forEach((q) => ctx.lineTo(...pos(q)));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.textAlign = "center";
  ctx.font = "bold 13px sans-serif";
  for (const [i, q] of visible.entries()) {
    const [x, y] = pos(q);
    ctx.fillStyle = "#784526";
    ctx.fillRect(x - 11, y - 10, 22, 22);
    ctx.fillStyle = a.wins[i] ? "#126858" : "#fdbe34";
    ctx.fillRect(x - 9, y - 8, 18, 17);
    ctx.fillStyle = a.wins[i] ? "#fff9c4" : "#6d3220";
    ctx.fillText(a.wins[i] ? "✓" : i === 3 ? "★" : i + 1, x, y + 5);
  }
  if (Math.abs(p.x) < 33 && Math.abs(p.z) < 34) {
    const [x, y] = pos(p);
    ctx.fillStyle = "#154e77";
    ctx.fillRect(x - 4, y - 4, 8, 8);
    ctx.fillStyle = "white";
    ctx.fillRect(x - 2, y - 2, 4, 4);
  }
  ctx.fillStyle = "#6a4027";
  ctx.fillText("↑ 北", 354, 18);
  return c;
}
