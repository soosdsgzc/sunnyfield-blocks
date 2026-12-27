import * as T from "three";
import { bakePuffs } from "./marzipan-sky.js";

// Once per renderer. A cylindrical strip of smooth, overlapping cloud
// lobes gives a distant layer behind the nearby drifting clay clouds.
export function skyDetails() {
  const canvas = document.createElement("canvas");
  const width = (canvas.width = 4096),
    height = (canvas.height = 644);
  const c = canvas.getContext("2d");
  bakePuffs(c, width, height);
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
 float h=pow(smoothstep(-.03,.56,d.y),.76);
 vec3 sky=mix(bottom,top,h);
 float day=air.x,evening=air.y,night=air.z,clearAir=air.w;
 float toward=max(0.,dot(d,orb)), lunar=max(0.,dot(d,normalize(vec3(-orb.xy,orb.z))));
 sky+=clearAir*(vec3(1.,.60,.20)*(pow(toward,10.)*.36+pow(toward,150.)*.8+pow(toward,1300.)*2.)*(1.-night)
             +vec3(.10,.20,.34)*night*(pow(lunar,38.)*.34+pow(lunar,320.)*.55));
 if(d.y>.01 && clearAir>.01){
   float az=atan(d.x,-d.z)*.159155+.5;
   float wash=day*clearAir*smoothstep(-.79,.74,d.x*orb.x*1.56)*(1.-smoothstep(.07,.66,d.y));
   sky=mix(sky,sky*vec3(1.46,1.225,.996)+vec3(.116,.061,.025),.75*wash);
   vec4 cloud=texture2D(band,vec2(az+skyTime*.0012,d.y*.89));
   vec3 tint=mix(vec3(2.49,1.862,1.297),vec3(1.46,.52,.26),evening);
   tint=mix(tint,vec3(.065,.092,.18),night);
   sky=mix(sky,pow(cloud.rgb,vec3(2.4))*tint,cloud.a*.954*clearAir*smoothstep(.025,.161,d.y));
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
const ember = new T.Color("#ffaf74"),
  moonlight = new T.Color("#627bbe");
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
  // Tint after the weather mix. Use a dim blue fill at night, never an
  // additive bloom tag (the cloud remains semi-transparent).
  const clay = v.clouds.material,
    air = u.air.value;
  clay.color.lerp(ember, air.y * 0.85).lerp(moonlight, air.z * 0.85);
  clay.emissive
    .copy(clay.color)
    .multiplyScalar((0.36 - 0.295 * air.z) * (1 - 0.55 * cloud));
  clay.opacity = 0.91 * (1 - (v.subsurface || 0)) * (1 - 0.26 * cloud);
  v.stars.material.opacity *= clear;
  if (v.dipped) {
    v.sunOrb.visible = false;
    v.moon.material.opacity = 0;
  }
}
