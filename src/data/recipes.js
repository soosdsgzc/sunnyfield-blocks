import { furnishingPlans } from "./home.js";
import { TRAIL } from "./expedition.js";
import { ITEMS } from "./items.js";
export const RECIPES = [];
function recipe(name, out, count, pattern, station = "hand") {
  const p = pattern.map((r) => r.slice());
  const need = {};
  p.flat()
    .filter(Boolean)
    .forEach((id) => (need[id] = (need[id] || 0) + 1));
  RECIPES.push({
    name: ITEMS[out].name,
    out,
    count,
    pattern: p,
    station,
    need,
  });
}
recipe("蜜木板", 11, 4, [[9]]);
recipe("白桦木板", 12, 4, [[10]]);
for (const p of [11]) {
  recipe("木棒", 101, 4, [[p], [p]]);
  recipe("工作台", 30, 1, [
    [p, p],
    [p, p],
  ]);
  recipe(
    "箱子",
    32,
    1,
    [
      [p, p, p],
      [p, 0, p],
      [p, p, p],
    ],
    "bench",
  );
  recipe(
    "木门",
    26,
    1,
    [
      [p, p],
      [p, p],
      [p, p],
    ],
    "bench",
  );
  recipe("木半砖", 29, 6, [[p, p, p]], "bench");
  recipe(
    "木楼梯",
    28,
    4,
    [
      [p, 0, 0],
      [p, p, 0],
      [p, p, p],
    ],
    "bench",
  );
  recipe(
    "木栅栏",
    27,
    3,
    [
      [p, 101, p],
      [p, 101, p],
    ],
    "bench",
  );
  recipe(
    "暖暖床",
    33,
    1,
    [
      [22, 22, 22],
      [p, p, p],
    ],
    "bench",
  );
}
recipe(
  "熔炉",
  31,
  1,
  [
    [4, 4, 4],
    [4, 0, 4],
    [4, 4, 4],
  ],
  "bench",
);
recipe("火把", 34, 4, [[102], [101]]);
recipe("砂岩", 21, 1, [
  [5, 5],
  [5, 5],
]);
recipe("石砖", 20, 4, [
  [3, 3],
  [3, 3],
]);
recipe("陶砖", 19, 1, [
  [107, 107],
  [107, 107],
]);
recipe("暖金织物", 23, 1, [[22, 36]]);
recipe("珊瑚织物", 25, 1, [[22, 37]]);
recipe("湖蓝织物", 24, 1, [[22, 105]]);
recipe("面包", 110, 1, [[109, 109, 109]], "bench");
recipe("剪刀", 113, 1, [
  [0, 104],
  [104, 0],
]);
recipe(
  "空桶",
  114,
  1,
  [
    [104, 0, 104],
    [0, 104, 0],
  ],
  "bench",
);
for (let tier = 1; tier <= 3; tier++) {
  const m = [0, 11, 4, 104][tier],
    s = 101,
    base = 200 + (tier - 1) * 4;
  recipe(
    ITEMS[base].name,
    base,
    1,
    [
      [m, m, m],
      [0, s, 0],
      [0, s, 0],
    ],
    "bench",
  );
  recipe(
    ITEMS[base + 1].name,
    base + 1,
    1,
    [
      [m, m],
      [m, s],
      [0, s],
    ],
    "bench",
  );
  recipe(ITEMS[base + 2].name, base + 2, 1, [[m], [s], [s]], "bench");
  recipe(
    ITEMS[base + 3].name,
    base + 3,
    1,
    [
      [m, m],
      [0, s],
      [0, s],
    ],
    "bench",
  );
}
for (const [id, m] of [
  [220, 11],
  [221, 4],
  [222, 104],
])
  recipe(ITEMS[id].name, id, 1, [[m], [m], [101]], "bench");
for (const [base, m] of [
  [230, 22],
  [240, 104],
]) {
  recipe(
    ITEMS[base].name,
    base,
    1,
    [
      [m, m, m],
      [m, 0, m],
    ],
    "bench",
  );
  recipe(
    ITEMS[base + 1].name,
    base + 1,
    1,
    [
      [m, 0, m],
      [m, m, m],
      [m, m, m],
    ],
    "bench",
  );
  recipe(
    ITEMS[base + 2].name,
    base + 2,
    1,
    [
      [m, 0, m],
      [m, 0, m],
    ],
    "bench",
  );
}
recipe(
  "木盾",
  250,
  1,
  [
    [11, 104, 11],
    [11, 11, 11],
    [0, 11, 0],
  ],
  "bench",
);
export const SMELT = { 103: 104, 5: 18, 7: 19, 106: 107, 4: 3 };
export const FUELS = {
  102: 40,
  9: 10,
  10: 10,
  55: 10,
  56: 10,
  11: 5,
  12: 5,
  101: 2.5,
  38: 2,
  39: 2,
};

recipe("藤纹木板", 11, 4, [[55]]);
recipe("岚松木板", 12, 4, [[56]]);
recipe(
  "暖木轨",
  50,
  12,
  [
    [104, 0, 104],
    [104, 101, 104],
    [104, 0, 104],
  ],
  "bench",
);

for (const d of TRAIL) {
  recipe(
    "",
    d.pick,
    1,
    [
      [d.gem, d.gem, d.gem],
      [0, 101, 0],
      [0, 101, 0],
    ],
    "bench",
  );
  recipe(
    "",
    d.boots,
    1,
    [
      [d.gem, 0, d.gem],
      [d.gem, d.index ? d.boots - 1 : 11, d.gem],
    ],
    "bench",
  );
}

recipe("彩虹田园碗", 326, 1, [
  [323, 324],
  [325, 0],
]);

recipe("朝霞蛋饼", 328, 1, [[327, 324]]);

for (const [out, n, p] of furnishingPlans)
  recipe(
    ITEMS[out].name,
    out,
    n,
    p,
    p.length > 2 || p.some((r) => r.length > 2) ? "bench" : "hand",
  );
