import { $ } from "./dom.js";
import { survey, ink, compass } from "../game/atlas.js";
const symbols = {
  home: "⌂",
  village: "村",
  mine: "矿",
  treasure: "宝",
  cave: "洞",
  aerie: "★",
  sanctuary: "★",
  pin: "旗",
  region: "景",
  stele: "碑",
};
export function openAtlas(ui, close) {
  const g = ui.game,
    a = g.atlas,
    p = g.player.p;
  survey(g, true);
  ui.panel("atlas");
  const panel = $("atlas-panel");
  panel.innerHTML = `<header class="window-head"><h2>晴野旅行图</h2><b>${compass(g)}</b><button class="close">返回　Esc</button></header>
 <div class="chart-layout"><div class="chart-view">
 <canvas id="chart" aria-label="拖动地图，滚轮缩放，点击选点"></canvas>
 <div class="chart-tools"><button id="layer"></button><button id="follow">找我</button><button id="fit">全图</button><button id="minus" aria-label="缩小">−</button><button id="plus" aria-label="放大">＋</button></div>
 <div id="chart-info"></div></div>
 <aside><div class="trail-actions"><button id="route-home" class="btn small">回家 H</button><button id="go-back" class="btn small">原路返回</button></div><div id="chart-places"></div><div id="pin-actions"><span id="pin-read"></span><div id="pin-icons"></div><input id="pin-name" maxlength="16" placeholder="给这里起个名字"><button class="btn primary" id="add-pin">插一面旗</button><button class="btn" id="cancel-pin">停止地图指路</button></div></aside></div>`;
  let icon = "旗";
  for (const k of ["旗", "家", "矿", "花", "★"]) {
    const b = document.createElement("button");
    b.textContent = k;
    b.onclick = () => {
      icon = k;
      for (const other of $("pin-icons").children)
        other.classList.toggle("chosen", b === other);
    };
    $("pin-icons").append(b);
    if (k === icon) b.click();
  }
  $("go-back").disabled = !a.crumbs?.length;
  $("route-home").onclick = () => {
    g.wayfinder.home();
    close(true);
  };
  $("go-back").onclick = () => {
    g.wayfinder.returnTrip();
    close(true);
  };
  const cv = $("chart"),
    ctx = cv.getContext("2d"),
    home = {
      id: "home",
      type: "home",
      name: "我的家",
      x: Math.floor(g.home.x),
      z: Math.floor(g.home.z),
      y: Math.floor(g.home.y),
    };
  let cx = p.x,
    cz = p.z,
    zoom = 1,
    layer = g.biome?.id === "cave" ? "u" : "s",
    point = { x: Math.floor(cx), z: Math.floor(cz) },
    drag,
    job;
  const places = () => [home, ...a.pins, ...a.sites];
  const project = (x, z) => [
    cv.clientWidth / 2 + (x - cx) * zoom,
    cv.clientHeight / 2 + (z - cz) * zoom,
  ];
  function draw() {
    const w = cv.clientWidth,
      h = cv.clientHeight;
    if (!w || !h) return;
    const d = Math.min(2, devicePixelRatio);
    cv.width = w * d;
    cv.height = h * d;
    ctx.scale(d, d);
    ctx.fillStyle = "#e3dfc2";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#b5b29e66";
    ctx.lineWidth = 1;
    let grid = 16;
    while (grid * zoom < 48) grid *= 2;
    const [ox, oz] = project(0, 0);
    for (let i = 0; i < 2; i++) {
      const s = grid * zoom;
      for (let n = (((i ? oz : ox) % s) + s) % s; n < (i ? h : w); n += s) {
        ctx.beginPath();
        ctx.moveTo(i ? 0 : n, i ? n : 0);
        ctx.lineTo(i ? w : n, i ? n : h);
        ctx.stroke();
      }
    }
    ctx.fillStyle = "#998e703f";
    ctx.font = "bold 21px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("未探索", w * 0.21, h * 0.27);
    ctx.fillText("未探索", w * 0.77, h * 0.77);
    for (const [key, bits] of a.tiles) {
      if (key[0] !== layer) continue;
      const [tx, tz] = key.slice(1).split(",").map(Number),
        [x, y] = project(tx * 16, tz * 16),
        s = zoom * 4;
      if (x > w || y > h || x + 4 * s < 0 || y + 4 * s < 0) continue;
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = ink[parseInt(bits[i], 16)];
        ctx.fillRect(
          Math.floor(x + (i % 4) * s),
          Math.floor(y + (i >> 2) * s),
          Math.ceil(s) + 0.7,
          Math.ceil(s) + 0.7,
        );
      }
    }
    const dot = (q, col, label) => {
      const [x, y] = project(q.x + 0.5, q.z + 0.5);
      if (x < 0 || x > w || y < 0 || y > h) return;
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = "#fff7d8";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "white";
      ctx.font = "bold 17px sans-serif";
      ctx.fillText(label, x, y + 6);
      if (q.id === a.goal || zoom > 3) {
        ctx.strokeStyle = "#fff7d8";
        ctx.lineWidth = 4;
        ctx.font = "bold 16px sans-serif";
        ctx.strokeText(q.name, x, y - 21);
        ctx.fillStyle = "#213f37";
        ctx.fillText(q.name, x, y - 21);
      }
    };
    const all = places(),
      target = all.find((q) => q.id === a.goal);
    if (target) {
      ctx.beginPath();
      ctx.setLineDash([6, 6]);
      ctx.moveTo(...project(p.x, p.z));
      ctx.lineTo(...project(target.x + 0.5, target.z + 0.5));
      ctx.strokeStyle = "#9e4825";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const q of all.slice().reverse())
      dot(
        q,
        q.id === a.goal
          ? "#bf542d"
          : q.type === "home"
            ? "#bf6631"
            : q.type === "pin"
              ? "#bf5156"
              : "#3b605f",
        q.icon || symbols[q.type] || "★",
      );
    const [px, py] = project(p.x, p.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-g.player.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(10, 10);
    ctx.lineTo(0, 6);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fillStyle = "#175997";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "white";
    ctx.stroke();
    ctx.restore();
    const [sx, sy] = project(point.x + 0.5, point.z + 0.5);
    ctx.strokeStyle = "#833913";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#374e48";
    ctx.font = "bold 17px sans-serif";
    ctx.fillText("▲", w - 30, 32);
    ctx.fillText("北", w - 30, 51);
    $("layer").textContent = layer === "s" ? "地表 ⇄" : "地下 ⇄";
    $("chart-info").textContent =
      "一格网 " + grid + " 米　·　拖动查看，点击选点";
    $("pin-read").textContent = "选点　X " + point.x + "　Z " + point.z;
  }
  function scale(n) {
    zoom = Math.min(16, Math.max(0.001, n));
    draw();
  }
  function refresh() {
    const list = $("chart-places");
    list.replaceChildren();
    for (const q of places()) {
      const row = document.createElement("div"),
        button = document.createElement("button");
      button.type = "button";
      button.className = "chart-way";
      button.dataset.id = q.id;
      const dy = q.y == null ? "" : "　高 " + q.y;
      button.textContent =
        (q.icon || symbols[q.type] || "★") +
        "  " +
        q.name +
        "　" +
        Math.round(Math.hypot(q.x - p.x, q.z - p.z)) +
        "米" +
        dy;
      button.title = "点这里指路";
      button.classList.toggle("chosen", a.goal === q.id);
      button.onclick = () => {
        a.goal = q.id;
        g.town.pin = false;
        g.emit("checkpoint");
        close(true);
      };
      row.append(button);
      if (q.type === "pin") {
        const del = document.createElement("button");
        del.className = "chart-delete";
        del.textContent = "×";
        del.title = "移除这面旗";
        del.onclick = () => {
          if (!confirm("移除路标「" + q.name + "」吗？")) return;
          a.pins = a.pins.filter((v) => v !== q);
          if (a.goal === q.id) a.goal = null;
          g.emit("checkpoint");
          refresh();
        };
        row.append(del);
      }
      list.append(row);
    }
    $("cancel-pin").hidden = !a.goal;
    $("add-pin").disabled = a.pins.length >= 64;
    draw();
  }
  $("add-pin").onclick = () => {
    if (a.pins.length >= 64) return;
    const name =
      $("pin-name").value.trim() || "我的标记 " + (a.pins.length + 1);
    a.pins.unshift({
      ...point,
      name,
      icon,
      y: layer === "u" ? Math.round(p.y) : null,
      type: "pin",
      id: "pin-" + Date.now(),
    });
    $("pin-name").value = "";
    $("chart-places").scrollTop = 0;
    g.emit("checkpoint");
    refresh();
  };
  $("cancel-pin").onclick = () => {
    g.wayfinder.back = false;
    a.goal = null;
    g.emit("checkpoint");
    refresh();
  };
  $("layer").onclick = () => {
    layer = layer === "s" ? "u" : "s";
    draw();
  };
  $("follow").onclick = () => {
    cx = p.x;
    cz = p.z;
    point = { x: Math.floor(cx), z: Math.floor(cz) };
    scale(3);
  };
  $("fit").onclick = () => {
    let l = p.x,
      r = p.x,
      t = p.z,
      b = p.z;
    function include(x, z) {
      l = Math.min(l, x);
      r = Math.max(r, x);
      t = Math.min(t, z);
      b = Math.max(b, z);
    }
    for (const key of a.tiles.keys())
      if (key[0] === layer) {
        const [x, z] = key.slice(1).split(",").map(Number);
        include(x * 16, z * 16);
        include(x * 16 + 16, z * 16 + 16);
      }
    for (const q of places()) include(q.x, q.z);
    cx = (l + r) / 2;
    cz = (t + b) / 2;
    scale(
      Math.min(cv.clientWidth / (r - l + 38), cv.clientHeight / (b - t + 36)),
    );
  };
  $("plus").onclick = () => scale(zoom * 1.5);
  $("minus").onclick = () => scale(zoom / 1.5);
  cv.onwheel = (e) => {
    e.preventDefault();
    scale(zoom * (e.deltaY > 0 ? 0.82 : 1.22));
  };
  cv.onpointerdown = (e) => {
    drag = { cx, cz, x: e.clientX, z: e.clientY };
    cv.setPointerCapture(e.pointerId);
  };
  cv.onpointermove = (e) => {
    if (!drag) return;
    cx = drag.cx + (drag.x - e.clientX) / zoom;
    cz = drag.cz + (drag.z - e.clientY) / zoom;
    cancelAnimationFrame(job);
    job = requestAnimationFrame(draw);
  };
  cv.onpointerup = (e) => {
    if (!drag) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.z) < 5) {
      const x = Math.floor(cx + (e.offsetX - cv.clientWidth / 2) / zoom),
        z = Math.floor(cz + (e.offsetY - cv.clientHeight / 2) / zoom);
      if (Math.max(Math.abs(x), Math.abs(z)) <= 100000) point = { x, z };
    }
    drag = null;
    draw();
  };
  cv.onpointercancel = () => (drag = null);
  panel.querySelector(".close").onclick = () => close(false);
  refresh();
  $("follow").click();
  window.addEventListener("resize", draw);
  return () => {
    window.removeEventListener("resize", draw);
    cancelAnimationFrame(job);
  };
}
