// A notice only spends its display time while one of the two rows is visible.
const durations = [4000, 3000, 2000];
export function priority(text) {
  if (/背包(?:装?满|需要腾)|工具(?:坏|用完)|饿了|缺氧|浮出水面|受伤/.test(text))
    return 0;
  if (/完成|领取|礼物|奖励|升级|星币|升到|等级|星图|盖好印章/.test(text))
    return 1;
  return 2;
}
function duplicate(panel, item) {
  return (
    (panel === "journal" && /礼物|领取|手记|盖好印章|星图/.test(item.text)) ||
    (panel === "inventory" &&
      (item.key === "selected" ||
        item.amount ||
        /已穿戴|穿戴了|卸下/.test(item.text))) ||
    (panel === "rest" && item.level === 0)
  );
}
export class Notices {
  constructor(root) {
    this.root = root;
    this.panel = null;
    this.reset();
  }
  reset() {
    this.items = [];
    this.recent = new Map();
    this.conditions = new Map();
    this.tick();
  }
  setPanel(name) {
    this.tick();
    this.panel = name;
    this.items = this.items.filter((n) => !duplicate(name, n));
    this.tick();
  }
  condition(key, text) {
    if (this.conditions.get(key) === text) return;
    this.conditions.set(key, text);
    this.items = this.items.filter((n) => n.key !== key);
    if (text) this.push(text, { key });
    else this.tick();
  }
  push(text, { key, level = priority(text) } = {}) {
    if (!text) return;
    const match = /^获得\s*(.+?)\s*[×x]\s*(\d+)$/.exec(text);
    const amount = match ? Number(match[2]) : 0;
    const id = amount ? "获得 " + match[1] : text;
    if (key === "mode" && this.conditions.get("swim")) return;
    if (key === "swim") {
      this.items = this.items.filter((i) => i.key !== "mode");
      level = 1;
    }
    if (key === "mode") level = 2;
    const n = {
      text,
      id,
      key,
      level,
      amount,
      left: key === "mode" ? 2800 : durations[level],
      expires: key === "mode" ? performance.now() + 3000 : Infinity,
    };
    if (duplicate(this.panel, n)) return;
    this.tick();
    const same = this.items.find((x) => x.id === id);
    if (same) {
      if (amount) {
        same.amount += amount;
        same.text = id + " ×" + same.amount;
        this.tick();
      }
      return;
    }
    if (this.recent.has(id)) return;
    if (key) this.items = this.items.filter((x) => x.key !== key);
    this.items.push(n);
    this.items.sort((a, b) => a.level - b.level);
    this.items.length = Math.min(10, this.items.length);
    this.tick();
  }
  tick() {
    clearTimeout(this.timer);
    const now = performance.now();
    for (const n of this.items) {
      if (n.start != null) n.left -= now - n.start;
      n.start = null;
    }
    for (const [id, t] of this.recent)
      if (now - t >= 10000) this.recent.delete(id);
    this.items = this.items.filter((n) => n.left > 0 && n.expires > now);
    const visible = this.panel ? [] : this.items.slice(0, 1);
    for (const n of visible) {
      n.start = now;
      if (!n.seen) {
        this.recent.set(n.id, now);
        n.seen = true;
      }
    }
    const signature = visible.map((n) => n.level + n.text).join("\n");
    if (signature !== this.signature) {
      this.signature = signature;
      this.root.replaceChildren(
        ...visible.map((n) => {
          const el = document.createElement("div");
          el.dataset.level = n.key === "swim" ? 2 : n.level;
          if (n.key) el.dataset.hint = n.key;
          el.textContent = n.text;
          return el;
        }),
      );
      this.root.classList.toggle("show", !!visible.length);
    }
    if (visible.length)
      this.timer = setTimeout(
        () => this.tick(),
        Math.ceil(Math.min(...visible.map((n) => n.left))),
      );
  }
}
