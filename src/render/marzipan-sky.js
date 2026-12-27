import * as T from "three";
import { hash } from "../data/index.js";

// Paint a 2½D relief of distant, softly joined ellipsoids once. This band
// belongs to the sky dome and the environment map. The moving near clouds
// use their own instanced geometry and lit, three-dimensional normals.
export function bakePuffs(ctx, width, height) {
  const lane = ctx.createImageData(width, height);
  // Two elevation belts, offset in azimuth to avoid a horizontal row.
  for (let i = 0; i < 33; i++) {
    const phase = hash(i, 372),
      upper = i >= 23,
      s = upper ? 0.604 + 0.244 * hash(i, 70) : 0.218 + 0.331 * hash(i, 5);
    const w = 196,
      h = 112,
      Z = new Float32Array(w * h);
    const lobes = [
      [96, 74, 72, 19, 16, 15],
      [57, 65, 35, 27, 29, 7],
      [101, 48, 37, 36, 37, 13],
      [132, 61, 31, 28, 27, 14],
      [158, 70, 23, 20, 21, 3],
      [33, 71, 18, 20, 19, 1],
      [85, 73, 26, 20, 22, 27],
      [121, 72, 23, 19, 18, 24],
    ];
    const radius = 7;
    for (const [cx, y0, rx, ry, rz, z] of lobes) {
      const cy = y0 + Math.round((hash(cx, i + 652) - 0.5) * 12);
      for (let y = Math.max(1, cy - ry); y <= Math.min(h - 2, cy + ry); y++)
        for (let x = cx - rx; x <= cx + rx; x++) {
          const q = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2;
          if (q <= 0) continue;
          const n = y * w + x,
            d = z + rz * Math.sqrt(q),
            d0 = Z[n];
          Z[n] =
            Math.max(d0, d) +
            Math.max(0, radius - Math.abs(d - d0)) ** 2 / (4 * radius);
        }
    }
    const longitude = upper
      ? (i - 23 + 0.813 + 0.086 * hash(i, 14)) / 10
      : (i + 0.46 + 0.32 * hash(i, 9)) / 23;
    const elevation = upper
      ? 0.291 + 0.107 * phase + 0.084 * (i % 2)
      : 0.091 + 0.124 * phase;
    const cx = width * longitude,
      cy = height * (1 - elevation);
    for (let y = 2; y < h - 2; y++)
      for (let x = 2; x < w - 2; x++) {
        const j = y * w + x,
          z = Z[j];
        if (!z) continue;
        const dx = (Z[j - 1] - Z[j + 1]) * 0.5,
          dy = (Z[j + w] - Z[j - w]) * 0.5;
        const k =
          (0.551 * dx + 0.774 * dy + 0.24) / Math.sqrt(1 + dx * dx + dy * dy);
        const shade = 0.345 + 0.51 * k + 0.24 * (1 - y / h);
        const X = (Math.floor(cx + (x - 98) * s * 1.394) + width) % width,
          Y = Math.floor(cy + (y - h * 0.55) * s * 0.94);
        if (Y < 0 || Y >= height) continue;
        const n = (Y * width + X) * 4;
        const u = Math.min(1, Math.max(0, shade));
        lane.data[n] = 155 + 114 * u;
        lane.data[n + 1] = 125 + 131 * u;
        lane.data[n + 2] = 113 + 135 * u;
        lane.data[n + 3] = 255;
        if (s * 1.394 > 1 && X < width - 1)
          lane.data.copyWithin(n + 4, n, n + 4);
      }
  }
  ctx.putImageData(lane, 0, 0);
}

const daylightBlue = new T.Color(0.505, 0.586, 0.716),
  cream = new T.Color(1.635, 1.057, 0.492),
  peach = new T.Color(2.33, 0.909, 0.377),
  late = new T.Color(0.55, 0.31, 0.49),
  fill = new T.Color("#ffefd9"),
  ground = new T.Color("#dca76d"),
  key = new T.Color("#ffdfa4");
export const climate = { value: new T.Vector4() };
export function studioDay(v, menu) {
  const u = v.skyUniforms,
    a = u.air.value;
  const [cloud, mist] = v.weather?.state || [0, 0];
  const sky = menu || v.dipped ? 0 : 1 - (v.subsurface || 0);
  const clear = sky * (1 - 0.8 * cloud) * (1 - 0.9 * mist);
  const [_, sand = 0, jungle = 0, snow = 0] = v.biome?.weights || [];
  const summer = clear * (1 - 0.54 * jungle - 0.81 * snow - 0.24 * sand);
  const day = T.MathUtils.smoothstep(a.x, 0.06, 0.55),
    soft = summer * day;
  climate.value.set(
    clear,
    summer,
    v.quality === "low" ? 0 : v.quality === "high" ? 2 : 1,
    sky,
  );
  if (!sky) return;
  u.top.value.lerp(daylightBlue, soft * 0.957).lerp(late, clear * a.y * 0.77);
  u.bottom.value.lerp(cream, 0.982 * soft).lerp(peach, clear * a.y * 0.76);
  v.scene.fog.color.copy(u.bottom.value);
  v.hemi.color.lerp(fill, soft * 0.5);
  v.hemi.groundColor.lerp(ground, soft * 0.94);
  v.hemi.intensity *= 1 - 0.081 * soft;
  v.sun.color.lerp(key, soft * 0.74);
  v.sun.intensity *= 1 + 0.49 * soft;
  const p = v.sun.position,
    t = v.sun.target.position;
  p.x += (p.x - t.x) * 0.472 * soft;
  p.y -= (p.y - t.y) * 0.38 * soft;
  p.z -= (p.z - t.z) * 0.29 * soft;
  v.sun.shadow.radius = 2.45 + 3.1 * soft;
  // Milk-coloured lobes with a warm underside and a cream light-catching rim.
  const clay = v.clouds.material;
  if (!clay.userData.bisque) {
    clay.userData.bisque = true;
    clay.onBeforeCompile = (s) => {
      s.uniforms.grade = climate;
      s.fragmentShader =
        "uniform vec4 grade;\n" +
        s.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
     vec3 n=normalize(normal*mat3(viewMatrix));
     vec3 lightAxis=normalize(directionalLights[0].direction*mat3(viewMatrix));
     float silver=dot(normal,normalize(vViewPosition));
     float height=smoothstep(-.73,.63,n.y);
     float sheen=smoothstep(-.49,.96,dot(n,lightAxis))*.47+.53*height;
     vec3 porcelain=mix(vec3(.481,.304,.184),vec3(2.46,1.94,1.42),sheen);
     porcelain+=pow(1.-max(0.,silver),2.)*vec3(.32,.24,.19)*(.17+.83*height);
     float morning=smoothstep(.25,.77,directionalLights[0].color.r);
     outgoingLight=mix(outgoingLight,porcelain,.82*grade.y*morning);
     #include <opaque_fragment>`,
        );
    };
  }
  clay.color.lerp(fill, 0.69 * soft);
  clay.emissive.multiplyScalar(1 - 0.57 * soft);
  clay.opacity = Math.min(1, clay.opacity + 0.07 * soft);
}

// An isolated sphere uses the game's sky shader, current time, clouds,
// weather and sun direction. The lower hemisphere provides a grassy bounce.
export function liveSky(v) {
  const scene = new T.Scene(),
    sky = v.sky;
  const mat = new T.ShaderMaterial({
    uniforms: sky.material.uniforms,
    side: T.BackSide,
    depthWrite: false,
    toneMapped: false,
    vertexShader: sky.material.vertexShader,
    fragmentShader: sky.material.fragmentShader.replace(
      "gl_FragColor=vec4(sky,1.);",
      `
     float below=smoothstep(-.30,.0,d.y);
     vec3 turf=bottom*vec3(.217,.217,.105);
     sky=mix(turf,sky,below);
     sky+=vec3(1.,.875,.62)*pow(toward,170.)*5.7*(1.-night)*clearAir;
     sky+=vec3(.35,.53,.86)*pow(lunar,340.)*1.37*night*clearAir;
     gl_FragColor=vec4(sky,1.);`,
    ),
  });
  const shell = new T.Mesh(new T.SphereGeometry(8, 24, 14), mat);
  shell.frustumCulled = false;
  scene.add(shell);
  return scene;
}
