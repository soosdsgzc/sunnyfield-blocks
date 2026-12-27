import * as T from "three";
import { CHUNK, HEIGHT, BLOCKS } from "../data/index.js";

// A compact horizon cache for nearby water. A column stores solid height,
// canopy base, canopy top and the visible block type. Transparent water,
// ground cover, creatures and clouds are not part of this height field.
// No second camera, framebuffer or duplicate scene render is required.
const R = 2,
  N = R * 2 + 1,
  S = CHUNK * N,
  area = CHUNK * CHUNK;
export function columnTile(cells) {
  const tile = new Uint8Array(area * 4);
  for (let col = 0; col < area; col++) {
    const o = col * 4;
    for (let y = HEIGHT - 1; y >= 0; y--) {
      const id = cells[y * area + col] & 255;
      if (!id || id === 35 || !BLOCKS[id]?.solid) continue;
      if (!tile[o + 3]) tile[o + 3] = id;
      if (id === 13 || id === 14 || id === 53 || id === 54) {
        if (!tile[o + 2]) tile[o + 2] = y + 1;
        tile[o + 1] = y;
      } else {
        tile[o] = y + 1;
        break;
      }
    }
  }
  return tile;
}
export const lakeUniforms = {
  skylineMap: { value: null },
  skylineOrigin: { value: new T.Vector2() },
};
const blank = new Uint8Array(area * 4);
const offsets = Array.from({ length: N * N }, (_, i) => [
  i % N,
  Math.floor(i / N),
]).sort(
  ([x, z], [u, v]) => Math.hypot(x - R, z - R) - Math.hypot(u - R, v - R),
);
export function updateShore(v, player, w, menu) {
  if (!w || menu || v.dipped || v.quality === "low") return;
  if (!v.shore || v.shore.epoch !== w.epoch || v.shore.world !== w) {
    const texture =
      lakeUniforms.skylineMap.value ??
      new T.DataTexture(new Uint8Array(S * S * 4), S, S);
    texture.minFilter = texture.magFilter = T.NearestFilter;
    texture.needsUpdate = true;
    lakeUniforms.skylineMap.value = texture;
    v.shore = {
      texture,
      world: w,
      epoch: w.epoch,
      cache: new WeakMap(),
      slots: [],
      pending: 0,
    };
  }
  const s = v.shore,
    x0 = Math.floor(player.p.x / CHUNK) - R,
    z0 = Math.floor(player.p.z / CHUNK) - R;
  if (
    s.x === x0 &&
    s.z === z0 &&
    !s.pending &&
    s.token === w.changed &&
    s.size === w.chunks.size &&
    v.elapsed < s.review
  )
    return;
  s.x = x0;
  s.z = z0;
  s.token = w.changed;
  s.size = w.chunks.size;
  s.review = v.elapsed + 0.25;
  lakeUniforms.skylineOrigin.value.set(x0 * CHUNK, z0 * CHUNK);
  let changed = false,
    quota = 3;
  s.pending = 0;
  for (const [x, z] of offsets) {
    const part = w.chunks.get(`${x + x0},${z + z0}`);
    let stamp = part?.data && s.cache.get(part);
    if (
      part?.data &&
      (!stamp || stamp.data !== part.data || stamp.rev !== part.rev)
    ) {
      if (quota > 0) {
        stamp = {
          rev: part.rev,
          data: part.data,
          texels: columnTile(part.data),
        };
        s.cache.set(part, stamp);
        quota--;
      } else s.pending++;
    } else if (!part?.data && w.queue.size) s.pending++;
    const bytes = stamp?.texels || blank;
    if (s.slots[z * N + x] === bytes) continue;
    s.slots[z * N + x] = bytes;
    for (let j = 0; j < CHUNK; j++) {
      const k = j * CHUNK * 4;
      s.texture.image.data.set(
        bytes.subarray(k, k + CHUNK * 4),
        ((z * CHUNK + j) * S + x * CHUNK) * 4,
      );
    }
    changed = true;
  }
  if (changed) s.texture.needsUpdate = true;
}

export const lakePrelude = `
 uniform sampler2D skylineMap;
 uniform vec2 skylineOrigin;
 // March from the water surface toward the reflected horizon. Chunk data is
 // already resident. Reflected silhouettes change with camera and edits.
 vec4 riverMirror(vec3 origin, vec3 ray){
   vec2 path=ray.xz;
   float len=max(length(path),.01);
   path/=len;
   float up=ray.y/len;
   float t=.22;
   vec2 base=origin.xz-skylineOrigin;
   if(up<0.||up>2.15||grade.z<.5 || grade.w<.3)return vec4(0.);
   for(int i=0;i<17;++i){
     t+=.61+.105*float(i);
     if(grade.z<1.5 && i>=10)break;
     vec2 pixel=base+path*t;
     float edge=min(min(pixel.x,pixel.y),min(${S}.-pixel.x,${S}.-pixel.y));
     if(edge<.01)break;
     vec4 land=textureLod(skylineMap,pixel/${S}.,0.)*255.;
     float y=origin.y+up*t;
     if(y>origin.y+19.)break;
     bool crown=land.b>.5&&y>land.g-.08&&y<=land.b;
     if(y<=land.r || crown){
        float type=floor(land.a+.5);
        vec3 hue=vec3(.116,.155,.135);
        if(crown) hue=(type==54.||type==53.)?vec3(.05,.19,.088):treeTone(type==14.,floor(origin.xz+path*t),.58)*.63;
        else if(type==9.||type==10.||land.b>.5)hue=vec3(.18,.075,.035);
        else if(type==1.)hue=vec3(.079,.142,.029);
        else if(type==5.||type==11.||type==12.)hue=vec3(.53,.24,.09);
        else if(type==45.||type==63.)hue=vec3(.7,.85,1.);
        float veil=smoothstep(0.,5.,edge)*(1.-smoothstep(16.,26.,t));
        float vertical=crown?smoothstep(land.g-.28,land.g+.46,y)*(1.-smoothstep(land.b-.35,land.b+.04,y)):1.-smoothstep(land.r-.24,land.r+.08,y);
        return vec4(hue*(.083+.91*landLight.x),veil*vertical);
     }
   }
   return vec4(0.);
 }
`;
export const lakeFinish = `
 if(cascade<.5 && grade.w>.01){
   float instant=sunnyTime*.63;
   float wavelet=sin(pool.x*3.1+pool.y*5.84+b*.67+instant);
   float facing=clamp(dot(-eyeRay,rippleN),0.,1.);
   vec3 clearLake=mix(vec3(.015,.28,.263),vec3(.005,.103,.159),deep);
   float sunlight=landLight.x*grade.x;
   float airBlend=smoothstep(.1,.7,bounce.y);
   vec3 above=mix(skyHorizon,skyZenith,airBlend);
   vec3 look=reflect(eyeRay,normalize(mix(vec3(0.,1.,0.),rippleN,.258+.039*wavelet)));
   #if defined(USE_ENVMAP) && defined(STANDARD) && defined(ENVMAP_TYPE_CUBE_UV)
     vec3 resin=textureCubeUV(envMap,envMapRotation*look,.19).rgb;
     above=mix(above,resin,.74)*vec3(.6,.805,.914);
   #endif
   vec4 reflected=riverMirror(cameraPosition+sunnyRay,look);
   vec3 reflection=mix(above,reflected.rgb,reflected.a);
   float fres=.052+.806*pow(1.-facing,4.17);
   vec3 pigment=clearLake*(.087+.94*landLight.x);
   float refraction=(wavelet*.05+.061*a-.07*c)*sunlight;
   pigment*=1.+refraction;
   vec3 glazing=mix(pigment,reflection,clamp(fres+reflected.a*.156,0.,.95));
   glazing+=vec3(.003,.055,.061)*deep*sunlight*clamp((a+b)*.35+.5,0.,1.);
   float line=pow(max(0.,dot(bounce,sunOrbDir)),168.);
   float strip=smoothstep(.753,.996,wavelet)*smoothstep(.894,.996,b);
   vec3 reflectionLight=vec3(1.,.8,.51);
   glazing+=reflectionLight*(line*(.28+glint*1.78)+strip*.188)*sunlight;
   float foamGlow=smoothstep(.82,.987,wavelet)*smoothstep(.954,1.,a);
   glazing+=vec3(.40,.89,1.)*(foamGlow*.198+fleck*.037)*(.06+.94*sunlight);
   // Sparse tiny glints belong to their own patch of water, so they never
   // drift with the screen or brighten the view underwater.
   if(grade.z>.5 && sunlight>.07 && length(sunnyRay)<34.){
     vec2 cells=pool*vec2(.86,.98);
     float seed=fract(dot(floor(cells),vec2(.317,.786)));
     vec2 spot=abs(fract(cells)-(.28+.44*vec2(fract(seed*37.),fract(seed*13.))));
     float spark=pow(max(0.,sin(seed*89.+instant*3.3)),10.);
     float core=1.-smoothstep(.006,.135,min(.63*spot.x+4.*spot.y,1.45*spot.y+3.4*spot.x));
     glazing+=reflectionLight*core*sunlight*spark*1.84*(1.-smoothstep(13.,34.,length(sunnyRay)));
   }
   float coat=clamp(.512+.231*deep+.314*fres+reflected.a*.233,.41,.92);
   // In a narrow channel both banks cast a soft, honey-coloured shadow.
   // Test the actual paired banks, never a particular map or location.
   float channelMask=0.;
   float shoreMask=0.;
   if(waterInfo.y>.5) {
     vec2 pix=fract(pool);
     vec4 mark=mod(floor((waterInfo.y+.1)/vec4(1.,2.,4.,8.)),2.);
     vec4 bounds=vec4(pix.x,1.-pix.x,pix.y,1.-pix.y)+1.-mark;
     float edge=min(min(bounds.x,bounds.y),min(bounds.z,bounds.w));
     channelMask=max(mark.x*mark.y,mark.z*mark.w);
     if(channelMask>.5){
       float rippleband=.5+.5*sin(pool.x*16.41+pool.y*7.2+1.74*a+1.3*b);
       rippleband*=.17+.83*pow(.5+.5*sin(pool.y*5.29+3.4*wavelet+1.87*a),2.);
       float ray=pow(max(.0,.57*a+.43*b),3.);
       float shade=smoothstep(.04,.42,edge);
       glazing*=vec3(.39,.54,.54)*(.4+.73*shade);
       glazing+=vec3(.155,.145,.051)*(.22+.215*wavelet)*rippleband*sunlight;
       glazing+=vec3(.083,.174,.13)*sunlight*ray;
       coat=mix(coat,.703,.78);
     }
     float ripple=.055+.022*wavelet+.013*a;
     shoreMask=1.-smoothstep(.014,ripple+.025,edge);
     float thread=1.-smoothstep(.014,.039,abs(edge-ripple-.032));
     shoreMask+=thread*.24*smoothstep(-.1,.83,c);
   }
   glazing=mix(glazing,vec3(.69,.94,.95)*(.09+.73*landLight.x),clamp(shoreMask,0.,1.)*(1.-.84*channelMask));
   float surface=grade.w*(1.-.51*airState.x);
   outgoingLight=mix(outgoingLight,glazing,surface);
   diffuseColor.a=mix(diffuseColor.a,mix(coat,.96,clamp(shoreMask,0.,1.)),surface);
 }
`;
