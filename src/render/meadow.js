import * as T from "three";
import { bid, hash } from "../data/index.js";
import { TOY } from "./performance.js";
import { atmosphere } from "./weather.js";

// Crossed petals, pebbles and grass use one instance buffer and one draw.
function createCover(v) {
  const geo = new T.BufferGeometry();
  const blades = [],
    rock = [],
    tint = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.571 + 0.23,
      b = a + 1.571,
      x = Math.cos(a),
      z = Math.sin(a);
    blades.push(
      x * 0.19,
      0,
      z * 0.19,
      x * 0.19 - z * 0.31,
      0,
      z * 0.19 + x * 0.31,
      x * 0.55,
      0.67 + 0.16 * (i % 3),
      z * 0.55,
    );
    rock.push(
      x * 0.58,
      0,
      z * 0.58,
      Math.cos(b) * 0.58,
      0,
      Math.sin(b) * 0.58,
      0.06,
      0.49,
      0.04,
    );
    tint.push(0.59, 0.78, 0.54, 0.68, 0.86, 0.61, 1.16, 1.16, 0.97);
  }
  for (const [x, z] of [
    [0.26, 0],
    [0, 0.26],
  ]) {
    blades.push(-x, 1.14, -z, x, 1.14, z, 0, 0.67, 0);
    rock.push(0, 0, 0, 0, 0, 0, 0, 0, 0);
    tint.push(1, 1, 1, 1, 1, 1, 0.97, 0.58, 0.24);
  }
  geo.setAttribute("position", new T.Float32BufferAttribute(blades, 3));
  geo.setAttribute("rock", new T.Float32BufferAttribute(rock, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  geo.setAttribute(
    "normal",
    new T.Float32BufferAttribute(
      Array.from({ length: blades.length }, (_, i) => +(i % 3 === 1)),
      3,
    ),
  );
  const kind = new T.InstancedBufferAttribute(new Float32Array(450), 1);
  geo.setAttribute("species", kind);
  const mat = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  const radius = { value: 16 };
  geo.userData.radius = radius;
  mat.onBeforeCompile = (s) => {
    // Upright blades borrow the ground normal on both sides. Turning their
    // normal downward on back faces would leave black wedges beside lamps.
    s.fragmentShader =
      "varying float vHeight;\n" +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
       #include <color_fragment>
       // Only the top of each flower inherits the pastel instance colour.
       if(vHeight>=0.){
          vec3 stem=vec3(.14,.37,.045)*(.67+.34*vHeight);
          diffuseColor.rgb=mix(stem,diffuseColor.rgb,smoothstep(.70,.83,vHeight));
       }`,
        )
        .replace(
          "#include <normal_fragment_begin>",
          "#include <normal_fragment_begin>\nnormal=normalize(vNormal);",
        );
    s.uniforms.coverTime = v.opaque.userData.time;
    s.uniforms.coverRadius = radius;
    s.uniforms.wind = atmosphere;
    s.vertexShader =
      "uniform float coverRadius;attribute vec3 rock;varying float vHeight; attribute float species; uniform vec3 wind; uniform float coverTime;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
    vec3 transformed=position;
    vHeight=species>2.5?(gl_VertexID>=12?position.y:min(.68,position.y)):-1.;
    vec3 root=instanceMatrix[3].xyz;
    if(gl_VertexID>=12 && species<2.5)transformed=vec3(0.);
    else if(species>1.5&&species<2.5)transformed=rock;
    else{
     if(species>.5 && gl_VertexID<12)transformed.xz*=1.42;
     transformed.x+=transformed.y*wind.z*(.12+.16*wind.x)*sin(root.x*1.1+root.z+coverTime*2.4);
    }
    transformed*=1.-smoothstep(coverRadius-5.,coverRadius,length(root-cameraPosition));
   `,
      );
  };
  const m = new T.InstancedMesh(geo, mat, 450);
  m.frustumCulled = false;
  m.receiveShadow = true;
  m.count = 0;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  v.scene.add(m);
  return m;
}
const temp = new T.Object3D(),
  color = new T.Color();
export function meadow(v, player, w, menu) {
  let m = v.meadow;
  if (menu || !w || v.quality === "low" || v.dipped || v.subsurface > 0.6) {
    if (m) m.visible = false;
    return;
  }
  if (!m) m = v.meadow = createCover(v);
  const p = player.p,
    px = Math.floor(p.x),
    py = Math.floor(p.y),
    pz = Math.floor(p.z);
  m.visible = true;
  const key = [
    px,
    py,
    pz,
    v.quality,
    w.epoch,
    w.metrics.invalidated,
    w.chunks.size,
  ].join("/");
  if (m.userData.last === key && v.elapsed < m.userData.recheck) return;
  m.userData.recheck = v.elapsed + 1.1;
  m.userData.last = key;
  const kind = m.geometry.attributes.species;
  let n = 0;
  const { radius, grass: cap, density } = TOY[v.quality];
  m.geometry.userData.radius.value = radius;
  // Select by stable world hashes, so moving and undoing edits never reshuffle a patch.
  for (let i = -radius; i <= radius; i++)
    for (let j = -radius; j <= radius; j++) {
      if (i * i + j * j > radius * radius || n >= cap) continue;
      const x = px + i,
        z = pz + j,
        r = hash(x, z, 442);
      if (r > density || !w.loaded(x, z)) continue;
      for (let y = py + 5; y >= py - 14; y--) {
        const id = bid(w.get(x, y, z));
        if (!id) continue;
        if ((id !== 1 && id !== 90 && id !== 6) || w.get(x, y + 1, z) !== 0)
          break;
        const choice = hash(x, z, 813),
          stone = id === 6 || choice < 0.14;
        const flower = !stone && choice > 0.84;
        kind.setX(n, stone ? 2 : flower ? 3 : choice < 0.5 ? 0 : 1);
        const size = hash(z, x, 756);
        const wide = stone ? 0.125 + 0.14 * size : 0.24 + 0.15 * size;
        temp.scale.set(
          wide,
          stone
            ? 0.09 + 0.11 * size
            : flower
              ? 0.17 + 0.1 * size
              : choice < 0.5
                ? 0.2 + 0.14 * size
                : 0.15 + 0.09 * size,
          wide,
        );
        temp.position.set(
          x + 0.22 + 0.56 * hash(x, z, 188),
          y + 1.004,
          z + 0.22 + 0.56 * hash(z, x, 118),
        );
        temp.rotation.y = 6.28 * hash(x, z, 55);
        temp.updateMatrix();
        m.setMatrixAt(n, temp.matrix);
        m.setColorAt(
          n++,
          color.set(
            flower
              ? ["#fff6d7", "#ffda51", "#ffadc3", "#84ceff"][
                  Math.floor(hash(x, z, 947) * 4) % 4
                ]
              : stone
                ? size > 0.5
                  ? "#ad9c7a"
                  : "#87978a"
                : choice < 0.5
                  ? "#79a942"
                  : "#b0c750",
          ),
        );
        break;
      }
    }
  m.count = n;
  m.instanceMatrix.needsUpdate = true;
  kind.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
}
