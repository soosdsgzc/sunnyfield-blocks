export const QUALITY = Object.freeze({
  low: { radius: 3, fogNear: 30, fogFar: 48, shadow: false },
  medium: { radius: 4, fogNear: 45, fogFar: 69, shadow: true },
  high: { radius: 8, fogNear: 56, fogFar: 128, shadow: true },
});

/** Sustained slow rendering, not a single loading/compilation spike, triggers one downgrade. */
export class QualityMonitor {
  constructor() {
    this.frames = 0;
    this.ms = 0;
    this.lastChange = -Infinity;
    this.lastFPS = 60;
  }
  reset() {
    this.frames = 0;
    this.ms = 0;
  }
  sample(ms, now, quality) {
    if (!Number.isFinite(ms) || ms <= 0 || ms > 1000) {
      this.reset();
      return null;
    }
    this.ms += ms;
    this.frames++;
    if (this.ms < 3000 || this.frames < 8) return null;
    this.lastFPS = (this.frames * 1000) / this.ms;
    this.reset();
    if (
      this.lastFPS >= 30 ||
      now - this.lastChange < 30000 ||
      quality === "low"
    )
      return null;
    this.lastChange = now;
    return quality === "high" ? "medium" : "low";
  }
}
export const shadowInterval = (ms) =>
  ms <= 19 ? 0.1 : ms <= 25 ? 0.16 : ms <= 34 ? 0.25 : 0.4;

// Keep a margin beyond the 48x48 light camera so a tree just outside
// the view can still cast a shadow into it at dawn or dusk.
export function shadowCasterInRange(x, z, px, pz) {
  const dx = Math.max(0, Math.abs(x - px) - 8),
    dz = Math.max(0, Math.abs(z - pz) - 8);
  return dx * dx + dz * dz <= 42 * 42;
}
