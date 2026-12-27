import { people } from "../game/town.js";
import { sculpt, eyes, sides, honey, ink, milk } from "./sculpt-pool.js";
const look = new WeakMap();
export function drawResidents(v, g, t) {
  for (const m of g.residents || []) {
    const i = m.i,
      c = people[i].color,
      hair = ["#66311b", "#8c3621", "#463145"][i],
      skin = ["#ffc48d", "#cc8654", "#ffd4ab"][i];
    if (m.asleep) {
      const h = g.village.houses[i],
        b = sculpt(v.sculpt, { x: h.x - 0.5, y: g.village.y + 1.58, z: h.z });
      b(
        "capsule",
        0,
        0.218 + Math.sin(2 * t) * 0.012,
        0.241,
        0.753,
        1.16,
        0.453,
        c,
        "matte",
        0,
        1.57,
      );
      b("sphere", 0, 0.257, -0.553, 0.606, 0.539, 0.566, hair);
      b("sphere", 0, 0.374, -0.528, 0.55, 0.405, 0.5, skin, "skin");
      for (const s of sides)
        b("sphere", s * 0.111, 0.565, -0.521, 0.084, 0.026, 0.022, ink);
      continue;
    }
    v.contacts.add(m, 1.05);
    const stride = m.walk ? Math.sin(t * 10) : 0,
      dy = 0.014 * Math.sin(t * 2.5 + i) + 0.042 * Math.abs(stride),
      work = m.working ? Math.sin(t * 4) : 0;
    const b = sculpt(v.sculpt, { ...m, y: m.y + dy }),
      p = g.player.p;
    const angle = Math.atan2(m.x - p.x, m.z - p.z) - (m.yaw || 0);
    const goal =
      Math.hypot(p.x - m.x, p.z - m.z) < 5
        ? Math.max(
            -0.8,
            Math.min(0.8, Math.atan2(Math.sin(angle), Math.cos(angle))),
          )
        : 0;
    const last = look.get(m) || 0,
      offset = last + (goal - last) * 0.093;
    look.set(m, offset);
    const head = sculpt(v.sculpt, {
      ...m,
      y: m.y + dy + 1.262,
      yaw: (m.yaw || 0) + offset,
    });
    b(
      i === 1 ? "sphere" : "skirt",
      0,
      0.714,
      0,
      i === 1 ? 0.754 : 0.65,
      0.715,
      0.556,
      c,
    );
    b(
      "sphere",
      0,
      0.687,
      -0.19,
      0.415,
      0.552,
      0.25,
      i === 0 ? "#f3b33e" : milk,
    );
    for (const s of sides) {
      b(
        "capsule",
        s * 0.138,
        0.236,
        stride * s * 0.088,
        0.223,
        0.46,
        0.238,
        "#344861",
        "matte",
        0,
        -stride * s * 0.35,
      );
      b(
        "sphere",
        s * 0.138,
        0.085,
        stride * s * 0.151 - 0.045,
        0.248,
        0.177,
        0.352,
        "#753925",
        "skin",
      );
      const reach = m.working ? 1.12 : 0.25 - stride * s * 0.46;
      b(
        "capsule",
        s * 0.322,
        0.928 - 0.215 * Math.cos(reach),
        -0.215 * Math.sin(reach),
        0.197,
        0.51,
        0.2,
        c,
        "matte",
        0,
        reach,
      );
      b(
        "sphere",
        s * 0.321,
        0.93 - 0.431 * Math.cos(reach) + 0.034 * work,
        -0.431 * Math.sin(reach),
        0.177,
        0.183,
        0.19,
        skin,
        "skin",
      );
      head(
        "sphere",
        s * 0.293,
        -0.017,
        0.011,
        0.121,
        0.165,
        0.16,
        skin,
        "skin",
      );
      head(
        "sphere",
        s * 0.175,
        -0.082,
        -0.231,
        0.09,
        0.054,
        0.046,
        "#ef8771",
        "skin",
      );
    }
    head("sphere", 0, 0, 0, 0.63, 0.592, 0.573, skin, "skin");
    head("sphere", 0, 0.078, 0.086, 0.667, 0.555, 0.533, hair);
    for (let k = -2; k <= 2; k++)
      head(
        "capsule",
        k * 0.113,
        0.183,
        -0.201 + 0.024 * k * k,
        0.147,
        0.185,
        0.148,
        hair,
        "matte",
        -0.53 + 0.16 * k,
      );
    eyes(head, -0.003, -0.264, 0.112, 0.075);
    head("sphere", 0, -0.107, -0.268, 0.071, 0.032, 0.024, "#8d4435", "skin");
    if (i === 0) {
      head("cone", 0, 0.321, 0, 0.996, 0.23, 0.986, "#e89d29");
      head("dome", 0, 0.347, 0, 0.655, 0.276, 0.663, honey);
      head("cylinder", 0, 0.352, 0, 0.665, 0.072, 0.67, c);
      for (let j = 0; j < 6; j++) {
        const a = (j * Math.PI) / 3;
        head(
          "leaf",
          0.24 + 0.061 * Math.sin(a),
          0.358 + 0.061 * Math.cos(a),
          -0.28,
          0.076,
          0.123,
          0.042,
          milk,
          "skin",
          -a,
        );
      }
      head("sphere", 0.24, 0.358, -0.309, 0.078, 0.08, 0.051, honey);
      if (m.working) {
        b(
          "cylinder",
          0,
          0.753 + work * 0.04,
          -0.447,
          0.432,
          0.32,
          0.36,
          "#41bcb8",
          "gloss",
        );
        b(
          "cone",
          0.279,
          0.796 + work * 0.04,
          -0.452,
          0.19,
          0.474,
          0.18,
          "#70cbd0",
          "skin",
          -0.93,
        );
        b(
          "torus",
          -0.236,
          0.826 + work * 0.04,
          -0.441,
          0.299,
          0.296,
          0.34,
          "#297e8c",
          "gloss",
        );
      }
    } else if (i === 1) {
      head("cylinder", 0, 0.323, 0, 0.69, 0.229, 0.649, milk);
      for (const s of sides)
        for (const z of sides)
          head(
            "sphere",
            s * 0.164,
            0.475 + 0.035 * s * z,
            z * 0.129,
            0.47,
            0.378,
            0.419,
            "#fff9ee",
          );
      for (const s of sides)
        b(
          "cone",
          0.078 * s,
          0.978,
          -0.271,
          0.147,
          0.171,
          0.095,
          honey,
          "skin",
          1.571 * s,
        );
      if (m.working) {
        b(
          "box",
          0,
          0.733 + work * 0.04,
          -0.505,
          0.781,
          0.059,
          0.406,
          "#925434",
        );
        for (let j = -1; j <= 1; j++) {
          b(
            "capsule",
            j * 0.222,
            0.855 + work * 0.04,
            -0.509,
            0.18,
            0.413,
            0.206,
            "#dc761f",
            "skin",
            0,
            1.42,
          );
          for (const s of sides)
            b(
              "sphere",
              j * 0.222,
              0.947 + work * 0.04,
              -0.53 + 0.069 * s,
              0.128,
              0.033,
              0.051,
              "#ffcb63",
              "skin",
              0.2,
            );
        }
      }
    } else {
      b(
        "torus",
        0,
        1.013,
        -0.015,
        0.699,
        0.681,
        0.81,
        "#fc6c4c",
        "matte",
        0,
        1.571,
      );
      head("dome", 0, 0.327, 0, 0.782, 0.337, 0.747, "#ffe7ad");
      for (const s of sides) {
        head(
          "capsule",
          s * 0.336,
          0.1,
          0,
          0.204,
          0.51,
          0.285,
          milk,
          "matte",
          s * 0.18,
        );
        head(
          "leaf",
          s * 0.351,
          0.083,
          -0.141,
          0.104,
          0.313,
          0.052,
          "#fbac96",
          "skin",
          s * 0.18,
        );
      }
      if (m.working) {
        b(
          "skirt",
          0,
          0.743 + work * 0.033,
          -0.467,
          0.49,
          0.257,
          0.607,
          "#a86432",
          "matte",
          Math.PI,
        );
        b(
          "torus",
          0,
          0.833 + work * 0.033,
          -0.467,
          0.634,
          0.632,
          0.388,
          honey,
          "matte",
          0,
          1.571,
        );
        for (let j = -1; j <= 1; j++)
          b(
            "sphere",
            j * 0.15,
            0.912 + (j === 0 ? 0.115 : 0) + work * 0.033,
            -0.468,
            0.239,
            0.24,
            0.238,
            ["#60cabe", milk, "#ff877d"][j + 1],
          );
      }
    }
  }
}
