import { validateSave } from "./storage.js";

// Keep damaged originals read-only. A rescue world only becomes persistent when
// the player chooses to enter it. Never merge edits from different save times.
export async function loadCatalog(store, vault) {
  const valid = new Map(),
    issues = [];
  let rows;
  try {
    rows = await store.all();
  } catch {
    rows = [];
    issues.push({
      message: "暂时读不到存档。请保留浏览器数据，稍后重新打开。",
    });
  }
  const damaged = new Map(store.damaged);
  for (const row of rows) {
    try {
      valid.set(row.id, validateSave(row));
    } catch {
      damaged.set(row.id, { save: row, missing: null });
    }
  }
  const backups = new Map();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith("sunnyfield-recovery:")) continue;
      try {
        const raw = JSON.parse(localStorage.getItem(key));
        if (
          raw?.id &&
          key === "sunnyfield-recovery:" + raw.id &&
          !raw.chunked
        ) {
          const image = raw.exitImage;
          delete raw.exitImage;
          const backup = validateSave(raw);
          backups.set(raw.id, backup);
          if (
            vault &&
            image !== undefined &&
            !vault.get(raw.id).trash &&
            !vault.get(raw.id).history.some((e) => e.s.updated === raw.updated)
          ) {
            try {
              await vault.backup(backup, "退出", image);
            } catch {}
          }
        }
      } catch {
        /* An unreadable checkpoint cannot hide the next one. */
      }
    }
  } catch {
    /* IndexedDB can still be available when localStorage is blocked. */
  }
  for (const [id, s] of backups) {
    if (damaged.has(id)) continue;
    const previous = valid.get(id);
    if (!previous || previous.updated < s.updated) valid.set(id, s);
  }
  for (const [id, { save, missing }] of damaged) {
    if (vault?.get(id).trash) continue;
    const restored = await vault?.repair(id, save, backups.get(id));
    if (restored) {
      valid.set(id, restored);
      issues.push({
        message:
          "存档有点问题，已经帮你恢复到 " +
          new Date(restored.updated).toLocaleString("zh-CN"),
      });
      continue;
    }
    const name = String(save.name || "旧世界").slice(0, 24);
    const backup = backups.get(id);
    const complete =
      backup &&
      backup.seed === save.seed &&
      backup.generation.version === (save.generation?.version ?? 1);
    const copyId = "rescue-" + id;
    if (valid.has(copyId)) continue;
    let copy;
    if (!damaged.has(copyId) && (complete || missing?.length)) {
      try {
        copy = validateSave({
          ...(complete ? backup : save),
          id: copyId,
          name: name.slice(0, 16) + (complete ? " · 备份副本" : " · 找回副本"),
        });
      } catch {
        /* Preserve incompatible records for a compatible release. */
      }
    }
    issues.push({
      name,
      copy,
      message:
        complete && copy
          ? "找到了完整的本机备份，打开副本不会改动原档。"
          : copy
            ? "缺少 " +
              missing.length +
              " 个区块。副本会保留可读部分，缺失处会恢复原地形，可能少一些建筑。"
            : "此存档暂时无法读取，原档已保留。可以导入世界备份。",
    });
  }
  return {
    worlds: [...valid.values()]
      .filter((w) => !vault?.get(w.id).trash)
      .sort((a, b) => b.updated - a.updated),
    issues,
  };
}
