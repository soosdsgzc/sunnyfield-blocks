import { animalBox } from "../game/ranch.js";
import { raycast, rayBox } from "../game/physics.js";
import { boxes, EYE, BLOCKS, bid } from "../data/index.js";
export function armDistance(world, origin, direction, length, radius = 0.19) {
  const end = {
    x: origin.x + direction.x * length,
    y: origin.y + direction.y * length,
    z: origin.z + direction.z * length,
  };
  let distance = length;
  for (
    let x = Math.floor(Math.min(origin.x, end.x) - radius);
    x <= Math.floor(Math.max(origin.x, end.x) + radius);
    x++
  )
    for (
      let y = Math.floor(Math.min(origin.y, end.y) - radius);
      y <= Math.floor(Math.max(origin.y, end.y) + radius);
      y++
    )
      for (
        let z = Math.floor(Math.min(origin.z, end.z) - radius);
        z <= Math.floor(Math.max(origin.z, end.z) + radius);
        z++
      ) {
        const code = world.get(x, y, z);
        if (!BLOCKS[bid(code)]?.solid) continue;
        for (const b of boxes(code)) {
          const expanded = b.map((v, i) => v + (i < 3 ? -radius : radius));
          const hit = rayBox(origin, direction, x, y, z, expanded, distance);
          if (hit) distance = Math.max(0, hit.distance - 0.025);
        }
      }
  return distance;
}
// Contract immediately at a wall. Only the render pass advances the spring,
// so aim, outlines and interaction rays all use the same arm between frames.
function follow(player, view, limit, dt) {
  const arm = player.cameraArm;
  let distance = limit;
  if (arm?.view === view && arm.distance < limit) {
    distance = limit - (limit - arm.distance) * Math.exp(-10 * dt);
    if (limit - distance < 0.002) distance = limit;
  }
  if (dt > 0) player.cameraArm = { view, distance };
  return distance;
}
export function cameraPose(world, player, view = "first", dt = 0) {
  const eye = player.eye(),
    d = player.direction();
  if (view === "first") return { origin: eye, direction: d, distance: 0 };
  const front = view === "front",
    sign = front ? 1 : -1,
    offset = {
      x: d.x * 4.2 * sign + (front ? 0 : Math.cos(player.yaw) * 0.55),
      y: d.y * 4.2 * sign + 0.32,
      z: d.z * 4.2 * sign - (front ? 0 : Math.sin(player.yaw) * 0.55),
    },
    len = Math.hypot(offset.x, offset.y, offset.z),
    arm = { x: offset.x / len, y: offset.y / len, z: offset.z / len },
    distance = follow(player, view, armDistance(world, eye, arm, len), dt),
    origin = {
      x: eye.x + arm.x * distance,
      y: eye.y + arm.y * distance,
      z: eye.z + arm.z * distance,
    },
    aim = {
      x: eye.x + d.x * (front ? -5 : 6),
      y: eye.y + d.y * (front ? -5 : 6),
      z: eye.z + d.z * (front ? -5 : 6),
    },
    v = { x: aim.x - origin.x, y: aim.y - origin.y, z: aim.z - origin.z },
    n = Math.hypot(v.x, v.y, v.z);
  return {
    origin,
    direction: { x: v.x / n, y: v.y / n, z: v.z / n },
    distance,
  };
}
export function viewHit(world, player, view, water = false) {
  if (!view || view === "first")
    return raycast(world, player.eye(), player.direction(), 6, water);
  const pose = cameraPose(world, player, view),
    hit = raycast(world, pose.origin, pose.direction, 11, water);
  if (!hit) return null;
  const point = {
      x: pose.origin.x + pose.direction.x * (hit.distance + 0.001),
      y: pose.origin.y + pose.direction.y * (hit.distance + 0.001),
      z: pose.origin.z + pose.direction.z * (hit.distance + 0.001),
    },
    eye = player.eye(),
    d = { x: point.x - eye.x, y: point.y - eye.y, z: point.z - eye.z },
    reach = Math.hypot(d.x, d.y, d.z);
  if (reach > 6) return null;
  const visible = raycast(world, eye, d, Math.min(6, reach + 0.02), water);
  return visible &&
    visible.x === hit.x &&
    visible.y === hit.y &&
    visible.z === hit.z
    ? visible
    : null;
}
export function viewAnimalHit(world, player, view, animals) {
  const pose = cameraPose(world, player, view),
    eye = player.eye();
  let best = null;
  for (const animal of animals) {
    const hit = rayBox(
      pose.origin,
      pose.direction,
      animal.x,
      animal.y,
      animal.z,
      animalBox(animal),
      11,
    );
    if (!hit) continue;
    const d = {
        x: pose.origin.x + pose.direction.x * hit.distance - eye.x,
        y: pose.origin.y + pose.direction.y * hit.distance - eye.y,
        z: pose.origin.z + pose.direction.z * hit.distance - eye.z,
      },
      reach = Math.hypot(d.x, d.y, d.z);
    if (
      reach > 4 ||
      raycast(world, eye, d, Math.max(0, reach - 0.02)) ||
      raycast(
        world,
        pose.origin,
        pose.direction,
        Math.max(0, hit.distance - 0.02),
      )
    )
      continue;
    if (!best || reach < best.distance) best = { distance: reach, animal };
  }
  return best;
}

// Picking shares camera and player visibility checks; names may be read farther than attacks.
export function viewEntityHit(
  world,
  player,
  view,
  entities,
  maxReach = 16,
  customRay = null,
) {
  const pose = customRay || cameraPose(world, player, view),
    eye = player.eye();
  let best = null;
  for (const entity of entities) {
    const b = entity.box || [-0.45, 0, -0.45, 0.45, 1.5, 0.45],
      hit = rayBox(
        pose.origin,
        pose.direction,
        entity.x,
        entity.y,
        entity.z,
        b,
        maxReach + 5,
      );
    if (!hit) continue;
    const point = {
        x: pose.origin.x + pose.direction.x * hit.distance,
        y: pose.origin.y + pose.direction.y * hit.distance,
        z: pose.origin.z + pose.direction.z * hit.distance,
      },
      d = { x: point.x - eye.x, y: point.y - eye.y, z: point.z - eye.z },
      reach = Math.hypot(d.x, d.y, d.z);
    if (
      reach > maxReach ||
      raycast(world, eye, d, Math.max(0, reach - 0.04)) ||
      raycast(
        world,
        pose.origin,
        pose.direction,
        Math.max(0, hit.distance - 0.04),
      )
    )
      continue;
    if (!best || hit.distance < best.cameraDistance)
      best = { entity, distance: reach, cameraDistance: hit.distance, point };
  }
  return best;
}
