export function pony(a, t, emit) {
  const step = a.moving ? Math.sin(t * 13) : 0;
  const box = (x, y, z, w, h, d, c) =>
    emit(a, x, y + Math.abs(step) * 0.045, z, w, h, d, c);
  const brown = "#be6438",
    cream = "#fff0cc",
    dark = "#58362c";
  box(0, 0.95, 0, 0.76, 0.67, 1.42, brown);
  box(0, 1.37, -0.62, 0.48, 0.74, 0.45, brown);
  box(0, 1.7, -0.83, 0.57, 0.51, 0.76, brown);
  box(0, 1.55, -1.16, 0.53, 0.28, 0.34, cream);
  box(0, 1.82, -1.22, 0.12, 0.28, 0.04, cream);
  box(0, 1.68, -0.41, 0.23, 0.75, 0.29, dark);
  box(0, 1.98, -0.85, 0.36, 0.11, 0.53, dark);
  box(Math.sin(t * 3) * 0.1, 0.87, 0.8, 0.25, 0.69, 0.24, dark);
  for (const s of [-1, 1]) {
    box(s * 0.175, 2, -0.69, 0.14, 0.25, 0.15, brown);
    box(s * 0.285, 1.78, -1.01, 0.035, 0.14, 0.12, "#242534");
    box(s * 0.301, 1.815, -1.04, 0.02, 0.046, 0.05, "#ffffff");
    box(s * 0.14, 1.56, -1.335, 0.055, 0.04, 0.02, dark);
    for (const z of [-0.48, 0.48]) {
      const dy = Math.max(0, s * step * Math.sign(z)) * 0.2;
      box(s * 0.235, 0.42 + dy, z + s * step * 0.09, 0.19, 0.69, 0.22, brown);
      box(s * 0.235, 0.115 + dy, z + s * step * 0.09, 0.21, 0.19, 0.24, cream);
    }
  }
  if (a.tamed) {
    box(0, 1.25, 0.02, 0.82, 0.18, 0.78, "#237888");
    box(0, 1.35, 0.02, 0.84, 0.07, 0.83, "#ffc758");
  }
}
