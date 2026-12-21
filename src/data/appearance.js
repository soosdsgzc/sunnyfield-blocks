export const HAIR = ["#864c29", "#392e33", "#eda449", "#356280", "#a04355"];
export const OUTFITS = [
  {
    id: "forest",
    name: "森林探险家",
    shirt: "#83bd55",
    trim: "#fff4d7",
    pack: "#d49a54",
    hat: "#688b49",
    hair: "#805534",
  },
  {
    id: "ocean",
    name: "湖畔建筑师",
    shirt: "#49bfd0",
    trim: "#fff4d7",
    pack: "#e4b258",
    hat: "#354a4b",
    hair: "#5a4434",
  },
  {
    id: "sun",
    name: "暖阳旅行家",
    shirt: "#ed816a",
    trim: "#f2b849",
    pack: "#83bd55",
    hat: "#f2b849",
    hair: "#694b34",
  },
];
export const SKIN_TONES = ["#efbd91", "#cb966d", "#986749"];
export function normalizeAppearance(a) {
  return {
    ...Object.fromEntries(
      Object.entries({ hairStyle: 3, hairColor: 5, partner: 4 })
        .filter(([k, n]) => Number.isInteger(a?.[k]) && a[k] >= 0 && a[k] < n)
        .map(([k]) => [k, a[k]]),
    ),
    outfit: OUTFITS.some((o) => o.id === a?.outfit) ? a.outfit : "forest",
    skin:
      Number.isInteger(a?.skin) && a.skin >= 0 && a.skin < SKIN_TONES.length
        ? a.skin
        : 0,
  };
}
