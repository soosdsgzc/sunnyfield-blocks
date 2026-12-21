import { when } from "../save/vault.js";
function el(tag, t = "", cls = "") {
  const n = document.createElement(tag);
  n.className = cls;
  n.textContent = t;
  return n;
}
function btn(text, id, fn) {
  const b = el("button", text, "btn small " + id);
  b.onclick = fn;
  return b;
}
export function vaultUI(vault, refresh) {
  const d = el("dialog", "", "vault-dialog"),
    tools = el("div", "", "vault-bar");
  const storage = el("small"),
    bin = btn("回收站", "bin", trashList);
  tools.append(storage, bin);
  document.getElementById("world-list").after(tools);
  document.body.append(d);
  function open(title, ...nodes) {
    d.replaceChildren(el("h2", title), ...nodes);
    if (!d.open) d.showModal();
  }
  const close = () => d.close();
  let busy = false;
  d.oncancel = (e) => {
    if (busy) e.preventDefault();
  };
  async function run(f) {
    if (busy) return;
    busy = true;
    d.inert = true;
    try {
      await f();
      await refresh();
      close();
    } catch (e) {
      open(
        "没有完成",
        el(
          "p",
          e.name === "QuotaExceededError"
            ? "空间快满了，请导出世界或清理回收站"
            : e.message,
        ),
        btn("知道了", "", close),
      );
    } finally {
      busy = false;
      d.inert = false;
    }
  }
  function confirm(title, msg, label, fn, hold = false) {
    const cancel = btn("再想想", "primary cancel", close),
      yes = btn(
        label + (hold ? " · 按住 1 秒" : ""),
        "approve",
        hold ? null : () => run(fn),
      );
    if (hold) {
      let timer;
      function stop() {
        clearTimeout(timer);
        timer = null;
        yes.classList.remove("holding");
      }
      function start() {
        if (timer || busy) return;
        yes.classList.add("holding");
        timer = setTimeout(() => {
          stop();
          if (d.open && yes.isConnected) run(fn);
        }, 1000);
      }
      yes.onpointerdown = (e) => {
        if (e.button === 0) {
          yes.setPointerCapture(e.pointerId);
          start();
        }
      };
      yes.onkeydown = (e) => {
        if (["Enter", " "].includes(e.key) && !e.repeat) start();
      };
      yes.onkeyup =
        yes.onpointerup =
        yes.onpointercancel =
        yes.onlostpointercapture =
        yes.onblur =
          stop;
      yes.onpointermove = (e) => {
        const b = yes.getBoundingClientRect();
        if (
          e.clientX < b.left ||
          e.clientX > b.right ||
          e.clientY < b.top ||
          e.clientY > b.bottom
        )
          stop();
      };
    }
    open(title, el("p", msg), cancel, yes);
    cancel.focus();
  }
  function trashList() {
    const rows = [];
    for (const [id, r] of vault.records) {
      if (!r.trash) continue;
      const s = r.trash.s,
        a = el("div", "", "vault-line");
      a.append(
        el(
          "b",
          s.name +
            " · 还剩 " +
            Math.max(0, 7 - Math.floor((Date.now() - r.trash.at) / 86400000)) +
            " 天",
        ),
        btn("恢复", "restore", () => run(() => vault.restore(id))),
        btn("永久删除", "purge", () =>
          confirm(
            "真的要删除『" + s.name + "』吗？",
            "删掉就找不回来了",
            "永久删除",
            () => vault.clear(id, true),
            true,
          ),
        ),
      );
      rows.push(a);
    }
    open(
      "回收站",
      btn("返回", "primary", close),
      ...(rows.length ? rows : [el("p", "回收站是空的")]),
    );
  }
  function history(s) {
    const rows = vault.get(s.id).history.map((e) => {
      const a = el("div", "", "vault-line");
      if (e.image?.startsWith("data:image/")) {
        const im = el("img");
        im.src = e.image;
        a.append(im);
      }
      const t = el("div", when(e.at));
      t.append(
        el(
          "div",
          e.reason +
            " · 第 " +
            (1 + Math.floor((e.s.elapsed || 0) / 720)) +
            " 天 · 等级 " +
            (1 + Math.floor((e.s.campaign?.xp || 0) / 60)),
        ),
      );
      a.append(
        t,
        btn("回到这里", "rewind", () =>
          confirm(
            "回到这一天？",
            when(e.at) + " · 会先备份现在的世界",
            "确定回档",
            () => vault.rewind(s, e),
          ),
        ),
      );
      return a;
    });
    open(
      "时光机 · " + s.name,
      btn("返回", "primary", close),
      ...(rows.length ? rows : [el("p", "进入世界后会自动备份")]),
    );
  }
  return {
    list(worlds, list) {
      if (!worlds.length)
        list.append(
          btn("还没有世界，点这里新建", "empty", () =>
            document.getElementById("new-world").click(),
          ),
        );
      bin.textContent =
        "回收站 " + [...vault.records.values()].filter((r) => r.trash).length;
      const rough = new Blob([
        JSON.stringify(worlds),
        JSON.stringify([...vault.records.values()]),
      ]).size;
      const report = ({ usage, quota } = {}) => {
        const used = Math.max(usage || 0, rough);
        storage.textContent =
          "已用 " +
          (used / 1048576).toFixed(2) +
          " MB" +
          (quota ? " / " + Math.round(quota / 1048576) + " MB" : "（估计）");
        if (
          (quota && used > quota * 0.8) ||
          (vault.store.backend === "localStorage" && used > 1900000)
        )
          storage.textContent += " · 快满了，请导出或清理回收站";
      };
      report();
      navigator.storage
        ?.estimate?.()
        .then(report)
        .catch(() => {});
    },
    row(s, b) {
      const card = el("div", "", "save-card"),
        a = el("div", "", "vault-actions");
      a.append(
        btn("时光机", "history", () => history(s)),
        btn("复制一份", "duplicate", () =>
          run(() =>
            vault.replace({
              ...structuredClone(s),
              id: crypto.randomUUID(),
              name: s.name.slice(0, 20) + "（副本）",
              updated: Date.now(),
            }),
          ),
        ),
        btn("删除", "drop-world", () =>
          confirm(
            "真的要删除『" + s.name + "』吗？",
            "移到回收站，7 天内可以恢复",
            "删除",
            () => vault.trash(s),
            true,
          ),
        ),
      );
      card.append(b, a);
      return card;
    },
  };
}
