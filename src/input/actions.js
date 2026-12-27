/** Device-independent intent contract. Future touch/controller adapters implement it. */
export const ACTIONS = Object.freeze({
  move: "移动",
  look: "看方向",
  dig: "挖掘",
  pick: "创造取样",
  place: "放置 / 使用",
  jump: "跳跃 / 上浮",
  sneak: "潜行 / 下潜",
  sprint: "疾跑",
  select: "切换物品",
  pets: "动物图鉴",
  home: "回家",
  album: "星糖探险社",
  story: "星潮奇遇",
  atlas: "地图",
  plans: "建造图",
  inventory: "背包",
  journal: "冒险手记",
  foldTask: "收起 / 展开任务",
  view: "切换视角",
  block: "举盾",
  eat: "吃东西",
  help: "更多按键",
  pause: "暂停",
  mute: "声音",
  quickTransfer: "快速转移",
});
export const DESKTOP_LABELS = Object.freeze({
  move: "WASD",
  look: "移动鼠标",
  dig: "鼠标左键",
  pick: "鼠标中键",
  place: "鼠标右键",
  placeShort: "右键",
  jump: "空格",
  sneak: "C",
  sprint: "Shift",
  select: "数字 1–9 / 滚轮",
  inventory: "E",
  pets: "P",
  home: "H",
  album: "K",
  story: "Shift+H",
  atlas: "G",
  plans: "B",
  journal: "J",
  foldTask: "− / +",
  view: "V",
  block: "R",
  eat: "F",
  help: "?",
  pause: "Esc",
  mute: "M",
  quickTransfer: "Shift",
});

/** Adapters never receive the game object; commands and sampled state are their only output. */
export class InputRouter {
  constructor(adapter, onAction) {
    this.adapter = adapter;
    this.onAction = onAction;
  }
  get locked() {
    return this.adapter.locked;
  }
  get active() {
    return this.adapter.active;
  }
  setActive(active, lock = true) {
    this.adapter.setActive(active, lock);
  }
  clear() {
    this.adapter.clear();
  }
  lock() {
    this.adapter.lock();
  }
  label(action) {
    return this.adapter.labels?.[action] || ACTIONS[action] || action;
  }
  prompt(action) {
    return `${ACTIONS[action]} · ${this.label(action)}`;
  }
  format(text) {
    return String(text).replace(/\{\{key:(\w+)\}\}/g, (_, action) =>
      this.label(action),
    );
  }
  refreshLabels(root = document) {
    root.querySelectorAll("[data-action-key]").forEach((el) => {
      el.textContent = this.label(el.dataset.actionKey);
    });
  }
  dispatch(action, value) {
    if (typeof this.onAction === "function")
      return this.onAction(action, value);
    const aliases = { place: "use", jump: "space", selectRelative: "wheel" };
    return this.onAction?.[aliases[action] || action]?.(value);
  }
  setAdapter(adapter) {
    const active = !!this.adapter?.active;
    this.adapter?.setActive(false, false);
    this.adapter = adapter;
    adapter.setActive(active, false);
    if (typeof document !== "undefined") this.refreshLabels();
  }
  sample(options) {
    const state = this.adapter.sample(options);
    const move = state.move || { x: state.side || 0, z: state.forward || 0 };
    const look = state.look || { x: state.lookX || 0, y: state.lookY || 0 };
    const dig = state.dig || {
      held: !!state.primary,
      pressed: !!state.primaryPressed,
    };
    const sprint = state.sprint ?? state.run ?? false;
    if (state.place) this.dispatch("place");
    // New adapters only emit canonical fields. Compatibility stays here, not
    // in touch/gamepad adapters or the physics implementation.
    return {
      ...state,
      move,
      look,
      dig,
      sprint,
      side: move.x,
      forward: move.z,
      lookX: look.x,
      lookY: look.y,
      primary: dig.held,
      primaryPressed: dig.pressed,
      run: sprint,
      place: state.place || false,
    };
  }
}
