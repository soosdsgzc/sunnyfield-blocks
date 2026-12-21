export const SAVE_VERSION = 5;
export const MIGRATIONS = {
  1: (s) => ({ ...s, journey: s.journey || {}, vitals: s.vitals || {} }),
  2: (s) => ({ ...s, mapType: s.mapType || "classic" }),
  3: (s) => ({
    ...s,
    equipment: s.equipment || {},
    mobs: s.mobs || [],
    secret: s.secret || {},
  }),
  4: (s) => ({
    ...s,
    generation: { version: 1 },
    exploration: { biomes: [], structures: [] },
  }),
};
export function migrateSave(raw) {
  if (
    !raw ||
    raw.format !== "sunnyfield" ||
    !Number.isInteger(raw.version) ||
    raw.version < 1
  )
    throw Error("这不是晴野方块的世界备份。");
  if (raw.version > SAVE_VERSION)
    throw Error("这个世界来自更新的版本，请使用新版晴野方块打开。");
  let s = structuredClone(raw);
  while (s.version < SAVE_VERSION) {
    const v = s.version;
    s = MIGRATIONS[v](s);
    s.version = v + 1;
  }
  s.exploration = migrateExploration(s.exploration);
  return s;
}

// Progress evolves independently of terrain and the v5 chunk storage format.
// Importing a pre-P1 world must not upgrade its terrain generator.
export function migrateExploration(raw = {}) {
  if ((raw?.version ?? 0) > 1)
    throw Error("探索进度来自更高版本，请使用新版晴野方块打开。");
  function list(values, pattern, limit) {
    if (!Array.isArray(values)) return [];
    return [
      ...new Set(
        values.filter((v) => typeof v === "string" && pattern.test(v)),
      ),
    ].slice(0, limit);
  }
  const identifier = /^[a-z][a-z0-9_-]{0,47}$/;
  return {
    version: 1,
    biomes: list(raw?.biomes, identifier, 128),
    structures: list(
      raw?.structures,
      /^[a-z][a-z0-9_-]{0,47}:-?\d+,-?\d+$/,
      4096,
    ),
    bosses: {
      defeated: list(raw?.bosses?.defeated, identifier, 128),
      fragments: list(raw?.bosses?.fragments, identifier, 128),
    },
  };
}
