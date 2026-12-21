import * as T from "three";
import { hash } from "../data/index.js";

// Once per renderer. A cylindrical strip of stair-stepped, overlapping cloud
// lobes gives a distant layer behind the nearby drifting voxel clouds.
export function skyDetails() {
  const canvas = document.createElement("canvas");
  const width = (canvas.width = 2048),
    height = (canvas.height = 256);
  const c = canvas.getContext("2d");
  function puff(x, y, w, h, shade) {
    for (let s = -1; s <= 1; s++) {
      const left = Math.floor(x - w * 0.5) + width * s;
      for (let j = 0; j < h; j += 2) {
        const edge =
          Math.floor(
            ((1 - Math.sqrt(Math.max(0, 1 - (1 - (j + 1) / h) ** 3))) *
              w *
              0.42) /
              3,
          ) * 3;
        c.fillStyle =
          j < 3
            ? "#fffef4"
            : j < h * 0.58
              ? "#f4fbff"
              : j < h * 0.8
                ? "#dcefff"
                : shade;
        c.fillRect(left + edge, y - h + j, w - edge * 2, 2);
      }
    }
  }
  for (let i = 0; i < 21; i++) {
    const x = (width * (i + hash(i, 8) * 0.64)) / 21,
      y = height - 28 - Math.floor(hash(i, 6) * 89);
    const size = 17 + Math.floor(hash(i, 7) * 30);
    puff(x, y, Math.round(size * 2.9), 8, "#b6dcf8");
    for (let j = -2; j <= 2; j++) {
      const h =
        2 *
        Math.round(
          (size *
            (1 - 0.23 * Math.abs(j + hash(i, 16) - 0.5)) *
            (0.38 + hash(j, i) * 0.52)) /
            2,
        );
      puff(
        x + j * size * 0.44,
        y - 4 - Math.round(hash(j, i + 4) * 4),
        Math.round(1.22 * size),
        h,
        "#cbe6ff",
      );
    }
    puff(x + size * 1.4, y + 6, Math.round(0.6 * size), 4, "#dcefff");
  }
  const band = new T.CanvasTexture(canvas);
  band.wrapS = T.RepeatWrapping;
  band.magFilter = T.LinearFilter;
  return {
    band: { value: band },
    orb: { value: new T.Vector3() },
    skyTime: { value: 0 },
    rainbow: { value: 0 },
    air: { value: new T.Vector4() },
  };
}
export const dome = `
varying vec3 vP;
uniform vec3 top,bottom,orb;
uniform sampler2D band;
uniform float skyTime,rainbow;
uniform vec4 air;
void main(){
 vec3 d=normalize(vP);
 float h=smoothstep(-.07,.51,d.y);
 vec3 sky=mix(bottom,top,h);
 float day=air.x,evening=air.y,night=air.z,clearAir=air.w;
 float toward=max(0.,dot(d,orb)), lunar=max(0.,dot(d,normalize(vec3(-orb.xy,orb.z))));
 sky+=clearAir*(vec3(1.,.60,.20)*(pow(toward,10.)*.36+pow(toward,150.)*.8+pow(toward,1300.)*2.)*(1.-night)
             +vec3(.10,.20,.34)*night*(pow(lunar,38.)*.34+pow(lunar,320.)*.55));
 if(d.y>.01 && clearAir>.01){
   float az=atan(d.x,-d.z)*.159155+.5;
   vec4 cloud=texture2D(band,vec2(az+skyTime*.0012,d.y*.89));
   vec3 tint=mix(vec3(1.27,1.18,1.04),vec3(1.46,.52,.26),evening);
   tint=mix(tint,vec3(.065,.092,.18),night);
   sky=mix(sky,pow(cloud.rgb,vec3(2.4))*tint,cloud.a*.87*clearAir*smoothstep(.01,.14,d.y));
   if(rainbow>0.){
     float r=(length(vec2(d.x+.49,d.y+.056))-.46)*14.;
     vec3 hue=.5+.5*cos(6.28*(r*.72+vec3(.2,.5,.78)));
     sky+=rainbow*day*.43*hue*smoothstep(-.1,.1,r)*(1.-smoothstep(.9,1.1,r))*smoothstep(.02,.18,d.y)*max(0.,-d.z);
   }
   if(night>.3){
     float a=fract(skyTime/13.);
     vec2 line=vec2(az-.27-.023*sin(floor(skyTime/13.)*4.),d.y-.49);
     float v=line.x+a*.95-.11;
     sky+=night*clearAir*vec3(.48,.76,1.)*exp(-abs(line.y-3.6*line.x)*112.)*smoothstep(0.,.004,v)*(1.-smoothstep(.004,.052,v))*(1.-smoothstep(.16,.23,a))*smoothstep(0.,.04,a);
   }
 }
 gl_FragColor=vec4(sky,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function daylight(v, g, dt, menu) {
  if (!g) return;
  const u = v.skyUniforms,
    t = v.elapsed;
  const [cloud, , rain] = v.weather?.state || [0, 0, 0];
  if (menu || g !== v.lastSkyGame || v.lastSkyTick > g.elapsed) {
    v.wetSky = false;
    v.arcEnd = 0;
  }
  v.lastSkyGame = g;
  v.lastSkyTick = g.elapsed;
  if (rain > 0.27) v.wetSky = true;
  if (rain < 0.04 && v.wetSky && !v.dipped) {
    v.arcEnd = t + 43;
    v.wetSky = false;
  }
  const clear =
    menu || v.dipped ? 0 : (1 - (v.subsurface || 0)) * (1 - cloud * 0.83);
  u.skyTime.value = t;
  u.orb.value.copy(v.sunOrb.position).sub(v.camera.position).normalize();
  u.air.value.w = clear;
  u.rainbow.value =
    v.weatherEnabled && clear > 0
      ? clear *
        T.MathUtils.smoothstep(v.arcEnd - t, 0, 7) *
        T.MathUtils.smoothstep(t - v.arcEnd + 43, 0, 1.8)
      : 0;
  v.clouds.material.emissive
    .setRGB(0.2, 0.25, 0.34)
    .multiplyScalar((1 - u.air.value.z) * 0.82 + 0.04);
  v.stars.material.opacity *= clear;
  if (v.dipped) {
    v.sunOrb.visible = false;
    v.moon.material.opacity = 0;
  }
}
