import { icon } from "./timber.js";
import { $ } from "./dom.js";
import { HAIR } from "../data/appearance.js";
const sets = {
  hairStyle: ["小平头", "斜刘海", "小卷毛"],
  hairColor: ["栗子", "黑芝麻", "小麦", "湖蓝", "莓果"],
  partner: ["独自出发", "芽耳兔", "绒尾狐", "青冠雀"],
};
export function renderChoices(ui) {
  for (const [id, texts] of Object.entries(sets)) {
    const box = $(id);
    box.replaceChildren();
    texts.forEach((name, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tile" + ((ui.appearance[id] ?? 0) === i ? " active" : "");
      b.setAttribute("aria-label", name);
      b.setAttribute("aria-pressed", (ui.appearance[id] ?? 0) === i);
      if (id === "hairColor") b.style.setProperty("--swatch", HAIR[i]);
      else b.innerHTML = (id === "partner" && i ? icon("paw") : "") + name;
      b.onclick = () => {
        ui.appearance[id] = i;
        ui.appearanceControls();
        $(id).children[i].focus({ preventScroll: true });
      };
      box.append(b);
    });
  }
}
export function character(ui) {
  const v = $("avatar-preview");
  let drag = null;
  v.onpointerdown = (e) => {
    v.setPointerCapture(e.pointerId);
    drag = e.clientX;
  };
  v.onpointermove = (e) => {
    if (drag !== null && ui.preview) {
      ui.preview.angle += (drag - e.clientX) * 0.016;
      drag = e.clientX;
    }
  };
  v.onlostpointercapture = () => (drag = null);
  $("roll-look").innerHTML = icon("dice") + " 随机一下";
  $("roll-look").onclick = () => {
    const rand = (n) => Math.floor(Math.random() * n);
    ui.appearance = {
      skin: rand(3),
      outfit: ["forest", "sun", "ocean"][rand(3)],
      hairStyle: rand(3),
      hairColor: rand(5),
      partner: 1 + rand(3),
    };
    ui.appearanceControls();
  };
  for (const b of document.querySelectorAll("[data-level-choice]"))
    b.onclick = () => {
      $("new-adventure").value = b.dataset.levelChoice;
      for (const btn of b.parentElement.querySelectorAll("button")) {
        btn.classList.toggle("active", btn === b);
        btn.setAttribute("aria-pressed", btn === b);
      }
    };
  $("scene-settings").onclick = () => {
    const w = $("world-choices");
    w.hidden = !w.hidden;
    $("look-choices").hidden = !w.hidden;
    $("scene-settings").textContent = w.hidden ? "世界设置　›" : "‹　返回装扮";
  };
  for (const [id, k] of [
    ["heart-px", "heart"],
    ["food-px", "bread"],
    ["air-px", "air"],
    ["power-px", "power"],
    ["sun-px", "sun"],
    ["dir-px", "compass"],
  ])
    $(id).innerHTML = icon(k);
}
