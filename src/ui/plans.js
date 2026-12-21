import { armDistance } from "../render/camera-rig.js";
import { editor, thumbnail } from "./drawing.js";
import * as THREE from "three";
import { BLOCKS, boxes, bid } from "../data/index.js";
import { plans as base, inspectPlan, construct } from "../game/plans.js";
import { $ } from "./dom.js";
export function openPlans(ui, close) {
  const g = ui.game,
    plans = [
      ...base,
      ...(g.album?.wins[3]
        ? [
            {
              title: "星光书角",
              width: 3,
              depth: 1,
              parts: [
                [-1, 0, 0, 138],
                [0, 0, 0, 136],
                [1, 0, 0, 135],
                [1, 1, 0, 139],
              ],
            },
          ]
        : []),
      ...(g.drawings || []),
    ],
    p = g.player.p,
    h = g.hit(),
    angle = g.player.yaw;
  const start = {
    x: h?.x ?? Math.floor(p.x - Math.sin(angle) * 4),
    y: h ? h.y + (h.normal.y === 1 ? 1 : 0) : Math.round(p.y),
    z: h?.z ?? Math.floor(p.z - Math.cos(angle) * 4),
    r: (Math.round(-angle / (Math.PI / 2)) + 8) & 3,
  };
  let t = { ...start },
    index = 0;
  const ghost = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.62,
      depthWrite: true,
    }),
    4500,
  );
  ghost.frustumCulled = false;
  ui.visuals.scene.add(ghost);
  ui.panel("plans");
  $("overlay").classList.add("planning");
  const panel = $("plans-panel");
  panel.innerHTML = `<header class="window-head"><h2>我的建造图</h2><button class="close">返回 Esc</button></header>
 <div class="plan-body"><div class="plan-line" id="drawing-list"></div><div id="drawing"></div> <b id="plan-pos"></b><div class="plan-line"><button class="btn small" id="down-level">下</button><button class="btn small" id="up-level">上</button><button class="btn small" id="rotate">转 90°</button>${["西", "北", "南", "东"].map((l, i) => '<button class="btn small" data-nudge="' + i + '">' + l + "</button>").join("")}<button class="btn small" id="reset-plan">复位</button></div>
 <div id="plan-cost"></div><b id="plan-status"></b><button class="btn primary" id="build-plan">确认建造</button>
 <span>Ctrl+Z 撤销 · Ctrl+Y 重做 · T 转家具。保留最近 50 步。对准平地按 ${ui.input.prompt("plans")} 预览。红色位置需要避开，退出不会扣材料。</span></div>`;
  const show = (plan, i) => {
    const b = document.createElement("button");
    b.className = "btn small";
    b.dataset.plan = i;
    b.textContent = plan.title;
    if (i >= base.length) b.prepend(thumbnail(plan));
    b.onclick = () => {
      index = i;
      $("grid-wrap").hidden = true;
      paint();
    };
    $("drawing-list").append(b);
  };
  plans.forEach(show);
  const redraw = editor(
    g,
    () => t,
    (plan) => {
      plans[-1] = plan;
      index = -1;
      paint();
    },
    (plan) => {
      index = plans.push(plan) - 1;
      show(plan, index);
      paint();
      $("plan-status").textContent = "已保存 · " + plan.title;
      $("drawing-list").scrollIntoView({ block: "nearest" });
    },
  );
  function paint() {
    if ($("grid-wrap").hidden) {
      for (const id of ["build-plan", "plan-cost", "plan-status"])
        $(id).hidden = false;
    }
    redraw();

    const plan = plans[index],
      v = inspectPlan(g, plan, t);
    let i = 0;
    const box = (x, y, z, X, Y, Z, color) => {
      ghost.setMatrixAt(
        i,
        new THREE.Matrix4()
          .makeScale(X - x, Y - y, Z - z)
          .setPosition((x + X) / 2, (y + Y) / 2, (z + Z) / 2),
      );
      ghost.setColorAt(i++, new THREE.Color(color));
    };
    for (const [x, y, z, c] of v.cells) {
      const hue = v.blocked.has(x + "," + z) ? "#ff4937" : BLOCKS[bid(c)].color;
      for (const [a, b, d, A, B, D] of boxes(c))
        box(
          x + a + 0.01,
          y + b + 0.01,
          z + d + 0.01,
          x + A - 0.01,
          y + B - 0.01,
          z + D - 0.01,
          hue,
        );
    }
    for (const k of v.blocked) {
      const [x, z] = k.split(",").map(Number);
      box(x, t.y + 0.02, z, x + 1, t.y + 0.24, z + 1, "#ff3a24");
    }
    // Frame the entire footprint without changing the player's camera settings.
    const bounds = new THREE.Box3();
    for (const [x, y, z] of v.cells) {
      bounds.expandByPoint(new THREE.Vector3(x, y, z));
      bounds.expandByPoint(new THREE.Vector3(x + 1, y + 1, z + 1));
    }
    const center = bounds.getCenter(new THREE.Vector3()),
      size = bounds.getSize(new THREE.Vector3()).length();
    // Prefer the wide outdoor angle. Under a low roof, try flatter angles
    // and verify the entire line of sight rather than only the endpoint.
    ui.visuals.planView = null;
    for (const slope of [0.78, 0.42, 0.2, 0.06]) {
      const direction = new THREE.Vector3(
        Math.sin(angle + 0.42),
        slope,
        Math.cos(angle + 0.42),
      );
      const length = direction.length() * size * 0.78;
      direction.normalize();
      const distance = armDistance(g.world, center, direction, length, 0.12);
      if (distance < length * 0.82) continue;
      const eye = direction.multiplyScalar(distance).add(center);
      ui.visuals.planView = { eye, center };
      break;
    }
    ghost.count = i;
    ghost.instanceMatrix.needsUpdate = true;
    ghost.instanceColor.needsUpdate = true;
    panel
      .querySelectorAll("[data-plan]")
      .forEach((b) => b.classList.toggle("primary", +b.dataset.plan === index));
    $("plan-pos").textContent =
      "朝" +
      ["南", "西", "北", "东"][t.r] +
      "　" +
      plan.width +
      " × " +
      plan.depth +
      " 格　·　" +
      [t.x, t.y, t.z].join(" / ");
    $("plan-cost").innerHTML = v.costs
      .map(
        (a) =>
          '<span class="' +
          (a.short ? "scarce" : "") +
          '"><img src="' +
          ui.visuals.icon(a.id) +
          '">' +
          BLOCKS[a.id].name +
          " × " +
          a.n +
          (a.short ? "　缺 " + a.short : "") +
          "</span>",
      )
      .join("");
    $("plan-status").textContent =
      v.reason ||
      (g.mode === "creative"
        ? "空地合适，创造模式免费建造"
        : "材料齐了，确认后从背包扣除");
    $("build-plan").disabled = !!v.reason;
  }
  panel.querySelector(".close").onclick = () => close(false);
  panel.querySelectorAll("[data-nudge]").forEach(
    (b) =>
      (b.onclick = () => {
        const [x, z] = [
          [-1, 0],
          [0, -1],
          [0, 1],
          [1, 0],
        ][+b.dataset.nudge];
        if (Math.hypot(t.x + x - p.x, t.z + z - p.z) < 10) {
          t.x += x;
          t.z += z;
          paint();
        }
      }),
  );
  $("up-level").onclick = () => {
    t.y++;
    paint();
  };
  $("down-level").onclick = () => {
    t.y--;
    paint();
  };
  $("rotate").onclick = () => {
    t.r = (t.r + 1) % 4;
    paint();
  };
  $("reset-plan").onclick = () => {
    t = { ...start };
    paint();
  };
  $("build-plan").onclick = () => {
    if (construct(g, plans[index], t)) close(true);
    else paint();
  };
  paint();
  return () => {
    ui.visuals.planView = null;
    ui.visuals.scene.remove(ghost);
    ghost.dispose();
    ghost.material.dispose();
    ghost.geometry.dispose();
    $("overlay").classList.remove("planning");
    panel.replaceChildren();
  };
}
