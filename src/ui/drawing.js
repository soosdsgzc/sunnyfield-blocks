import { BLOCKS, bid, rot } from "../data/index.js";
import { copyable, drawable, wholeDrawing } from "../game/construction.js";
import { $ } from "./dom.js";
export function thumbnail(plan) {
  const c = document.createElement("canvas");
  c.width = 86;
  c.height = 66;
  const ctx = c.getContext("2d"),
    pts = plan.parts
      .map(([x, y, z, i]) => [x - z, (x + z) * 0.48 - y, x + z + y, i])
      .sort((a, b) => a[2] - b[2]);
  const X = Math.min(...pts.map((p) => p[0])),
    Y = Math.min(...pts.map((p) => p[1]));
  const u = Math.min(
    11,
    82 / (Math.max(...pts.map((p) => p[0])) - X + 2),
    62 / (Math.max(...pts.map((p) => p[1])) - Y + 2),
  );
  for (const [x, y, , id] of pts) {
    const l = 2 + (x - X) * u,
      t = 2 + (y - Y) * u;
    ctx.fillStyle = BLOCKS[bid(id)].color;
    ctx.fillRect(l, t, u * 1.8, u * 1.5);
    ctx.strokeStyle = "#553421";
    ctx.strokeRect(l, t, u * 1.8, u * 1.5);
    ctx.fillStyle = "#ffffff66";
    ctx.fillRect(l, t, u * 1.8, u * 0.4);
  }
  return c;
}
export function editor(g, get, select, save) {
  const root = $("drawing");
  root.innerHTML =
    '<div class="plan-line"><button class="btn small" id="shape-line">一行</button><button class="btn small" id="shape-wall">墙</button><button class="btn small" id="shape-floor">地板</button><button class="btn small" id="shape-copy">存蓝图</button></div><div id="grid-wrap" hidden><b id="size-read"></b><canvas width="200" height="160" id="drag-grid"></canvas><div id="capture"><label>向上取 <input type="number" id="layers" min="1" max="10" value="4"> 层</label><input id="drawing-name" maxlength="16" placeholder="我的蓝图"><button id="copy-area" class="btn small">保存选区</button></div></div>';
  const c = $("drag-grid"),
    ctx = c.getContext("2d");
  let a = [0, 0],
    b = [4, 2],
    kind = "wall";
  function worldPoint(x, z) {
    const t = get();
    let i = x - 4,
      j = z - 4;
    for (let k = 0; k < t.r; k++) [i, j] = [-j, i];
    return [t.x + i, t.z + j];
  }
  function draw() {
    const copy = kind === "copy",
      id = g.current()?.id,
      ok = copyable(id);
    const w = Math.abs(b[0] - a[0]) + 1,
      d = kind === "line" ? 1 : Math.abs(b[1] - a[1]) + 1;
    const parts = [];
    for (let x = 0; x < 10; x++)
      for (let z = 0; z < 8; z++) {
        const yes =
          x >= Math.min(a[0], b[0]) &&
          x < Math.min(a[0], b[0]) + w &&
          z >= Math.min(a[1], b[1]) &&
          z < Math.min(a[1], b[1]) + d;
        const [i, j] = worldPoint(x, z);
        ctx.fillStyle = copy
          ? BLOCKS[bid(g.world.get(i, get().y, j))]?.color || "#e7cc99"
          : yes && ok
            ? BLOCKS[id].color
            : "#f3deb2";
        ctx.fillRect(x * 20, z * 20, 19, 19);
        if (yes) {
          ctx.strokeStyle = "#05675a";
          ctx.lineWidth = 3;
          ctx.strokeRect(x * 20 + 2, z * 20 + 2, 15, 15);
        }
      }
    $("size-read").textContent =
      (copy
        ? "拖选范围 · 中心是准星"
        : ok
          ? "拖动格子 · " + BLOCKS[id].name
          : "先在手上拿个方块") +
      " " +
      w +
      " × " +
      d;
    $("capture").hidden = !copy;
    $("build-plan").hidden = copy || !ok;
    $("plan-cost").hidden = copy || !ok;
    $("plan-status").hidden = copy || !ok;
    if (copy || !ok) return;
    for (let x = 0; x < w; x++)
      for (let i = 0; i < d; i++)
        parts.push([
          x - Math.floor(w / 2),
          kind === "wall" ? i : 0,
          kind === "floor" ? -i : 0,
          id,
        ]);
    select({
      title: "组合建造",
      width: w,
      depth: kind === "floor" ? d : 1,
      parts,
    });
  }
  for (const k of ["line", "floor", "wall", "copy"])
    $("shape-" + k).onclick = () => {
      kind = k;
      $("grid-wrap").hidden = false;
      a = k === "copy" ? [2, 2] : [0, 0];
      b = k === "copy" ? [6, 5] : [4, 2];
      draw();
      c.scrollIntoView({ block: "nearest" });
    };
  function cell(e) {
    const r = c.getBoundingClientRect();
    return [
      Math.max(0, Math.min(9, Math.floor(((e.clientX - r.x) * 10) / r.width))),
      Math.max(0, Math.min(7, Math.floor(((e.clientY - r.y) * 8) / r.height))),
    ];
  }
  c.onpointerdown = (e) => {
    c.setPointerCapture(e.pointerId);
    a = b = cell(e);
    draw();
  };
  c.onpointermove = (e) => {
    if (c.hasPointerCapture(e.pointerId)) {
      b = cell(e);
      draw();
    }
  };
  $("copy-area").onclick = () => {
    const t = get(),
      w = Math.abs(b[0] - a[0]) + 1,
      d = Math.abs(b[1] - a[1]) + 1,
      parts = [];
    for (let x = 0; x < w; x++)
      for (let z = 0; z < d; z++)
        for (
          let y = 0;
          y < Math.min(10, Math.max(1, Math.floor(+$("layers").value)));
          y++
        ) {
          const [i, j] = worldPoint(
            Math.min(a[0], b[0]) + x,
            Math.min(a[1], b[1]) + z,
          );
          const v = g.world.get(i, t.y + y, j),
            id = bid(v) === 161 ? 139 : bid(v);
          if (!id) continue;
          if (!drawable(id))
            return ($("size-read").textContent = "请避开容器、作物和特殊方块");
          parts.push([
            x - Math.floor(w / 2),
            y,
            z - d + 1,
            id | (((rot(v) - t.r + 4) % 4) << 8),
          ]);
        }
    if (!wholeDrawing(parts))
      return ($("size-read").textContent = "门和床要整组框住哦");
    if (!parts.length || parts.length > 400 || g.drawings.length >= 24)
      return ($("size-read").textContent = "每张 1～400 块，最多 24 张");
    const plan = {
      title:
        $("drawing-name").value.trim() || "积木屋 " + (g.drawings.length + 1),
      parts,
      width: w,
      depth: d,
    };
    g.drawings.push(plan);
    g.emit("checkpoint");
    $("grid-wrap").hidden = true;
    save(plan);
  };
  return () => {
    if (kind === "copy" && !$("grid-wrap").hidden) draw();
  };
}
