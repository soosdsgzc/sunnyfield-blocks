import * as T from "three";
import { bid } from "../data/index.js";
export const atmosphere = { value: new T.Vector3() };
const moods = {
  sun: [0, 0, 0, 0],
  cloud: [0.53, 0.08, 0, 0],
  rain: [0.69, 0.26, 0.62, 0],
  storm: [0.9, 0.49, 1, 0],
  snow: [0.38, 0.46, 0, 1],
  mist: [0.23, 0.92, 0, 0],
};
const cycle = [
  "sun",
  "cloud",
  "rain",
  "sun",
  "mist",
  "cloud",
  "storm",
  "cloud",
];
const names = {
  sun: "晴天",
  cloud: "多云",
  rain: "小雨",
  storm: "雷雨",
  snow: "飘雪",
  mist: "薄雾",
};
const fract = (x) => x - Math.floor(x);
function create(scene) {
  const geo = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(1100 * 3), 3),
    kinds = new T.BufferAttribute(new Float32Array(1100), 1);
  geo.setAttribute("position", positions);
  geo.setAttribute("kind", kinds);
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uDpr: { value: 1 }, uTime: { value: 0 } },
    vertexShader: `uniform float uDpr,uTime;attribute float kind;varying float k,pulse;void main(){k=kind;
    pulse=.5+.5*sin(uTime*2.9+float(gl_VertexID)*2.39996);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float size=k<.5?155.:k<1.5?55.:k<2.5?52.:k<3.5?135.:k<4.5?115.:75.;if(k==2.)size*=1.12+.49*pulse;gl_PointSize=uDpr*clamp(size/max(.8,-p.z),2.,52.);}`,
    fragmentShader: `varying float k,pulse;void main(){vec2 uv=gl_PointCoord-.5;float r=length(uv);vec4 c;
 if(k<.5){if(abs(uv.x-.13*uv.y)>.043)discard;c=vec4(.75,.9,1.,.6);}
 else if(k<1.5){if(r>.45)discard;c=vec4(1.,1.,1.,.95);}
 else if(k<2.5){if(r>.5)discard;c=vec4(vec3(1.48,1.08,.24)*(.84+.65*pulse),(.59+.41*pulse)*(1.-smoothstep(.11,.5,r)));}
 else if(k<3.5){if(length(vec2(abs(uv.x)-.218,uv.y+.085*sin(uv.x*4.)))>.216)discard;c=vec4(1.,.61,.16,.96);}
 else if(k<4.5){if(abs(uv.x+uv.y)>.24||r>.42)discard;c=vec4(.96,.68,.19,.84);}
 else if(k>6.5){if(r>.47)discard;c=vec4(.79,.99,1.,.06+.43*smoothstep(.31,.45,r)+.55*(1.-smoothstep(.02,.115,length(uv+vec2(.13,.22)))));}
 else if(k>5.5){if(abs(uv.y)>.155||r>.46)discard;c=vec4(.84,1.,1.,.83);}
 else{if(abs(uv.x)>.13||r>.43)discard;c=vec4(.66,.87,1.,.86);}
 gl_FragColor=c;}`,
  });
  const points = new T.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  return {
    positions,
    kinds,
    points,
    state: [0, 0, 0, 0],
    flora: [],
    scan: -1,
    sound: 0,
  };
}
function scan(w, g, p) {
  w.flora = [];

  w.shore = [];
  for (let i = -13; i <= 13; i++)
    for (let j = -13; j <= 13; j++) {
      const x = Math.floor(p.x) + i,
        z = Math.floor(p.z) + j;
      for (let y = Math.round(p.y) + 8; y > p.y - 4; y--) {
        const id = bid(g.world.get(x, y, z));
        if (!id) continue;
        if (id === 35 && w.shore.length < 90)
          for (const [dx, dz] of [
            [1, 0],
            [0, 1],
            [-1, 0],
            [0, -1],
          ]) {
            const near = bid(g.world.get(x + dx, y, z + dz));
            if (near && near !== 35) {
              w.shore.push([x + 0.5, y + 0.92, z + 0.5, dx, dz]);
              break;
            }
          }
        if (
          id === 36 ||
          id === 37 ||
          id === 47 ||
          id === 13 ||
          id === 14 ||
          id === 53 ||
          id === 54
        )
          w.flora.push({
            x: x + 0.5,
            y: y + 0.9,
            z: z + 0.5,
            leaf: ![36, 37, 47].includes(id),
          });
        break;
      }
    }
}
export function weather(v, g, dt, menu, enabled) {
  const w = (v.weather ??= create(v.scene)),
    p = g.player.p,
    area = g.biome?.id,
    t = g.elapsed,
    low = v.quality === "low";
  const { uDpr, uTime } = w.points.material.uniforms;
  uDpr.value = v.renderer.getPixelRatio();
  uTime.value = t;
  const mountain = area === "mountain" && p.y >= 98,
    cave = area === "cave",
    off = menu || !enabled || v.dipped;
  let name = w.force || cycle[(Math.floor(t / 88) * (g.seed % 2 ? 3 : 1)) % 8];
  if (mountain && ["rain", "storm"].includes(name)) name = "snow";
  if (!mountain && name === "snow") name = "cloud";
  // Keep the surface weather available to the submerged lighting model.
  v.skyUniforms.waterSun.value = cave
    ? 0
    : !enabled
      ? 1
      : 1 - 0.9 * moods[name][0];
  if (cave || off) name = "sun";
  if (w.name !== name && w.name && !off && !cave && !w.force && t > 3)
    g.tell("天气 · " + names[name]);
  w.name = name;
  const mix = w.force ? 1 : 1 - Math.exp(-dt * 0.58);
  w.state = w.state.map((v, i) =>
    off || cave ? 0 : v + (moods[name][i] - v) * mix,
  );
  const [cloud, haze, rain, snow] = w.state;
  g.rain = rain;
  atmosphere.value.set(
    rain,
    off ? 0 : Math.sin(t / 630) * 0.19,
    off || low ? 0 : 1,
  );
  w.points.visible = false;
  if (!w.bolt) {
    const geom = new T.BufferGeometry().setFromPoints(
      [
        [0, 9, 0],
        [-1.9, 4, 0],
        [0.4, 4, 0],
        [-2.6, 0, 0],
      ].map((a) => new T.Vector3(...a)),
    );
    w.bolt = new T.Line(
      geom,
      new T.LineBasicMaterial({
        color: 0xfffcd2,
        fog: false,
        transparent: true,
      }),
    );
    v.scene.add(w.bolt);
  }
  w.bolt.visible = false;
  v.sunOrb.visible = true;
  v.clouds.material.color.set("#fff7df");
  if (v.dipped && !menu && !low) {
    let n = 0;
    for (let i = 0; i < 48; i++) {
      const y =
        p.y - 0.35 + fract(i * 0.773 + t * (0.18 + 0.013 * (i % 7))) * 3;
      const x =
        p.x + Math.sin(i * 39.1) * (1 + (i % 4)) + Math.sin(t + i) * 0.11;
      const z = p.z + Math.cos(i * 18.2) * (1 + (i % 4));
      if (
        bid(g.world.get(Math.floor(x), Math.floor(y + 0.15), Math.floor(z))) !==
        35
      )
        continue;
      w.positions.setXYZ(n, x, y, z);
      w.kinds.setX(n++, 7);
    }
    w.points.visible = n > 0;
    w.positions.needsUpdate = w.kinds.needsUpdate = true;
    w.points.geometry.setDrawRange(0, n);
  }
  if (off) return;
  const day = g.time > 0.246 && g.time < 0.754;
  if (cloud + haze > 0.001) {
    const flash =
      name === "storm"
        ? Math.pow(Math.max(0, Math.cos(t * 0.66)), 85) * 0.5
        : 0;
    const grey = new T.Color(day ? "#9eb4ca" : "#29365c");
    if (flash > 0.08) {
      w.bolt.position.set(p.x + 9, p.y + 6, p.z - 37);
      w.bolt.visible = true;
      w.bolt.material.opacity = flash * 1.7;
    }
    v.skyUniforms.top.value.lerp(grey, cloud).multiplyScalar(1 + flash);
    v.skyUniforms.bottom.value.lerp(grey, haze * 0.79);
    v.scene.fog.color.copy(v.skyUniforms.bottom.value);
    v.scene.fog.near *= 1 - 0.92 * haze;
    v.scene.fog.far *= 1 - 0.68 * haze;
    v.sun.intensity *= 1 - 0.78 * cloud;
    v.hemi.intensity *= 1 - 0.26 * cloud + flash;
    v.clouds.material.color.set(day ? "#ffffff" : "#8794b0").lerp(grey, cloud);
    v.sunOrb.visible = cloud < 0.7;
  }
  if (!cave && (t > w.scan || t < w.scan - 4)) {
    scan(w, g, p);
    w.scan = t + 2.1;
  }
  let n = 0;
  function dot(x, y, z, k) {
    if (n >= 1100) return;
    w.positions.setXYZ(n, x, y, z);
    w.kinds.setX(n++, k);
  }
  const count = Math.floor(
    (low ? 165 : v.quality === "high" ? 920 : 620) * Math.max(rain, snow),
  );
  const roof =
    count &&
    g.world.top(Math.floor(p.x), Math.floor(p.z)) > p.y + 2 &&
    !mountain;
  if (!roof)
    for (let i = 0; i < count; i++) {
      const flake = i < (count * snow) / (snow + rain);
      const phase = fract(i * 0.618033 + t * (flake ? 0.118 : 1.35));
      const x =
          p.x +
          fract(i * 0.34572) * 19 -
          9.5 +
          (flake ? Math.sin(i + t) : phase),
        z = p.z + fract(i * 0.178132) * 19 - 9.5;
      dot(x, p.y + 10 - phase * 13, z, flake ? 1 : 0);
    }
  if (cave) {
    for (let i = 0; i < (low ? 4 : 22); i++)
      dot(
        p.x + fract(i * 0.711) * 12 - 6,
        p.y + 6 - 7 * fract(t * 0.48 + i * 0.48),
        p.z + fract(i * 0.377) * 12 - 6,
        5,
      );
  } else if (!day && rain < 0.1 && area !== "mountain") {
    for (let i = 0; i < (low ? 12 : 76); i++)
      dot(
        p.x + Math.sin(i * 135.2) * 14 + Math.sin(t + i),
        p.y + 1.6 + Math.sin(t * 0.6 + i) * 1.4,
        p.z + Math.cos(89 * i) * 14,
        2,
      );
  } else if (day && rain < 0.05 && !low) {
    for (let i = 0; i < Math.min(60, w.flora.length); i++) {
      const s = w.flora[i];
      if (s.leaf && i % 7) continue;
      dot(
        s.x + Math.cos(t + i),
        s.y +
          (s.leaf
            ? -4 * fract(t * 0.17 + i * 0.17)
            : 0.25 + 0.2 * Math.sin(4 * t + i)),
        s.z + Math.sin(t + i),
        s.leaf ? 4 : 3,
      );
    }
  }
  if (!low && !cave)
    for (const [x, y, z, dx, dz] of w.shore || []) {
      const phase = Math.sin(t * 2.7 + x + z);
      if (phase > -0.62)
        dot(
          x + dx * (0.31 + phase * 0.12),
          y,
          z + dz * (0.31 + phase * 0.12),
          6,
        );
    }
  w.points.visible = !!n;
  w.positions.needsUpdate = w.kinds.needsUpdate = true;
  w.points.geometry.setDrawRange(0, n);
  const a = g.audio;
  if (a?.ctx && a.playing && (t >= w.sound || t < w.sound - 8)) {
    const at = a.ctx.currentTime;
    if (!roof && rain > 0.08) {
      a.noiseSound(at, 0.76, 3800, 0.185 * rain, "ambient");
      a.noiseSound(at + 0.21, 0.68, 1400, 0.128 * rain, "ambient");
      if (name === "storm" && Math.cos(t * 0.66) > 0.993)
        a.noiseSound(at + 0.45, 0.89, 170, 0.23, "ambient");
      w.sound = t + 0.26;
    } else {
      if (cave) {
        a.tone(920, at, 0.21, 0.048, "sine", "ambient", 480);
        a.tone(780, at + 0.17, 0.24, 0.022, "sine", "ambient", 570);
      } else if (day && ["jungle", "meadow"].includes(area))
        for (let i = 0; i < (area === "jungle" ? 4 : 2); i++)
          a.tone(
            1380 + i * 180,
            at + i * 0.13,
            0.15,
            0.018,
            "sine",
            "ambient",
            1830 + i * 200,
          );
      else
        a.noiseSound(
          at,
          0.84,
          area === "mountain" ? 830 : area === "desert" ? 435 : 1240,
          0.084,
          "ambient",
        );
      w.sound = t + (cave ? 2.7 : 5.5);
    }
  }
}
