import * as T from "three";
import { hash } from "../data/index.js";
import { climate } from "./marzipan-sky.js";
import { lakeFinish, lakePrelude, lakeUniforms } from "./lake-view.js";

// World-anchored fibre, grain and foliage relief. These single-channel
// details sit above the same 16 px source tiles. They use independent mips
// so the detailed near view does not produce sparkles on distant slopes.
let grain;
function cloth() {
  if (grain) return grain;
  const size = 384,
    bytes = new Uint8Array(size * size * 4);
  const tau = 2 * Math.PI;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const n = (y * size + x) * 4,
        a = hash(x, y, 346),
        b = hash(x >> 1, y >> 1, 27),
        c = hash(x >> 2, y >> 2, 312);
      bytes[n] = 50 + Math.floor(110 * a + 30 * b + 22 * c);
      const u = (x * tau) / size,
        v = (y * tau) / size;
      const phase =
        v * 66 +
        2.9 * Math.sin(2 * u + 3 * v) +
        2.34 * Math.sin(6 * v + u + 0.3 * Math.cos(4 * u + v));
      bytes[n + 1] = Math.floor(
        114 +
          24 * Math.sin(phase) +
          9 * Math.sin(phase * 0.5) +
          31 * a +
          10 * (b - 0.5),
      );
      bytes[n + 2] = Math.floor(51 + 101 * b + 58 * c + 18 * a);
      bytes[n + 3] = Math.floor(18 + 135 * c + 58 * a + 22 * b);
    }
  // Tiny tapered blades cast a dark stroke on the ground nap.
  for (let i = 0; i < 24600; i++) {
    const x = Math.floor(hash(i, 54) * size),
      y = Math.floor(hash(i, 82) * size);
    const dx = hash(i, 6) * 5 - 2.35,
      dz = hash(i, 27) * 6 - 2.9;
    for (let j = 0; j < 5; j++) {
      const a = (size + x + Math.round(dx * j * 0.24)) % size,
        b = (size + y + Math.round(dz * j * 0.24)) % size,
        k = (a + b * size) * 4;
      bytes[k] = Math.round(bytes[k] * 0.41 + 0.59 * (62 + 43 * j));
    }
  }
  // Overlapping dapples give leaves a scalloped inner silhouette.
  for (let i = 0; i < 4530; i++) {
    const x = Math.round(hash(i, 32) * size),
      y = Math.round(hash(i, 38) * size);
    const r = 1.6 + 3.2 * hash(i, 6),
      s = hash(i, 19) * 1.4 - 0.7;
    for (let a = -5; a <= 5; a++)
      for (let b = -5; b <= 5; b++) {
        const h =
          Math.pow((a + 0.52 * b * s) / r, 2) + Math.pow(b / (0.82 * r), 2);
        if (h > 1) continue;
        const k =
          4 * (((a + x + size) % size) + size * ((y + b + size) % size)) + 2;
        bytes[k] = Math.min(
          255,
          Math.max(
            0,
            Math.floor(
              64 + 80 * Math.sqrt(1 - h) + (36 * (a - b)) / r + bytes[k] * 0.27,
            ),
          ),
        );
      }
  }
  grain = new T.DataTexture(bytes, size, size);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.generateMipmaps = true;
  grain.minFilter = T.LinearMipmapLinearFilter;
  grain.magFilter = T.LinearFilter;
  grain.anisotropy = 4;
  grain.needsUpdate = true;
  return grain;
}

const surface = `
 uniform vec4 grade;
 uniform sampler2D feltMap;
 vec3 treeTone(bool birch,vec2 p,float t){
   float group=.5+.31*sin(.3*p.x+.24*p.y)+.19*sin(.2*p.y-.61*p.x);
   vec3 lime=mix(vec3(.077,.169,.012),vec3(.209,.309,.026),group);
   vec3 pine=mix(vec3(.031,.084,.013),vec3(.095,.208,.033),group);
   return mix(pine*.36,birch?lime:pine,t);
 }
`;
const details = `
 if(grade.w>.01){
  float tile=floor(vSunnyTile+.5);
  bool bough=(tile==13.||tile==14.||tile==53.||tile==73.||tile==74.||(tile>=77.&&tile<=80.));
  vec3 wpos=cameraPosition+sunnyRay, faceN=abs(normalize(vNormal)*mat3(viewMatrix));
  vec2 st=faceN.y>.61?wpos.xz:vec2(faceN.x>.61?wpos.z:wpos.x,wpos.y);
  vec4 nap=texture2D(feltMap,st*.236);
  float meadow=smoothstep(.1,.97,grade.y);
  bool turf=tile==45. || tile==90. || (tile==1. && diffuseColor.g>diffuseColor.r);
  if(turf){
    float spot=sin(st.x*.57+.7*sin(st.y*.71))+sin(st.y*.72+st.x*.319);
    vec4 patchNap=texture2D(feltMap,st*.074);
    float tufts=clamp(.5+.13*spot+.18*(nap.a-.48)+.53*(patchNap.a-.5),0.,1.);
    vec3 meadowBase=mix(vec3(.123,.174,.022),vec3(.281,.389,.061),tufts);
    float pile=nap.r*.79+patchNap.r*1.13+patchNap.b*.472;
    vec3 fibres=meadowBase*max(.095,pile-.239);
    // Low, left-over meadow blooms visible across the stream. Fade as
    // individual petals reach the size of a pixel. No screen-space noise.
    if(tile==45. && grade.z>.5){
      vec2 budCell=st*.705;
      vec2 bud=fract(budCell);
      vec2 b=floor(budCell);
      float wild=fract(52.982*fract(dot(b,vec2(.06711,.00584))));
      vec2 delta=bud-vec2(.19+.645*fract(wild*112.),.19+.634*fract(wild*37.));
      float r=length(delta);
      float dissolve=1.-smoothstep(27.,47.,length(sunnyRay));
      float threshold=smoothstep(.36,.46,wild);
      vec3 hue=mix(vec3(.96,.86,.586),vec3(.922,.427,.062),step(.72,wild));
      float size=.059+.019*sin(6.*atan(delta.x,delta.y));
      float sizePx=max(.009,.51*fwidth(r));
      float factor=(1.-smoothstep(size-sizePx,size+sizePx,r))*threshold*dissolve;
      fibres*=1.-.42*threshold*dissolve*(1.-smoothstep(.0,.166,r));
      fibres=mix(fibres,hue,factor);
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,fibres*(.32+.7*vColor.rgb),.87*meadow);
    if(tile==1.)diffuseColor.rgb*=.9;
  }else if(tile==52.){
    // Broken dark furrows, retaining the tilled soil's directional grooves.
    float furrow=.26+.285*nap.a+.19*nap.b;
    diffuseColor.rgb*=vec3(1.,.85,.84)*furrow;
  }else if(tile==1.||tile==2.){
    diffuseColor.rgb*=vec3(.827,.721,.692)*(.76+.48*nap.a);
  }else if(bough){
    bool lime=tile==14.||tile==78.;
    float shades=.295+.67*nap.b+.32*nap.a;
    vec3 leaves=treeTone(lime,floor(st),shades);
    vec4 bud=texture2D(feltMap,st*.078);
    float tips=clamp(.62*bud.b+.38*bud.a,.0,1.);
    leaves*=vColor.rgb*(.1+1.09*nap.b+.622*tips)*max(.28,2.1*tips-.07);
    leaves+=vec3(.061,.065,.005)*smoothstep(.71,.89,tips);
    if(tile!=53.||diffuseColor.r<diffuseColor.g)
     diffuseColor.rgb=mix(diffuseColor.rgb,leaves,meadow*.83);
  }
  if(tile==11.||tile==12.||tile==9.||tile==10.){
    bool log=tile==9.||tile==10.;
    vec2 timber=log?st.yx:st;
    vec2 q=timber*vec2(.52,4.);
    vec2 panel=floor(q);
    float slice=fract(q.y);
    float seam=1.-smoothstep(.01,.065,min(slice,1.-slice));
    float mark=abs(fract(q.x+.5*mod(panel.y,2.))-.5);
    float across=1.-smoothstep(.0,.025,mark);
    float edge=smoothstep(.792,.925,slice)*(1.-smoothstep(.925,1.,slice));
    float sap=.51+.965*texture2D(feltMap,timber*vec2(.164,.186)).g;
    float h=fract(52.982*fract(dot(panel,vec2(.06711,.00584))));
    float amounts=(.22*edge-.524*seam-.32*across)*(1.-smoothstep(.18,.82,fwidth(q.y)));
    vec3 board=vec3(.51,.291,.122)*(tile==12.?vec3(1.19,1.42,1.77):vec3(1.));
    if(log)board*=vec3(.76,.66,.62);
    board*=sap*(.885+.207*h+amounts)*vColor.rgb;
    diffuseColor.rgb=mix(diffuseColor.rgb,board,.88*grade.w);
  }
 }
`;
const finish = `
 if(grade.w>.001){
  float solar=landLight.x*grade.y;
  float lateral=1.-smoothstep(.16,.92,N.y);
  vec3 p=editCellPosition;
  float r=length(sunnyRay);
  float rim=(1.-smoothstep(.019,.09,1.-fract(p.y)))*lateral*(1.-smoothstep(18.,49.,r));
  float contact=(1.-smoothstep(.0,.125,fract(p.y)))*lateral;
  if (!plant&&id!=96.&&id!=18.){
    outgoingLight*=1.-.137*contact;
    outgoingLight+=vec3(1.,.82,.61)*solar*rim*(.018+.159*outgoingLight);
  }
  float sun=clamp(dot(outgoingLight,vec3(.33,.59,.08)),0.,1.);
  float chalk=1.-smoothstep(.085,.335,sun);
  if(grass>.5 || id==45.){
    outgoingLight*=mix(vec3(1.),vec3(1.06,.92,.92),solar);
    if(grade.z>.4 && waterInfo.x<.01 && N.y>.82){
      vec2 px=p.xz-skylineOrigin;
      float size=float(textureSize(skylineMap,0).x);
      float outside=min(min(px.x,px.y),min(size-px.x,size-px.y));
      if(outside>1.){
        vec2 tile=floor(px)+.5,sub=fract(px);
        vec4 roof=255.*vec4(textureLod(skylineMap,(tile-vec2(1.,0.))/size,0.).r,
                            textureLod(skylineMap,(tile+vec2(1.,0.))/size,0.).r,
                            textureLod(skylineMap,(tile-vec2(0.,1.))/size,0.).r,
                            textureLod(skylineMap,(tile+vec2(0.,1.))/size,0.).r);
        vec4 proximity=1.-smoothstep(vec4(.0),vec4(.82),vec4(sub.x,1.-sub.x,sub.y,1.-sub.y));
        float ao=dot(proximity,smoothstep(vec4(.1),vec4(1.65),roof-p.y));
        outgoingLight*=1.-min(.43,.37*ao)*smoothstep(1.,5.,outside);
      }
    }
    outgoingLight+=vec3(.011,.006,.004)*solar*chalk;
  }
  if(!plant && id!=18. && id!=96. && id!=100.){
    vec3 shadow=mix(vec3(.014,.008,.006),vec3(.01,.011,.015),max(N.y,0.));
    outgoingLight+=shadow*chalk*solar;
  }
  if(id==9.||id==10.||id==11.||id==12.){
     outgoingLight=outgoingLight*vec3(.994,1.046,1.142)+vec3(.034,.018,.011)*solar*chalk;
  }
  if(id==96.){
     vec2 uvLamp=abs(fract(vMapUv)-.5);
     float pane=max(uvLamp.x*1.25,uvLamp.y);
     float light=smoothstep(.217,.31,pane);
     vec3 bronze=diffuseColor.rgb*vec3(.41,.38,.24)*(.27+.74*landLight.x);
     float roundness=length(uvLamp);
     vec3 halo=vec3(1.,.504,.137)*(1.-smoothstep(.05,.42,roundness))*(1.8+landLight.z*.86);
     outgoingLight=mix(outgoingLight*.65+halo,bronze,light);
  }
  float cloud=.56*sin(.213*p.x+.148*p.z+.017*sunnyTime)+.44*cos(.16*p.z-.1*p.x-.024*sunnyTime);
  outgoingLight*=1.+solar*.108*cloud;
  #if NUM_POINT_LIGHTS > 0
  if((landLight.z>.01 || id==9. || id==11.) && waterInfo.x<.01 && !foliage && !ore){
    vec3 glow=vec3(0.);
    for(int i=0;i<NUM_POINT_LIGHTS;i++){
     vec3 d=pointLights[i].position+vViewPosition;
     float scale=1.-smoothstep(.48,43.,dot(d,d));
     glow+=min(vec3(1.,.57,.246),pointLights[i].color*.152)*scale*scale;
    }
    outgoingLight+=(min(glow,vec3(1.36,.71,.31))*(.035+.243*diffuseColor.rgb)+vec3(.005,.008,.022))*max(.31*solar,landLight.z);
  }
  #endif
 }
`;
export function veneerShader(s, wave, opaque) {
  if (!s.fragmentShader.includes("varying vec3 sunnyRay;")) return;
  s.uniforms.grade = climate;
  if (wave || opaque) Object.assign(s.uniforms, lakeUniforms);
  s.fragmentShader = s.fragmentShader
    .replace(
      "void main() {",
      `${surface}${wave ? lakePrelude : opaque ? "uniform sampler2D skylineMap;uniform vec2 skylineOrigin;" : ""}
 void main() {`,
    )
    .replace(
      "float h=smoothstep(-.07,.51,sunnyRay.y / rangeToEye);",
      "float h=pow(smoothstep(-.03,.56,sunnyRay.y/rangeToEye),.76);",
    )
    .replace(
      "float fogRange=rangeToEye*mix(.925,1.045,valley);",
      "float fogRange=rangeToEye*mix(mix(.925,1.045,valley),.81,grade.y);",
    )
    .replace(
      "gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,fade);",
      `
   float luminous=grade.y*landLight.x;
   // Keep the model silhouettes distinct in clear weather.
   // Preserve the original falloff at the outermost chunk boundary.
   float portrait=1.-smoothstep(61.,107.,rangeToEye);
   fade=mix(fade,fade*fade,luminous*(.52+.37*portrait*step(1.5,grade.z)));
   gl_FragColor.rgb+=vec3(.01,.005,.002)*luminous*smoothstep(9.,48.,rangeToEye);
   gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,fade);`,
    );
  if (!s.fragmentShader.includes("varying vec3 editCellPosition;")) return;
  if (wave) {
    s.fragmentShader = s.fragmentShader.replace(
      "if(airState.x>.04&&airState.z>.1){",
      lakeFinish + "\n if(airState.x>.04&&airState.z>.1){",
    );
  } else if (opaque) {
    s.uniforms.feltMap = { value: cloth() };
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n" + details,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
       roughnessFactor=clamp((vSunnyTile<13.&&vSunnyTile>8.?.71:.89)-.34*max(airState.x,min(1.,waterInfo.x)),.28,.96);
    `,
      )
      .replace(
        "if(airState.x>.04&&dot(normal",
        finish + "\n if(airState.x>.04&&dot(normal",
      );
  }
}
