// Original eight-beat phrases share a pentatonic centre so long tails blend at borders.
export const scores = {
  night: {
    beat: 0.69,
    roots: [48, 45, 53, 48],
    line: [12, 7, 9, 7, 4, 7, 2, 0, 4, 7, 12, 14, 12, 9, 7, 4],
    wave: "sine",
    air: 740,
    step: 660,
  },
  festival: {
    beat: 0.285,
    roots: [50, 55, 57, 53],
    line: [2, 4, 7, 9, 14, 9, 7, 4, 2, 9, 12, 7, 14, 12, 9, 7],
    wave: "triangle",
    air: 980,
    step: 790,
  },
  meadow: {
    beat: 0.52,
    roots: [48, 53, 57, 55],
    line: [0, 2, 4, 2, 0, 7, 4, 2, 0, 2, 4, 7, 9, 7, 4, 2],
    wave: "sine",
    air: 2400,
    step: 650,
  },
  desert: {
    beat: 0.435,
    roots: [50, 48, 55, 45],
    line: [2, 5, 9, 5, 2, 0, 2, 9, 10, 9, 5, 2, 0, 2, 5, 0],
    wave: "triangle",
    air: 570,
    step: 1150,
  },
  jungle: {
    beat: 0.38,
    roots: [45, 50, 48, 55],
    line: [9, 7, 4, 2, 4, 7, 9, 12, 9, 7, 2, 4, 0, 2, 4, 7],
    wave: "sine",
    air: 1900,
    step: 485,
  },
  mountain: {
    beat: 0.61,
    roots: [53, 48, 55, 48],
    line: [12, 7, 9, 12, 16, 14, 12, 9, 7, 12, 14, 16, 19, 16, 14, 9],
    wave: "sine",
    air: 830,
    step: 1650,
  },
  cave: {
    beat: 0.68,
    roots: [45, 48, 50, 45],
    line: [0, 4, 7, 9, 12, 7, 4, 2, 0, 7, 12, 16, 9, 7, 4, 0],
    wave: "sine",
    air: 330,
    step: 2100,
  },
};
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export function playBar(a, region, now) {
  const t = a.ctx.currentTime;
  if (a.nextNote < t) a.nextNote = t + 0.05;
  if (region !== a.region) {
    a.note = 0;
    a.region = region;
  }
  const s = scores[region] || scores.meadow;
  while (a.nextNote < t + 0.2) {
    const n = a.note++,
      at = a.nextNote,
      root = s.roots[Math.floor(n / 8) % 4],
      pitch = hz(60 + s.line[n % 16]);
    if (n % 2 === 0 || n % 8 === 7)
      a.tone(pitch, at, s.beat * 1.8, 0.041, s.wave, "music");
    if (n % 8 === 0) {
      [0, 7, 12].forEach((v, k) =>
        a.tone(
          hz(root + v),
          at + k * 0.09,
          s.beat * 7,
          0.019,
          "triangle",
          "music",
        ),
      );
      if (!a.muted) {
        a.noiseSound(at, 1.4, s.air, 0.021, "ambient");
        if (region === "jungle" || region === "meadow") {
          const f = region === "jungle" ? 980 : 1470;
          a.tone(f, at + 0.22, 0.17, 0.021, "sine", "ambient", f * 1.38);
          a.tone(f * 1.3, at + 0.44, 0.14, 0.015, "sine", "ambient", f);
        } else if (region === "cave") {
          a.tone(610, at + 0.12, 0.29, 0.035, "sine", "ambient", 1180);
          a.tone(900, at + 0.42, 0.56, 0.016, "sine", "ambient");
        } else if (region === "mountain") {
          a.tone(1568, at + 0.7, 1.3, 0.016, "sine", "ambient");
          a.tone(1175, at + 0.83, 1, 0.013, "sine", "ambient");
        } else a.noiseSound(at + 0.8, 0.78, 920, 0.025, "ambient");
      }
    }
    a.nextNote += s.beat;
  }
}
