import * as T from "three";
import { hash, bid, CHUNK } from "../data/index.js";
import { SightWindow } from "./sight-window.js";
import { atmosphere } from "./weather.js";

const TILE = 144;
// Paired faces of a tuft. One ribbon shows the bent stems, the other
// faces the light so petals remain visible from the top of a hill.
function ellipse(c, x, y, a, b, r, fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, a, b, r, 0, Math.PI * 2);
  c.fill();
}
function blade(c, x, y, h, d, w, a, b) {
  const t = c.createLinearGradient(x, y, x + d, y - h);
  t.addColorStop(0, a);
  t.addColorStop(1, b);
  c.fillStyle = t;
  c.beginPath();
  c.moveTo(x - w, y);
  c.quadraticCurveTo(x + d * 0.22 - w * 1.35, y - h * 0.77, x + d, y - h);
  c.quadraticCurveTo(x + d * 0.56 + w, y - h * 0.72, x + w, y);
  c.fill();
}
function daisy(c, x, y, s, col, squash) {
  c.save();
  c.translate(x, y);
  c.scale(s, s * squash);
  const count = 9;
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.13) * 2 * Math.PI) / count,
      dx = Math.cos(a),
      dy = Math.sin(a);
    ellipse(c, dx * 17, dy * 17 + 2, 15, 6.9, a, "#64361396");
    ellipse(c, dx * 17, dy * 17, 15, 6.9, a, col);
    ellipse(c, dx * 13, dy * 13, 8.4, 2.1, a, "#f0a44846");
  }
  ellipse(c, 0, 2, 11, 10, 0, "#bc560d");
  ellipse(c, 0, 0, 10.8, 10, 0, "#ffb51e");
  ellipse(c, -2, -3, 6, 5, 0, "#ffe670");
  c.restore();
}
function grain(c) {
  for (let i = 0; i < 5; i++) {
    const x = 14 + i * 28.4,
      y = 16 + hash(133, i) * 21,
      drift = hash(176, i) * 17 - 9;
    const dark = i % 3 ? "#723f18" : "#855120",
      lit = i % 3 ? "#ebc06b" : "#f6d793";
    blade(c, x - drift, 150, 139 - y, drift, 4, dark, "#deb65d");
    blade(
      c,
      x - drift * 0.71,
      134,
      42 + hash(i, 532) * 37,
      i % 2 ? 16 : -17,
      4,
      dark,
      "#ecc36a",
    );
    c.save();
    c.translate(x, y);
    c.rotate(drift * 0.019);
    for (let k = -1; k <= 1; k++)
      blade(c, 0, 5, 21 - hash(i, k) * 9, k * 5, 1, "#c97a2b", "#ffe19b");
    for (let k = 9; k >= 0; k--) {
      const sign = k % 2 ? 1 : -1,
        u = sign * 3,
        v = k * 5.2,
        r = sign * 0.64;
      ellipse(c, u, v + 1, 5.92, 10.35, r, dark);
      ellipse(c, u, v, 5.4, 9.34, r, "#be823e");
      ellipse(c, u + 1, v - 2, 4.42, 8.3, r, lit);
      ellipse(c, u + 1.5, v - 3, 1.75, 4.9, r, "#ffde94");
      if (k < 7)
        blade(c, u, v, 15 + hash(i, k) * 12, sign * 6, 0.75, lit, "#fff2ab");
    }
    c.restore();
  }
}
let sheets;
function flowerAtlas() {
  if (sheets) return sheets;
  const canvas = document.createElement("canvas");
  canvas.width = TILE * 8;
  canvas.height = TILE * 2;
  const ctx = canvas.getContext("2d");
  for (let n = 0; n < 8; n++) {
    ctx.save();
    ctx.translate(n * TILE, 0);
    ctx.beginPath();
    ctx.rect(0, 0, TILE, TILE * 2);
    ctx.clip();
    if (n === 7) grain(ctx);
    else {
      const c = ["#fff4e1", "#ffca39", "#ff98b3", "#add1ff"][n - 3];
      if (c) {
        blade(ctx, 72, 149, 139, 0, 4.5, "#40511e", "#7da037");
        blade(ctx, 73, 131, 63, -29, 7, "#355014", "#78a72f");
        blade(ctx, 72, 129, 41, 38, 6, "#374516", "#9ab93b");
      }
      const tall = n === 1 || n === 2;
      for (let i = 0; i < (c ? 13 : 28); i++) {
        const x = 38 + hash(n, i, 341) * 68,
          l = (tall ? 44 : 26) + hash(n, i, 928) * (c ? 32 : tall ? 79 : 86);
        const dx = (x - 72) * 0.42 + (hash(i, n, 18) - 0.5) * 38;
        blade(
          ctx,
          x,
          143,
          l,
          dx,
          tall ? 1.35 + 3.03 * hash(i, 8) : 0.6 + 2.1 * hash(i, 472),
          "#364214",
          ["#97b332", "#718f26", "#a9ad40", "#c0bc49", "#6c8627"][i % 5],
        );
      }
      if (c) {
        daisy(ctx, 72, 30, 1.04, c, 0.54);
        daisy(ctx, 72, TILE + 72, 1.89, c, 1);
      }
    }
    ctx.restore();
  }
  sheets = new T.CanvasTexture(canvas);
  sheets.colorSpace = T.SRGBColorSpace;
  sheets.anisotropy = 2;
  return sheets;
}

// Share the cutout in the main and shadow shaders. Older wheat meshes can
// have reversed UVs on the back face. Stem height comes from world Y.
export function blooms(s) {
  if (!s.fragmentShader.includes("varying vec3 editCellPosition;")) return;
  s.uniforms.florets = { value: flowerAtlas() };
  s.fragmentShader =
    "uniform sampler2D florets;\n" +
    s.fragmentShader.replace(
      "#include <alphamap_fragment>",
      `
   if((vSunnyTile>35.9 && vSunnyTile<37.1) || abs(vSunnyTile-42.)<.1){
      bool ripe=vSunnyTile>40.;
      float col=ripe?7.:floor(vSunnyTile+.5)-32.;
      float y=ripe?clamp(fract(editCellPosition.y+.002)/.92,.01,.99):vMapUv.y;
      vec2 sampleAt=vec2((col+.015+.97*vMapUv.x)/8.,.514+.478*y);
      vec2 sdx=dFdx(vMapUv)*vec2(.12,.48), sdy=dFdy(vMapUv)*vec2(.12,.48);
      diffuseColor=textureGrad(florets,sampleAt,sdx,sdy);
      if(ripe) {
        float shift=fract(52.982*fract(dot(floor(editCellPosition.xz),vec2(.06711,.00584))));
        diffuseColor.rgb*=mix(vec3(.219,.157,.097),vec3(.953,.915,.888),smoothstep(0.,.794,y))*(.824+.314*shift);
      }
   }
   #include <alphamap_fragment>`,
    );
}

// Standalone, bounded detail layer. No blocks, actors, hitboxes or saves.
const MAX = 1350;
function make(v) {
  const g = new T.BufferGeometry(),
    p = [],
    uv = [],
    ix = [];
  for (let j = 0; j < 3; j++) {
    const start = p.length / 3;
    if (j === 0) p.push(-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0);
    if (j === 1) p.push(0, 0, 0.5, 0, 0, -0.5, 0, 0.94, -0.5, 0, 0.94, 0.5);
    if (j === 2)
      p.push(
        -0.28,
        0.71,
        0.28,
        0.28,
        0.8,
        0.28,
        0.28,
        0.86,
        -0.28,
        -0.28,
        0.77,
        -0.28,
      );
    uv.push(0.012, 0.01, 0.988, 0.01, 0.988, 0.99, 0.012, 0.99);
    ix.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  g.setIndex(ix);
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const up = new Float32Array(p.length);
  for (let i = 1; i < up.length; i += 3) up[i] = 1;
  g.setAttribute("normal", new T.BufferAttribute(up, 3));
  g.setAttribute(
    "sprout",
    new T.InstancedBufferAttribute(new Float32Array(MAX), 1),
  );
  const mat = new T.MeshLambertMaterial({
    map: flowerAtlas(),
    side: T.DoubleSide,
    alphaTest: 0.29,
    alphaToCoverage: true,
  });
  const range = { value: 26 };
  mat.onBeforeCompile = (s) => {
    s.uniforms.coverTime = v.opaque.userData.time;
    s.uniforms.falloff = range;
    s.uniforms.wind = atmosphere;
    s.vertexShader =
      "uniform vec3 wind;uniform float falloff,coverTime;attribute float sprout;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
    vec3 root=instanceMatrix[3].xyz;
    float amount=1.-smoothstep(falloff-6.,falloff,length(root-cameraPosition));
    vec3 transformed=position;
    bool cap=gl_VertexID>=8;
    if(sprout>6.5) {
      // Three staggered ribbons, separated in depth and in height.
      // Use the blossom cap vertices for ears, so the budget stays fixed.
      float plane=floor(float(gl_VertexID)/4.);
      float tip=(uv.y-.01)/.98;
      float a=2.0944*plane;
      vec2 arc=vec2(cos(a),sin(a));
      transformed.xz=(uv.x-.5)*vec2(arc.y,-arc.x)+.335*arc;
      transformed.y=tip*(.959+.146*sin(1.07*root.x+2.11*root.z+plane*3.759));
      cap=false;
    } else if(cap&&sprout<2.5)transformed=vec3(0.);
    transformed.x+=transformed.y*wind.z*(.061+.049*wind.x)*sin(root.x*1.1+root.z+coverTime*2.4);
    vMapUv=(uv+vec2(sprout,cap?0.:1.))/vec2(8.,2.);
    transformed*=amount;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\nnormal=normalize(vNormal);",
      )
      .replace(
        "#include <opaque_fragment>",
        `
      outgoingLight*=vec3(.97,.94,.92);
      if(vMapUv.x>.876) {
        outgoingLight*=vec3(.81,.776,.7)*(.45+.56*smoothstep(.54,.871,vMapUv.y));
      }
      #include <opaque_fragment>`,
      );
  };
  const m = new T.InstancedMesh(g, mat, MAX);
  m.userData.range = range;
  m.count = 0;
  m.receiveShadow = true;
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  v.scene.add(m);
  return m;
}
const brush = new T.Object3D(),
  offsets = [];
for (let i = -26; i <= 26; i++)
  for (let j = -26; j <= 26; j++) {
    const r = i * i + j * j;
    if (r <= 676) offsets.push([i, j, r]);
  }
offsets.sort((a, b) => a[2] - b[2]);
export function flowerbed(v, player, w, menu) {
  let m = v.florets;
  const s = v.shore;
  if (
    !s ||
    menu ||
    v.quality === "low" ||
    v.dipped ||
    v.subsurface > 0.6 ||
    !w
  ) {
    if (m) m.visible = false;
    return;
  }
  if (!m) m = v.florets = make(v);
  m.visible = true;
  const x0 = Math.floor(player.p.x),
    z0 = Math.floor(player.p.z),
    data = s.texture.image;
  const win = (m.userData.facing ??= new SightWindow());
  win.follow(v.camera);
  const high = v.quality === "high",
    radius = high ? 26 : 17;
  const key = [
    x0,
    z0,
    win.epoch,
    s.epoch,
    s.texture.version,
    radius,
    w.changed,
  ].join("/");
  if (m.userData.key === key) return;
  m.userData.key = key;
  m.userData.range.value = radius;
  const k = m.geometry.attributes.sprout,
    candidate = [0, 0, 0, 1.42];
  let count = 0;
  for (const [a, b, r] of offsets) {
    if (r > radius * radius || count >= (high ? MAX : 520)) break;
    const x = x0 + a,
      z = z0 + b,
      i = x - s.x * CHUNK,
      j = z - s.z * CHUNK;
    const offset = (i + j * data.width) * 4;
    const type = data.data[offset + 3],
      h = data.data[offset];
    if (type !== 1 && type !== 90 && type !== 40) continue;
    const crop = type === 40;
    const t = hash(x, z, 402);
    if (!crop && t > (high ? 0.83 : 0.54)) continue;
    candidate[0] = x + 0.5;
    candidate[1] = h + 0.4;
    candidate[2] = z + 0.5;
    if (win.hidden(candidate, 0, 15)) continue;
    const block = bid(w.get(x, h, z));
    if (crop ? block !== 42 : block !== 0) continue;
    const size = hash(x, z, 102),
      choice = hash(x, z, 88);
    const flower = !crop && choice > 0.659;
    k.setX(
      count,
      crop
        ? 7
        : flower
          ? choice > 0.977
            ? 6
            : choice > 0.932
              ? 5
              : choice > 0.842
                ? 4
                : 3
          : t < 0.37
            ? 0
            : choice < 0.33
              ? 2
              : 1,
    );
    const wide = crop
      ? 0.748
      : flower
        ? 0.439 + 0.395 * size
        : 0.523 + 0.472 * size;
    const y = crop
      ? 0.92
      : flower
        ? 0.244 + 0.245 * size
        : 0.109 + 0.205 * size;
    brush.scale.set(wide, y, wide);
    brush.position.set(
      x + 0.12 + 0.76 * hash(x, z, 353),
      h + 0.004,
      z + 0.12 + 0.76 * hash(x, z, 622),
    );
    if (crop)
      brush.position.set(
        x + 0.458 + 0.084 * hash(x, z, 353),
        h - 0.052,
        z + 0.458 + 0.084 * hash(x, z, 622),
      );
    brush.rotation.y = 6.283 * hash(x, z, 59);
    brush.updateMatrix();
    m.setMatrixAt(count++, brush.matrix);
  }
  m.count = count;
  m.instanceMatrix.needsUpdate = true;
  k.needsUpdate = true;
}
