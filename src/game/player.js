import {
  BODY,
  EYE,
  RADIUS,
  HEIGHT,
  BLOCKS,
  bid,
  boxes,
} from "../data/index.js";
import { occupied, overlap } from "./physics.js";
const EPS = 1e-5;
// The swimmer tucks horizontally, including in one-block shoreline water.
// Only a flooded opening may admit the shorter swimming hull.
const SWIM_EYE = 0.54,
  SWIM_BODY = 0.84;
export class Player {
  constructor(world) {
    this.world = world;
    this.p = { x: 2.5, y: 21, z: 7.5 };
    this.v = { x: 0, y: 0, z: 0 };
    this.yaw = 0.3;
    this.pitch = -0.1;
    this.grounded = false;
    this.flying = false;
    this.swimming = false;
    this.underwater = false;
    this.divePose = 0;
    this.stepLift = 0;
    this.cameraArm = null;
    this.lowSwim = false;
    this.diving = false;
    this.waterSurface = 0;
    this.waterGrace = 0;
    this.waterKick = 0;
    this.kickCooldown = 0;
    this.swimUp = false;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.land = 0;
    this.distance = 0;
    this.lastSpace = -1;
  }
  reset(pos) {
    this.seated = null;
    Object.assign(this.p, pos || { x: 2.5, y: 21, z: 7.5 });
    Object.assign(this.v, { x: 0, y: 0, z: 0 });
    this.grounded = false;
    this.flying = false;
    this.swimming = false;
    this.underwater = false;
    this.divePose = 0;
    this.stepLift = 0;
    this.cameraArm = null;
    this.lowSwim = false;
    this.diving = false;
    this.waterGrace = this.waterKick = this.kickCooldown = 0;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.land = 0;
  }
  // Check every column touched by the shoulders, including both banks of a
  // chunk boundary. A dry, one-block gap is never a swimming passage.
  floodedGap(p) {
    let roof = false;
    for (let x = Math.floor(p.x - RADIUS); x <= Math.floor(p.x + RADIUS); x++)
      for (
        let z = Math.floor(p.z - RADIUS);
        z <= Math.floor(p.z + RADIUS);
        z++
      ) {
        for (let y = Math.floor(p.y - 0.5); y <= Math.floor(p.y + BODY); y++)
          for (const b of boxes(this.world.get(x, y, z))) {
            if (!overlap(p, x, y, z, b)) continue;
            if (
              overlap(p, x, y, z, b, SWIM_BODY) ||
              bid(this.world.get(x, Math.floor(p.y + 0.35), z)) !== 35
            )
              return false;
            roof = true;
          }
      }
    return roof;
  }
  get eyeHeight() {
    return EYE + (SWIM_EYE - EYE) * this.divePose - this.stepLift;
  }
  waterState() {
    const x = Math.floor(this.p.x),
      z = Math.floor(this.p.z),
      y = Math.floor(this.p.y + 0.35);
    this.swimming = !this.flying && bid(this.world.get(x, y, z)) === 35;
    const eye = this.p.y + this.eyeHeight;
    const sample = eye + (this.underwater ? -0.03 : 0.03);
    const cell = Math.floor(sample + 0.12);
    this.underwater =
      bid(this.world.get(x, cell, z)) === 35 &&
      bid(this.world.get(x, Math.floor(sample), z)) === 35;
    if (this.swimming) {
      let top = y;
      while (top < HEIGHT && bid(this.world.get(x, top, z)) === 35) top++;
      this.waterSurface = top;
    }
  }
  eye() {
    return { x: this.p.x, y: this.p.y + this.eyeHeight, z: this.p.z };
  }
  direction() {
    const c = Math.cos(this.pitch);
    return {
      x: -Math.sin(this.yaw) * c,
      y: Math.sin(this.pitch),
      z: -Math.cos(this.yaw) * c,
    };
  }
  move(axis, amount, sneak = false) {
    if (!amount) return;
    const prev = { ...this.p },
      p = this.p;
    p[axis] += amount;
    if (
      axis !== "y" &&
      sneak &&
      this.grounded &&
      !this.swimming &&
      !occupied(this.world, { ...p, y: p.y - 0.12 })
    ) {
      p[axis] = prev[axis];
      this.v[axis] = 0;
      return;
    }
    if (
      axis !== "y" &&
      (this.lowSwim || (this.swimming && this.diving)) &&
      occupied(this.world, p)
    ) {
      if (this.floodedGap(p)) {
        this.lowSwim = true;
        this.waterKick = 0;
        this.divePose = 1;
        return;
      }
      if (this.lowSwim) {
        p[axis] = prev[axis];
        this.v[axis] = 0;
        return;
      }
    }
    const height = this.lowSwim && axis === "y" ? SWIM_BODY : BODY;
    const shore = this.waterGrace > 0 && this.swimUp && !this.lowSwim,
      walking =
        this.autoStep &&
        !sneak &&
        !this.swimming &&
        !this.flying &&
        !this.cart &&
        !this.seated,
      stepHeight = shore ? 1.05 : walking ? 1.001 : 0.55;
    if (axis !== "y" && (this.grounded || shore) && occupied(this.world, p)) {
      let rise = 0;
      for (let x = Math.floor(p.x - RADIUS); x <= Math.floor(p.x + RADIUS); x++)
        for (
          let z = Math.floor(p.z - RADIUS);
          z <= Math.floor(p.z + RADIUS);
          z++
        )
          for (let y = Math.floor(p.y); y <= Math.floor(p.y + stepHeight); y++)
            for (const b of boxes(this.world.get(x, y, z)))
              if (overlap(p, x, y, z, b)) rise = Math.max(rise, y + b[4] - p.y);
      const target = { ...p, y: p.y + rise + EPS },
        ceilingClear = !occupied(this.world, { ...prev, y: target.y });
      if (
        rise > 0 &&
        rise <= stepHeight &&
        (!shore || target.y <= this.waterSurface + 1.01) &&
        ceilingClear &&
        !occupied(this.world, target)
      ) {
        // Complete collision resolution now, but ease the eye and avatar up together.
        if (!this.swimming && !shore)
          this.stepLift = Math.min(0.94, this.stepLift + rise);
        p.y = target.y;
        return;
      }
    }
    for (let x = Math.floor(p.x - RADIUS); x <= Math.floor(p.x + RADIUS); x++)
      for (let z = Math.floor(p.z - RADIUS); z <= Math.floor(p.z + RADIUS); z++)
        for (let y = Math.floor(p.y - 0.5); y <= Math.floor(p.y + BODY); y++)
          for (const b of boxes(this.world.get(x, y, z))) {
            if (!overlap(p, x, y, z, b, height)) continue;
            const i = axis === "x" ? 0 : axis === "y" ? 1 : 2,
              base = [x, y, z][i],
              low = axis === "y" ? 0 : RADIUS,
              high = axis === "y" ? height : RADIUS;
            p[axis] =
              amount > 0
                ? Math.min(p[axis], base + b[i] - high)
                : Math.max(p[axis], base + b[i + 3] + low);
            if (axis === "y" && amount < 0) {
              this.grounded = true;
              this.land = Math.max(
                this.land,
                Math.min(0.12, -this.v.y * 0.006),
              );
            }
            this.v[axis] = 0;
          }
  }
  step(dt, intent) {
    if (this.seated) {
      const { x, y, z, id } = this.seated;
      if (
        !intent.forward &&
        !intent.side &&
        !intent.jump &&
        !intent.sneak &&
        bid(this.world.get(x, y, z)) === id
      )
        return 0;
      this.seated = null;
    }
    if (!Number.isFinite(dt) || dt <= 0) return;
    const p = this.p;
    // Unloaded columns are collision barriers. Do not resolve them as a stack
    // of solid blocks and push the player upward while a Worker is loading.
    if (this.world.loaded && !this.world.loaded(p.x, p.z)) {
      Object.assign(this.v, { x: 0, y: 0, z: 0 });
      return;
    }
    if (
      ![p.x, p.y, p.z].every(Number.isFinite) ||
      p.y < -4 ||
      Math.abs(p.x) > 100000 ||
      Math.abs(p.z) > 100000
    )
      this.reset();
    if (intent.jump) this.jumpBuffer = 0.15;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.coyote = this.grounded ? 0.1 : Math.max(0, this.coyote - dt);
    const dive = !intent.up && !!(intent.dive || intent.sneak || intent.run);
    // A creative flyer can approach the lake from the air. As soon as their
    // feet touch water, either dive key must take precedence over sprint.
    if (
      this.flying &&
      dive &&
      bid(
        this.world.get(
          Math.floor(p.x),
          Math.floor(p.y + 0.12),
          Math.floor(p.z),
        ),
      ) === 35
    ) {
      this.flying = false;
      this.v.y = 0;
      this.lastSpace = -1000;
    }
    this.waterState();
    this.diving = dive;
    // Reconstruct the pose from the terrain when a save opens inside a tunnel.
    if (this.swimming && !this.lowSwim && this.floodedGap(p))
      this.lowSwim = true;
    if ((dive && this.swimming) || this.lowSwim) this.waterKick = 0;
    this.swimUp = !!intent.up;
    this.kickCooldown = Math.max(0, this.kickCooldown - dt);
    if (
      this.jumpBuffer > 0 &&
      this.coyote > 0 &&
      !this.flying &&
      !this.swimming
    ) {
      this.v.y = this.mounted ? 9.4 : 7.8;
      this.grounded = false;
      this.coyote = 0;
      this.jumpBuffer = 0;
    }
    let forward = intent.forward || 0,
      side = intent.side || 0;
    const l = Math.max(1, Math.hypot(forward, side));
    forward /= l;
    side /= l;
    const speed = this.flying
      ? intent.run
        ? 13
        : 8
      : this.swimming
        ? 3.1
        : this.mounted
          ? intent.run
            ? 10
            : 7.3
          : intent.sneak
            ? 1.8
            : intent.run
              ? 6.8
              : 4.4;
    const vx =
        (side * Math.cos(this.yaw) - forward * Math.sin(this.yaw)) * speed,
      vz = (-forward * Math.cos(this.yaw) - side * Math.sin(this.yaw)) * speed;
    const directionLength = Math.hypot(vx, vz);
    if (
      this.swimming &&
      !this.lowSwim &&
      intent.up &&
      directionLength > 0.1 &&
      this.waterSurface - p.y < 1.5 &&
      this.kickCooldown === 0 &&
      occupied(this.world, {
        ...p,
        x: p.x + (vx / directionLength) * 0.42,
        z: p.z + (vz / directionLength) * 0.42,
      })
    ) {
      this.waterKick = 0.3;
      this.kickCooldown = 0.7;
      this.v.y = 8;
    }
    const n = Math.ceil(Math.min(dt, 0.1) / (1 / 120)),
      h = Math.min(dt, 0.1) / n;
    let moved = 0;
    for (let i = 0; i < n; i++) {
      this.waterState();
      // Tuck only enough to clear the surface. Keep the normal reach and
      // downwards sight line for building once the whole body is submerged.
      const tucked = this.swimming && dive;
      const targetPose = tucked
        ? Math.max(
            0,
            Math.min(1, 1 - (this.waterSurface - p.y - 1) / (EYE - SWIM_EYE)),
          )
        : 0;
      this.divePose +=
        (targetPose - this.divePose) *
        (1 - Math.exp(-(tucked ? 12 : intent.up ? 10 : 5) * h));
      if (this.lowSwim) this.divePose = 1;
      else if (this.divePose < 0.0001) this.divePose = 0;
      this.waterGrace = this.swimming ? 0.35 : Math.max(0, this.waterGrace - h);
      this.waterKick = Math.max(0, this.waterKick - h);
      const blend =
        1 -
        Math.exp(-(this.swimming ? (directionLength > 0 ? 11 : 8) : 20) * h);
      this.v.x += (vx - this.v.x) * blend;
      this.v.z += (vz - this.v.z) * blend;
      const oldX = p.x,
        oldZ = p.z;
      this.move("x", this.v.x * h, intent.sneak);
      this.move("z", this.v.z * h, intent.sneak);
      moved += Math.hypot(p.x - oldX, p.z - oldZ);
      if (this.flying)
        this.v.y = ((intent.up ? 1 : 0) - (intent.sneak ? 1 : 0)) * speed;
      else if (this.swimming) {
        if (this.waterKick > 0) this.v.y -= 3 * h;
        else {
          const target = intent.up
            ? Math.min(3.4, (this.waterSurface - 0.72 - p.y) * 6)
            : dive
              ? -2.4
              : Math.max(
                  -1.5,
                  Math.min(1.2, (this.waterSurface - 1.15 - p.y) * 3),
                );
          this.v.y += (target - this.v.y) * (1 - Math.exp(-5 * h));
        }
      } else this.v.y = Math.max(-28, this.v.y - 23 * h);
      this.grounded = false;
      this.move("y", this.v.y * h);
      if (this.lowSwim && !occupied(this.world, p)) this.lowSwim = false;
      p.y = Math.min(p.y, HEIGHT + 25);
    }
    this.waterState();
    this.stepLift *= this.swimming ? 0 : Math.exp(-dt * 15);
    if (this.stepLift < 0.001) this.stepLift = 0;
    this.distance += moved;
    this.land *= Math.exp(-12 * dt);
    return moved;
  }
}
