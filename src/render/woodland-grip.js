import { limitGrip } from "./hand-faces.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { hash } from "../data/index.js";

// The grip was sculpted in a 205 mm jig. Convert to the same .144 scene
// units as every other block, preserving consistent tool and item scales.
export const JIG = 0.144 / 0.205;

import { pinch } from "./pinch.js";

function makeGrip(v) {
  const palm = v.hand.getObjectByName("palm"),
    thumb = v.hand.getObjectByName("thumb"),
    roll = v.hand.children.find(
      (c) =>
        c.geometry?.isTorusGeometry || c.geometry?.type === "TorusGeometry",
    );
  const resting = [v.arm, palm, thumb, v.cuff, roll].map((obj) => ({
    obj,
    pos: obj.position.clone(),
    rot: obj.rotation.clone(),
    size: obj.scale.clone(),
  }));
  const [wrist, fingers, pad] = pinch();
  let fist;
  const skin = v.arm.material;
  skin.roughness = 0.7;
  const pinched = { value: 0 };
  // Vertex coordinates attach the nail and occlusion to the digit itself,
  // even at the extremes of the mining, bob and swim animations.
  skin.onBeforeCompile = (s) => {
    s.uniforms.pinched = pinched;
    s.vertexShader =
      "varying vec3 knuckle;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nknuckle=position;",
      );
    s.fragmentShader =
      "varying vec3 knuckle;uniform float pinched;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
     float edge=1.-max(0.,dot(normal,normalize(vViewPosition)));
     outgoingLight+=diffuseColor.rgb*(vec3(.075,.027,.025)+vec3(.25,.136,.082)*pow(edge,2.));
     if(pinched>.5){
       vec3 d=knuckle-vec3(-.0198,.0117,.144);
       vec2 shape=mat2(.703,-.711,.711,.703)*d.xy;
       float cover=smoothstep(.118,.128,knuckle.z);
       // Slightly tapered nail bed. The rim graduates from a peach
       // cuticle at the root to a pale, satin free edge at the tip.
       vec2 uv=shape/vec2(.022,.0224);
       uv.x*=1.-.066*uv.y;
       float t=pow(pow(abs(uv.x),2.55)+pow(abs(uv.y),2.55),.392157);
       float aa=clamp(fwidth(t),.025,.18);
       float nail=cover*(1.-smoothstep(.925-aa,1.01+aa,t));
       vec3 q=knuckle-vec3(0.,.059,-.055);
       q.xz=mat2(.502,-.865,.865,.502)*q.xz;
       float gap=length(max(abs(q)-.097,vec3(0.)));
       float shade=1.-smoothstep(.003,.077,gap);
       float under=1.-smoothstep(-.128,-.041,knuckle.y);
       vec3 blush=vec3(.937,.742,.836);
       outgoingLight*=blush*(1.-(.378+.389*under)*shade);
       outgoingLight*=mix(vec3(1.),vec3(.88,.642,.59),shade*shade);
       outgoingLight+=vec3(.013,.008,.007)*smoothstep(-.18,-.052,knuckle.y);
       float crease=smoothstep(-.172,-.113,knuckle.y)*(1.-smoothstep(-.074,-.04,knuckle.y));
       outgoingLight*=1.-.4*crease*(1.-smoothstep(.0,.07,knuckle.x));
       float fold=1.-smoothstep(.078,.408,abs(uv.y+1.85+.19*uv.x*uv.x));
       outgoingLight*=1.-.039*fold*(1.-smoothstep(.17,1.14,abs(uv.x)))*smoothstep(.121,.138,knuckle.z);
       float rim=1.-smoothstep(.01,.108+aa,abs(t-1.056));
       float root=1.-smoothstep(-.72,.56,uv.y);
       outgoingLight*=vec3(1.)-vec3(.072,.119,.087)*rim*cover*root;
       vec3 rose=vec3(.062,.041,.049)*(.49+smoothstep(-.024,.024,shape.x));
       vec3 plate=outgoingLight*vec3(.99,1.01,1.06)+rose;
       vec2 oval=(uv-vec2(.38,.22))*vec2(2.09,1.36);
       float specular=exp(-dot(oval,oval));
       plate+=vec3(.099,.079,.078)*specular;
       plate+=vec3(.045,.047,.041)*smoothstep(.718,.858,t)*(1.-root);
       plate+=vec3(.025,.013,.008)*(1.-smoothstep(.035,.105,abs(t-.87)))*root;
       outgoingLight=mix(outgoingLight,plate,nail);
     }else{
       vec2 uv=knuckle.xy-vec2(.0105,.041);
       float nail=length(uv/vec2(.022,.021));
       float front=smoothstep(.064,.08,knuckle.z);
       float along=knuckle.y*.929+(knuckle.x-.026)*.37;
       float wrap=1.-smoothstep(.029,.087,abs(along));
       float gaps=abs(fract((along+.002)*22.6)-.5);
       float between=(1.-smoothstep(.04,.26,gaps))*(1.-front)*(1.-smoothstep(.055,.10,abs(along+.035)))*smoothstep(-.043,.008,knuckle.z);
       outgoingLight*=1.-.056*between;
       outgoingLight*=vec3(.92,.795,.792)*(1.-.159*wrap*(1.-front));
       outgoingLight+=vec3(.15,.106,.096)*(1.-smoothstep(.88,1.07,nail))*front;
       outgoingLight+=vec3(.031,.022,.017)*front*smoothstep(.0,.05,knuckle.y);
     }
     #include <opaque_fragment>`,
      );
  };
  return (block) => {
    pinched.value = Number(block);
    for (const x of resting) {
      x.obj.position.copy(x.pos);
      x.obj.rotation.copy(x.rot);
      x.obj.scale.copy(x.size);
    }
    [v.arm.geometry, palm.geometry, thumb.geometry] = block
      ? [wrist, fingers, pad]
      : (fist ??= pinch(false));
    for (const m of [v.arm, palm, thumb]) {
      m.position.set(0, 0, 0);
      m.rotation.set(0, 0, 0);
      m.scale.setScalar(1);
    }
    if (!block) return;
    v.cuff.position.set(0.161, -0.277, 0.014);
    v.cuff.rotation.z = 0.31;
    roll.position.set(0.138, -0.21, 0.014);
    roll.rotation.set(Math.PI / 2, 0, 0.31, "ZXY");
    for (const { obj } of resting) {
      obj.position.multiplyScalar(JIG);
      obj.scale.multiplyScalar(JIG);
    }
  };
}
export function cradle(v, block) {
  const apply = (v.cradlePose ??= makeGrip(v));
  v.holdingBrick = block;
  apply(block);
}

// Small continuous, tileable grit and pairs of ochre pebbles. No downloads.
function grain(grass) {
  const side = 192;
  const c = document.createElement("canvas");
  c.width = c.height = side;
  const ctx = c.getContext("2d");
  const raw = ctx.createImageData(side, side),
    base = grass ? [103, 140, 51] : [118, 85, 62];
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const p = 4 * (y * side + x),
        a = hash(x, y, 113) - 0.5,
        b = hash(x >> 2, y >> 2, 285) - 0.5,
        d = hash(x >> 4, y >> 4, 951) - 0.5;
      const t =
        1 +
        (grass ? 0.31 : 0.18) * a +
        (grass ? 0.174 : 0.093) * b +
        (grass ? 0.13 : 0.076) * d;
      for (let i = 0; i < 3; i++) raw.data[p + i] = base[i] * t;
      raw.data[p + 3] = 255;
    }
  ctx.putImageData(raw, 0, 0);
  if (!grass)
    for (let n = 0; n < 244; n++) {
      const x = side * hash(n, 74),
        y = side * hash(n, 99),
        r = 0.94 + 5.25 * Math.pow(hash(n, 41), 2.3);
      for (const [dy, col] of [
        [r * 0.5, "#48250f52"],
        [0, n % 3 ? "#b284545c" : "#84553681"],
        [-r * 0.43, "#e8cca94c"],
      ]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(
          x,
          y + dy,
          r * 0.96,
          r * (dy < 0 ? 0.34 : 0.82),
          n * 0.713,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}
function blades() {
  const pos = [],
    values = [];
  const add = (p, c, f) => {
    pos.push(...p);
    values.push(c.r * f, c.g * f, c.b * f);
  };
  const point = (x, z, d, a, y) => [
    x + Math.cos(a) * d,
    y,
    z + Math.sin(a) * d,
  ];
  for (let n = 0; n < 168; n++) {
    const tall = n < 6;
    const [x, z] = tall
      ? [
          [-0.064, 0.022],
          [0.059, -0.054],
          [0.058, 0.045],
          [-0.015, 0.077],
          [-0.041, -0.069],
          [-0.007, -0.005],
        ][n]
      : [hash(n, 924) * 0.18 - 0.09, hash(n, 722) * 0.18 - 0.09];
    const col = new T.Color(
      tall ? "#71963b" : n % 3 === 0 ? "#acc051" : "#709232",
    );
    if (tall) {
      for (let j = 0; j < 5; j++) {
        const a = 1.257 * j + n * 2.15,
          s = 0.027 + 0.014 * hash(n, 42, j);
        const x0 = x + 0.005 * Math.cos(a),
          z0 = z + 0.005 * Math.sin(a);
        const xyz = (k, u = 0) => {
          const t = k / 4,
            r = 0.56 * s * t * t;
          const half = 0.00585 * (1 - 0.71 * t * t) * u;
          return [
            x0 + Math.cos(a) * r - Math.sin(a) * half,
            0.101 + s * t,
            z0 + Math.sin(a) * r + Math.cos(a) * half,
          ];
        };
        for (let i = 0; i < 4; i++) {
          const L = xyz(i, -1),
            R = xyz(i, 1),
            C = xyz(i, 0.0);
          C[1] += 0.002;
          const A = xyz(i + 1, -1),
            B = xyz(i + 1, 1),
            D = xyz(i + 1);
          D[1] += 0.002;
          const bright = 0.5 + 0.274 * i;
          add(L, col, bright * 0.84);
          add(C, col, bright);
          add(A, col, bright + 0.05);
          add(A, col, bright + 0.05);
          add(C, col, bright);
          add(D, col, bright + 0.21);
          add(C, col, bright);
          add(R, col, bright * 0.72);
          add(D, col, bright + 0.18);
          add(R, col, bright * 0.72);
          add(B, col, bright + 0.045);
          add(D, col, bright + 0.2);
        }
      }
      continue;
    }
    {
      const a = n * 102.77,
        s = 0.0047 * (0.58 + 0.66 * hash(n, 0, 712)),
        y = 0.1005;
      const root = [x, y - 0.002, z],
        l = point(x, z, 0.321 * s, a - 0.74, y + s * 0.5),
        r = point(x, z, 0.31 * s, a + 0.86, y + s * 0.46),
        tip = point(x, z, 0.58 * s, a, y + s * 0.86);
      add(root, col, 0.51);
      add(l, col, 0.82);
      add(r, col, 1.16);
      add(l, col, 0.82);
      add(tip, col, 1.43);
      add(r, col, 1.16);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(values, 3));
  g.computeVertexNormals();
  return g;
}
function turf() {
  const root = new T.Group();
  const add = (g, m, y = 0) => {
    const mesh = new T.Mesh(g, m);
    mesh.position.y = y;
    root.add(mesh);
    return mesh;
  };
  for (const grass of [false, true]) {
    const tex = grain(grass);
    const m = new T.MeshStandardMaterial({
      map: tex,
      bumpMap: tex,
      bumpScale: grass ? 0.029 : 0.019,
      roughness: grass ? 0.87 : 0.73,
    });
    const g = grass
      ? new RoundedBoxGeometry(0.212, 0.047, 0.212, 3, 0.016)
      : new RoundedBoxGeometry(0.205, 0.196, 0.205, 3, 0.016);
    const p = g.getAttribute("position");
    // Vary the hem of the felt mat along the four vertical faces.
    if (grass) {
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        if (y < 0)
          p.setY(i, y - 0.005 * (0.6 + 0.4 * Math.sin(209 * x + 148 * z)));
      }
      const parts = [g];
      for (let k = 0; k < 4; k++)
        for (let j = 0; j < 13; j++) {
          const r = hash(k, j, 16);
          if (r < 0.2 && j % 4) continue;
          parts.push(
            new T.SphereGeometry(0.0071 + 0.0042 * r, 5, 4)
              .scale(0.85, 0.83 + 1.16 * r, 0.665)
              .translate(-0.086 + 0.0142 * j, -0.017 - 0.0065 * r, 0.101)
              .rotateY(k * Math.PI * 0.5)
              .toNonIndexed(),
          );
        }
      add(mergeGeometries(parts), m, 0.079);
      for (const x of parts) x.dispose();
    } else {
      // The grass lip and the thumb cast a soft, local contact shadow.
      m.onBeforeCompile = (s) => {
        s.vertexShader =
          "varying vec3 pebble;\n" +
          s.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\npebble=position*.205;",
          );
        s.fragmentShader =
          "varying vec3 pebble;\n" +
          s.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
        float topAO=smoothstep(.017,.062,pebble.y);
        float nearThumb=1.-smoothstep(.015,.094,length(pebble-vec3(.12,-.055,.09)));
        outgoingLight*=1.-.41*topAO-.715*nearThumb;
        #include <opaque_fragment>`,
          );
      };
      add(g, m, -0.004);
    }
  }
  add(
    blades(),
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.79,
    }),
  );
  for (const m of root.children) {
    m.geometry.scale(1 / 0.205, 1 / 0.205, 1 / 0.205);
    m.position.multiplyScalar(1 / 0.205);
  }
  root.scale.setScalar(0.144);
  return root;
}
export function miniatureSod(v) {
  const piece = (v.turfSample ??= turf());
  piece.rotation.y = -1.045;
  return piece;
}
export function frameGrip(v, aspect) {
  if (!v.holdingBrick) {
    v.hand.scale.setScalar(1);
    for (const child of v.hand.children)
      if (child.material === v.arm.material) limitGrip(child);
    return;
  }
  // Always anchor in the lower right, with room for the cuff on a 4:3 window.
  const f = T.MathUtils.smoothstep(aspect, 0.89, 1.54);
  v.hand.scale.setScalar(0.744 + 0.158 * f);
  v.hand.position.x += 0.07 + 0.112 * (1 - f);
  v.hand.position.y -= 0.023 + 0.068 * (1 - f);
  v.hand.position.multiplyScalar(JIG);
  v.hand.rotation.x += 0.068;
  v.hand.rotation.y -= 0.083;
  for (const child of v.hand.children)
    if (child.material === v.arm.material) limitGrip(child);
  if (v.handItem === 1 && v.turfSample)
    for (const child of v.turfSample.children) limitGrip(child);
}
