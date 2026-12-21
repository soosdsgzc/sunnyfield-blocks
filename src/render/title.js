import * as T from "three";

// A separate, small instanced diorama. It never writes to the playable terrain.
export function makeTitle() {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-20, 20, 14, -14, 0.1, 180);
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}",
      fragmentShader: `varying vec2 v;
 void main(){
 vec3 a=mix(vec3(1.,.946,.756),vec3(.46,.863,1.),smoothstep(.0,.8,v.y));
 a=mix(a,vec3(.21,.677,.976),smoothstep(.62,1.1,v.y));
 float light=max(0.,1.-length((v-vec2(.21,.56))*vec2(1.45,1.5)));
 gl_FragColor=vec4(mix(a,vec3(.98,1.,.878),light*light*.66),1.);
 }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1000;
  scene.add(sky);
  let seed = 97;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const geometry = new T.BoxGeometry(),
    shades = [];
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 4; j++) {
      const f = [0.62, 0.73, 1.13, 0.54, 0.92, 0.8][i];
      shades.push(f, f, f * (i === 0 ? 1.18 : 1));
    }
  geometry.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
  });
  let parts = [];
  function B(x, y, z, w, h, d, c) {
    parts.push([x, y, z, w, h, d, c]);
  }
  function group() {
    const o = new T.InstancedMesh(geometry, material, parts.length);
    parts.forEach(([x, y, z, w, h, d, c], i) => {
      o.setMatrixAt(i, new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
      o.setColorAt(i, new T.Color(c));
    });
    scene.add(o);
    parts = [];
    return o;
  }
  const wood = "#98502d",
    trim = "#633633",
    milk = "#fff2ce",
    gold = "#ffbb29",
    glass = "#58dce7";
  const water = [];
  for (let x = -9; x <= 9; x++)
    for (let z = -8; z <= 8; z++) {
      const r = Math.hypot(x, z * 1.13);
      if (r > 8.95 + rand() * 0.85) continue;
      const river = (x === 4 || x === 5) && z >= -2;
      const h = 1 + Math.floor((10 - r) * 0.73 + rand() * 2);
      B(x, -h * 0.5 - 0.15, z, 1.002, h, 1.002, r > 7 ? "#b96c3c" : "#835050");
      B(
        x,
        -0.12,
        z,
        1.015,
        0.38,
        1.015,
        river ? "#34cced" : rand() < 0.3 ? "#90d745" : "#a6dd4d",
      );
      if (r > 7) {
        B(x, -0.48, z, 1.024, 0.17 + rand() * 0.6, 1.024, "#78b143");
        B(
          x,
          -h - 0.45,
          z,
          0.99,
          1 + rand() * 1.85,
          0.99,
          rand() < 0.45 ? "#676682" : "#827983",
        );
        for (let k = 0; k < 2; k++)
          B(
            x + (rand() - 0.5) * 0.7,
            -1 - rand(),
            z + 0.51,
            0.25,
            0.22,
            0.045,
            "#ec9c50",
          );
      }
      if (river) {
        water[x] = z;
        continue;
      }
      if (z > 1 && Math.abs(x + 1) < 1.7) {
        B(x, 0.1, z, 0.96, 0.1, 0.96, rand() > 0.4 ? "#ffd496" : "#edb877");
        continue;
      }
      if (rand() < 0.55) {
        B(x + 0.12, 0.08, z, 0.3, 0.05, 0.15, "#d6eb64");
        B(x - 0.23, 0.08, z + 0.19, 0.23, 0.055, 0.17, "#6dbc46");
      }
      if (rand() > 0.82 && r > 4) {
        B(x, 0.37, z, 0.08, 0.61, 0.08, "#479145");
        B(
          x,
          0.67,
          z,
          0.36,
          0.34,
          0.34,
          ["#ff6b50", milk, gold, "#ff91ab"][Math.floor(rand() * 4)],
        );
        B(x + 0.09, 0.66, z + 0.166, 0.15, 0.16, 0.07, gold);
      }
    }
  for (const x of [4, 5]) {
    const z = water[x],
      h = x === 4 ? 8 : 6.7;
    B(x, -h / 2, z + 0.48, 0.98, h, 0.6, "#22b9ec");
    B(x, 0.02, z + 0.48, 1, 0.16, 0.64, "#baf9ff");
    for (let k = 0; k < 5; k++)
      B(
        x + rand() * 0.8 - 0.4,
        -rand() * h,
        z + 0.8,
        0.1,
        0.45 + rand(),
        0.05,
        "#79f1ff",
      );
  }
  function tree(x, z, h, s, lime) {
    B(x, h / 2, z, 0.72, h, 0.72, wood);
    for (const [a, b, c, r] of [
      [0, 0, 0, 3.1],
      [-1.45, 0.23, 0, 2.1],
      [1.4, 0.61, 0.2, 2.22],
      [0, 0.48, 1.06, 2.4],
      [0, 1.84, 0, 2.37],
      [0.49, 2.66, -0.12, 1.6],
    ]) {
      const color = lime
        ? ["#599e37", "#85c93e", "#b6df47"]
        : ["#197d58", "#25ac64", "#78ce48"];
      B(
        x + a * s,
        h + b * s,
        z + c * s,
        r * s,
        r * 0.82 * s,
        r * s,
        color[b < 0.4 ? 0 : b > 1.5 ? 2 : 1],
      );
      for (let j = 0; j < 3; j++)
        B(
          x + (a + (rand() - 0.5) * r) * s,
          h + (b + rand() * 0.31) * s,
          z + (c + r * 0.51) * s,
          0.36 * s,
          0.36 * s,
          0.23 * s,
          rand() < 0.2 ? "#ff734a" : color[2],
        );
    }
  }
  tree(-5.75, -2.4, 4.6, 1.22, false);
  tree(-3, -5.5, 5.1, 1, true);
  tree(5.55, -3.5, 5.15, 1.23, true);
  tree(7.5, 0.15, 3.1, 0.72, false);
  // Cottage, stepped slate shadows, dormer trim and a lit round loft window.
  B(0, 2.28, -1.42, 6.8, 4.42, 5.9, "#ffdda1");
  for (const x of [-3.31, 3.31])
    for (const z of [-4.31, 1.49]) B(x, 2.37, z, 0.43, 4.72, 0.43, wood);
  for (const y of [0.46, 4.27]) B(0, y, -1.45, 7.28, 0.36, 6.37, trim);
  for (let i = 0; i < 6; i++) {
    const y = 4.62 + i * 0.61,
      w = 7.2 - i * 1.25;
    B(0, y, -1.46, w, 0.68, 5.9, "#ffdf9f");
    for (const a of [-1, 1]) {
      const x = a * (4 - i * 0.69);
      B(x, y - 0.18, -1.47, 1, 0.31, 7.83, trim);
      B(x, y + 0.14, -1.47, 1, 0.44, 7.9, "#dd4633");
      for (let j = 0; j < 8; j++)
        B(
          x,
          y + 0.362,
          -4.91 + j * 0.99,
          1.02,
          0.17,
          0.98,
          rand() < 0.5 ? "#ff6a37" : "#ff813d",
        );
      B(x, y + 0.02, 2.53, 1, 0.58, 0.24, "#ffcc72");
    }
  }
  B(0, 8.22, -1.47, 1.16, 0.44, 8.04, "#ff9c48");
  B(2.11, 7.55, -3, 1, 2.92, 1.05, "#a45243");
  B(2.11, 9, -3, 1.33, 0.42, 1.39, trim);
  for (const [x, y, z] of [
    [-2.34, 2.37, 1.63],
    [1.68, 2.37, 1.63],
    [0, 5.48, 1.63],
  ]) {
    B(x, y, z, 1.54, 1.74, 0.31, wood);
    B(x, y, z + 0.15, 1.2, 1.36, 0.12, glass);
    B(x, y, z + 0.25, 0.11, 1.41, 0.14, milk);
    B(x, y, z + 0.25, 1.28, 0.11, 0.14, milk);
    B(x, y - 0.94, z + 0.15, 1.83, 0.18, 0.6, trim);
    for (const s of [-1, 1])
      B(x + s * 0.34, y + 0.22, z + 0.22, 0.12, 0.28, 0.05, "#cbfffe");
  }
  B(-0.58, 1.75, 1.64, 1.62, 3.43, 0.27, trim);
  B(-0.58, 1.74, 1.83, 1.29, 3.1, 0.21, "#148c85");
  B(-0.58, 2.4, 1.98, 0.82, 0.74, 0.1, "#fff2a2");
  B(-0.15, 1.37, 2, 0.2, 0.2, 0.18, gold);
  B(-0.62, 0.15, 2.21, 2.45, 0.29, 0.95, wood);
  for (const z of [-2.9, 0.12]) {
    B(3.43, 2.23, z, 0.18, 1.78, 1.71, trim);
    B(3.55, 2.23, z, 0.11, 1.41, 1.33, glass);
    B(3.62, 2.23, z, 0.13, 1.41, 0.12, milk);
  }
  for (let j = 0; j < 4; j++) B(3.4 + j, 0.27, 2.9, 1, 0.25, 1.78, wood);
  for (const x of [-6, -5, -4, -3, 2, 3]) {
    B(x, 0.65, 4.6, 0.22, 1.32, 0.25, wood);
    B(x, 1.32, 4.6, 0.25, 0.13, 0.29, "#ffc378");
  }
  for (const y of [0.43, 0.97]) {
    B(-4.5, y, 4.6, 3.2, 0.18, 0.16, "#ce8043");
    B(2.5, y, 4.6, 1.2, 0.18, 0.16, "#ce8043");
  }
  function sheep(x, z, scale) {
    const b = (a, y, d, w, h, l, c) =>
      B(
        x + a * scale,
        y * scale,
        z + d * scale,
        w * scale,
        h * scale,
        l * scale,
        c,
      );
    b(0, 0.74, 0, 1.29, 0.93, 1.72, milk);
    b(0.1, 0.99, 0.82, 0.95, 0.82, 0.64, "#f9b987");
    b(0.1, 1.39, 0.78, 1.11, 0.28, 0.85, "#fffbed");
    for (const a of [-1, 1]) {
      b(0.1 + a * 0.241, 1, 1.15, 0.11, 0.17, 0.066, trim);
      b(0.1 + a * 0.501, 1.2, 0.77, 0.25, 0.19, 0.23, "#b87854");
      for (const d of [-1, 1])
        b(a * 0.39, 0.22, d * 0.52, 0.24, 0.45, 0.24, trim);
    }
  }
  sheep(-3.8, 3.27, 1.05);
  sheep(-5.38, 2.84, 0.68);
  // Little explorer with a pumpkin-coloured hat, boots and a satchel.
  const hero = (x, y, z, w, h, d, c) => B(x + 0.67, y, z + 5.95, w, h, d, c);
  for (const s of [-1, 1]) {
    hero(s * 0.24, 0.49, 0, 0.42, 0.82, 0.46, "#315077");
    hero(s * 0.24, 0.21, 0.073, 0.43, 0.33, 0.61, trim);
    hero(s * 0.64, 1.21, 0, 0.33, 0.82, 0.56, "#ffac36");
    hero(s * 0.64, 0.81, 0, 0.32, 0.34, 0.47, "#ffb57e");
  }
  hero(0, 1.25, 0, 0.98, 1.15, 0.66, "#208a88");
  hero(0, 1.69, 0, 1.15, 0.29, 0.8, "#e34e2f");
  hero(0, 2.31, 0, 1.38, 1.22, 1.23, "#ffc085");
  hero(0, 2.61, -0.14, 1.49, 1.05, 1.23, trim);
  hero(0, 2.97, 0, 1.76, 0.36, 1.66, gold);
  hero(0, 3.27, 0, 1.31, 0.4, 1.33, "#ffdb59");
  for (const s of [-1, 1]) {
    hero(s * 0.31, 2.27, 0.621, 0.13, 0.23, 0.067, "#383139");
    hero(s * 0.45, 2.09, 0.628, 0.25, 0.102, 0.08, "#f68366");
  }
  const land = group();
  for (let j = 0; j < 3; j++)
    B(
      j * 0.47,
      j * 0.98,
      0,
      0.59 + j * 0.24,
      0.62 + j * 0.24,
      0.67 + j * 0.29,
      "#fffdf0",
    );
  const smoke = group();
  for (let j = 0; j < 8; j++) {
    const w = [1.2, 2.1, 2.8, 3.18, 3.24, 3.08, 2.56, 1.76][j];
    B(0, j * 0.39, 0, w, 0.42, w, j % 3 === 1 ? milk : "#ff7552");
    B(0, j * 0.39, w / 2, 0.55, 0.44, 0.067, "#ffcd46");
  }
  for (const i of [-1, 1]) B(i * 0.52, -0.7, 0, 0.064, 1.59, 0.09, trim);
  B(0, -1.67, 0, 1.38, 0.79, 1.12, wood);
  B(0, -1.3, 0, 1.51, 0.17, 1.18, gold);
  const balloon = group();
  for (let n = 0; n < 24; n++) {
    const x = rand() * 66 - 42,
      y = rand() * 42 - 20,
      z = -13 - rand() * 14;
    for (let j = 0; j < 5; j++)
      B(
        x + j * 1.5,
        y + rand() * 1.4,
        z + rand() * 1.4,
        2 + rand() * 3,
        0.72 + rand() * 1.56,
        2.2,
        n % 3 ? "#fffdf0" : "#dcf6ff",
      );
  }
  const clouds = group();
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (renderer, aspect, t) => {
    if (still) t = 0;
    const h = Math.max(26, 38 / aspect),
      w = h * aspect;
    Object.assign(camera, {
      left: -w * 0.697,
      right: w * 0.303,
      top: h * 0.54,
      bottom: -h * 0.46,
    });
    camera.position.set(13 + Math.sin(t * 0.18) * 1.1, 14, 31);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    land.position.y = Math.sin(t * 0.86) * 0.17;
    smoke.position.set(2, 9.92 + 0.36 * Math.sin(t * 1.2), -3);
    clouds.position.x = 2.1 * Math.sin(t * 0.17);
    balloon.position.set(-12, 6 + 0.43 * Math.sin(t * 0.7), -4);
    renderer.render(scene, camera);
  };
}
