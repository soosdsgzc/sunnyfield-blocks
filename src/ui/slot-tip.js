import { ITEMS } from "../data/items.js";

export function describeStack(s) {
  const item = ITEMS[s.id],
    details = [];
  if (item.durability && item.tool)
    details.push("剩余 " + (s.dur ?? item.durability) + " 次");
  const food = item.nutrition || { 110: 6, 111: 4 }[s.id];
  if (food) details.push("饱食 +" + food);
  if (item.equipSlot) details.push("护甲 +" + (item.defense || 0));
  return [item.name + " ×" + s.n, ...details].join("\n");
}
export function slotTip(panel, tip) {
  let owner, timer;
  function clear() {
    clearTimeout(timer);
    owner = null;
    tip.hidden = true;
  }
  panel.addEventListener("pointerover", (e) => {
    const cell = e.target.closest("[data-stack]");
    if (owner === cell) return;
    clear();
    if (!cell || e.buttons) return;
    owner = cell;
    timer = setTimeout(() => {
      if (!cell.isConnected || !cell.matches(":hover") || !cell.offsetWidth)
        return clear();
      tip.textContent = cell.dataset.stack;
      tip.hidden = false;
      const p = cell.getBoundingClientRect();
      tip.style.left =
        Math.max(
          8,
          Math.min(
            innerWidth - tip.offsetWidth - 8,
            p.left + (p.width - tip.offsetWidth) / 2,
          ),
        ) + "px";
      const above = p.top - tip.offsetHeight - 9;
      tip.style.top = (above < 8 ? p.bottom + 9 : above) + "px";
    }, 300);
  });
  panel.addEventListener("pointerout", (e) => {
    if (owner && !owner.contains(e.relatedTarget)) clear();
  });
  panel.addEventListener("scroll", clear, true);
  panel.addEventListener("pointerdown", clear, true);
  window.addEventListener("blur", clear);
  window.addEventListener("resize", clear);
  new MutationObserver(() => {
    if (owner && (!owner.isConnected || !owner.offsetWidth)) clear();
  }).observe(panel, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["hidden"],
  });
  return clear;
}
