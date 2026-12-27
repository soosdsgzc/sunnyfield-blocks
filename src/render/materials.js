import { blooms } from "./florets.js";
import { veneerShader } from "./velour.js";
import { atmosphere } from "./weather.js";
import { nightLight, skyColors } from "./lighting.js";
import { patchEditMask } from "./edit-mask.js";
import * as THREE from "three";
export function atlasMaterial(atlas, opts = {}, wave = false) {
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.79,
    metalness: 0,
    map: atlas.texture,
    vertexColors: true,
    alphaTest: 0.35,
    alphaToCoverage: true,
    ...opts,
  });
  patchAtlas(material, wave, true, atlas);
  return material;
}
export function patchAtlas(
  material,
  wave = false,
  clipEdits = true,
  atlas = null,
) {
  material.defaultAttributeValues = { hydro: [0, 0] };
  const time = { value: 0 };
  material.userData.time = time;
  material.onBeforeCompile = (s) => {
    if (clipEdits) patchEditMask(s);
    if (atlas?.relief) {
      s.uniforms.reliefMap = { value: atlas.relief };
      s.uniforms.reliefRange = atlas.range;
      s.fragmentShader =
        "uniform sampler2D reliefMap; uniform float reliefRange;\n" +
        s.fragmentShader.replace(
          "#include <normal_fragment_maps>",
          `
 #include <normal_fragment_maps>
 vec3 rx=dFdx(-vViewPosition),ry=dFdy(-vViewPosition);
 vec2 ux=dFdx(vMapUv),uy=dFdy(vMapUv);
 float dist=length(sunnyRay);
 vec3 sculptN=normal;
 float sculptGain=0.;
 if(dist<reliefRange){
  vec2 at=vec2((mod(vSunnyTile,16.)*32.+8.+fract(vMapUv.x)*16.)/512.,1.-(floor(vSunnyTile/16.)*32.+8.+(1.-fract(vMapUv.y))*16.)/256.);
  vec2 d=vec2(.03125,.0625);
  vec3 tilt=textureGrad(reliefMap,at,ux*d,uy*d).xyz*255.-128.;
  vec3 tu=cross(ry,normal),tv=cross(normal,rx);
  vec3 U=tu*ux.x+tv*uy.x,V=tu*ux.y+tv*uy.y;
  float scale=inversesqrt(max(1.e-12,max(dot(U,U),dot(V,V))));
  // Share this single sample between direct light and the tiny satin glint.
  sculptGain=(1.-smoothstep(.5*reliefRange,reliefRange,dist))*smoothstep(.15,3.,length(tilt.xy));
  sculptN=normalize(normal*max(tilt.z,1.)+(U*tilt.x+V*tilt.y)*scale);
  normal=normalize(mix(normal,sculptN,.82*sculptGain));
 }`,
        );
    }
    // r187 adds diffuse IBL to Lambert and Phong too. The terrain already
    // receives a full hemisphere fill. Keep only a hint of sky bounce here.
    s.fragmentShader = s.fragmentShader.replace(
      "#include <lights_fragment_maps>",
      THREE.ShaderChunk.lights_fragment_maps.replace(
        "getIBLIrradiance( geometryNormal )",
        "0.16 * getIBLIrradiance( geometryNormal )",
      ),
    );
    s.uniforms.sunnyTime = time;
    s.uniforms.airState = atmosphere;
    s.uniforms.sunnyNight = nightLight;
    s.vertexShader =
      "uniform vec3 airState;attribute float tile; varying float vSunnyTile; uniform float sunnyTime;\n" +
      s.vertexShader;
    s.vertexShader = s.vertexShader.replace(
      "#include <uv_vertex>",
      "#include <uv_vertex>\nvSunnyTile=tile;",
    );
    // Use the same gradient, tone map and output space as the sky itself.
    // Stock fog blends after ACES, leaving silhouettes at the streaming edge.
    if (s.fragmentShader.includes("#include <fog_fragment>")) {
      s.uniforms.sunOrbDir = skyColors.orb;
      s.uniforms.landLight = skyColors.air;
      s.uniforms.waterSun = skyColors.waterSun;
      s.uniforms.skyZenith = skyColors.top;
      s.uniforms.skyHorizon = skyColors.bottom;
      s.vertexShader =
        "attribute vec2 hydro; varying vec2 waterInfo; varying vec3 sunnyRay;\n" +
        s.vertexShader.replace(
          "#include <fog_vertex>",
          "waterInfo=hydro*vec2(.25,1.);sunnyRay = mvPosition.xyz * mat3(viewMatrix);",
        );
      s.fragmentShader =
        "varying vec2 waterInfo; varying vec3 sunnyRay; uniform vec3 skyHorizon, skyZenith,sunOrbDir; uniform vec4 landLight;uniform float waterSun;\n" +
        s.fragmentShader.replace(
          "#include <fog_fragment>",
          `
        #ifdef USE_FOG
          float rangeToEye=length(sunnyRay);
          if (rangeToEye>1.) {
            float h=smoothstep(-.07,.51,sunnyRay.y / rangeToEye);
            vec3 horizon=mix(skyHorizon,skyZenith,h);
            #ifdef TONE_MAPPING
              horizon=toneMapping(horizon);
            #endif
            vec3 haze=linearToOutputTexel(vec4(horizon,1.)).rgb;
            float worldY=cameraPosition.y+sunnyRay.y;
            float valley=1.-smoothstep(69.,89.,worldY);
            float fogRange=rangeToEye*mix(.925,1.045,valley);
            float lightMist=.03+valley*(.055+.11*landLight.y);
            float fade=mix(smoothstep(fogNear,fogFar,fogRange),smoothstep(22.,fogFar,rangeToEye),lightMist);
            fade=max(fade,smoothstep(fogFar*.87,fogFar,rangeToEye));
            gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,fade);
          }
        #endif
      `,
        );
    }
    if (!wave && clipEdits)
      s.vertexShader = s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 // Break up the repeated diagonals in a ripe field. Rotate about
 // the root within the same block, including the depth pass.
 if(abs(tile-42.)<.1){
   vec2 center=floor(position.xz)+.5;
   float seed=fract(52.982*fract(dot(center,vec2(.06711,.00584))));
   float a=seed*1.57;
   float c=cos(a), s=sin(a);
   vec2 bend=mat2(c,-s,s,c)*(position.xz-center)*.784;
   float tip=fract(position.y);
   transformed.xz=center+bend+vec2(.041,-.03)*sin(seed*75.3);
   transformed.x+=airState.z*tip*.039*sin(1.1*center.x+center.y+sunnyTime*2.4);
   transformed.y+=tip*(.052-.129*fract(seed*51.74));
 }
 if(tile>=35.9&&tile<=37.1){transformed.x+=airState.z*(.025+.04*airState.x)*sin(position.x*1.1+position.z+sunnyTime*2.4)*uv.y;}`,
      );
    if (wave)
      s.vertexShader = s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntransformed.y += .025*sin(position.x*.7+sunnyTime*1.3)*cos(position.z*.55+sunnyTime*.8);",
      );
    s.fragmentShader =
      "varying float vSunnyTile; uniform float sunnyNight,sunnyTime;uniform vec3 airState;\n" +
      s.fragmentShader;
    s.fragmentShader = s.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      if((vSunnyTile>12.8&&vSunnyTile<14.2))diffuseColor.rgb*=vec3(1.+airState.y,1.-airState.y*.22,1.-airState.y*.55);
      if(abs(vSunnyTile-34.0)<.1 && fract(vMapUv.y)>.65) totalEmissiveRadiance+=vec3(1.0,.47,.09)*(1.55+sunnyNight*2.65);
      if(vSunnyTile>=83.9 && vSunnyTile<=88.1)totalEmissiveRadiance+=diffuseColor.rgb*.42;
      if(abs(vSunnyTile-126.)<.1 || abs(vSunnyTile-96.)<.1 || abs(vSunnyTile-100.)<.1 || abs(vSunnyTile-102.)<.1 || (vSunnyTile>103.5&&vSunnyTile<105.5))totalEmissiveRadiance+=diffuseColor.rgb*(1.2+sunnyNight);
      if(abs(vSunnyTile-81.0)<.1)totalEmissiveRadiance+=vec3(.58,.15,.84);
      if(abs(vSunnyTile-83.0)<.1)totalEmissiveRadiance+=vec3(.024,.18,.24);
      if(abs(vSunnyTile-71.0)<.1)totalEmissiveRadiance+=vec3(.12,.5,.65);
      if(abs(vSunnyTile-72.0)<.1)totalEmissiveRadiance+=vec3(.6,.37,.10);
      if(abs(vSunnyTile-18.0)<.1 || abs(vSunnyTile-118.5)<.6) {
        float duskGlow=max(sunnyNight,landLight.y*.65);
        // Warm the pane, leaving enough transparency to see through it.
        vec2 pane=abs(fract(vMapUv)-.5);
        float edge=smoothstep(.28,.48,max(pane.x,pane.y));
        totalEmissiveRadiance+=vec3(1.0,.47,.105)*duskGlow*(1.63+.62*edge);
        diffuseColor.a=mix(diffuseColor.a,max(diffuseColor.a,.37+.19*edge),duskGlow);
      }
    `,
    );
    if (clipEdits && s.fragmentShader.includes("varying vec3 sunnyRay;"))
      s.fragmentShader = s.fragmentShader.replace(
        "#include <opaque_fragment>",
        ` 
 vec2 pool=(cameraPosition+sunnyRay).xz;
 ${
   wave
     ? `vec3 eyeRay=normalize(sunnyRay);
 float cascade=1.-abs(dot(normal,viewMatrix[1].xyz));
 float a=sin(dot(pool,vec2(1.83,2.42))+sunnyTime*1.73);
 float b=sin(dot(pool,vec2(-1.24,4.87))-sunnyTime*1.19+a*.8);
 float c=cos(dot(pool,vec2(3.6,-1.07))+sunnyTime*.86);
 vec3 rippleN=normalize(vec3(.08*a+.05*c,1.,.095*b+.035*a));
 float fresnel=pow(1.-abs(dot(rippleN,eyeRay)),3.);
 vec3 bounce=reflect(eyeRay,rippleN);
 vec3 airColor=mix(skyHorizon,skyZenith,smoothstep(.05,.82,bounce.y));
 float glint=pow(max(0.,dot(bounce,sunOrbDir)),105.);
 float fleck=smoothstep(1.62,1.97,a+b)*smoothstep(-.6,.3,c);
 float deep=smoothstep(.7,3.15,waterInfo.x);
 vec3 lake=mix(vec3(.055,.56,.50),vec3(.01,.16,.30),deep);
 outgoingLight=mix(outgoingLight*.09+lake*(.065+.65*landLight.x),airColor,.035+.57*fresnel);
 outgoingLight+=vec3(1.,.82,.52)*glint*landLight.w*2.6+vec3(.13,.32,.38)*fleck*(.2+landLight.x);
 if(cascade>.7){
 float lace=sin(dot(pool,vec2(7.4))+sin(editCellPosition.y*1.17+sunnyTime*4.));
 outgoingLight+=vec3(.42,.59,.66)*smoothstep(.48,.97,lace)*(.25+.75*landLight.x);
 }
 diffuseColor.a=clamp(.395+.395*deep+.37*fresnel+.12*fleck,.38,.94);
 if(waterInfo.y>.5 && cascade<.2){
  vec2 u=fract(pool);
  vec4 flags=mod(floor((waterInfo.y+.1)/vec4(1.,2.,4.,8.)),2.);
  vec4 edges=vec4(u.x,1.-u.x,u.y,1.-u.y)+1.-flags;
  float shore=min(min(edges.x,edges.y),min(edges.z,edges.w));
  float foam=(1.-smoothstep(.012,.19+.07*a+.026*c,shore))*(.79+.2*b);
  outgoingLight=mix(outgoingLight,vec3(.8,1.,.94)*(.12+landLight.x),foam);
  diffuseColor.a=mix(diffuseColor.a,.96,foam);
 }
 if(airState.x>.04&&airState.z>.1){
 vec2 p=pool*1.35;
 float t=fract(sunnyTime*1.47+fract(sin(dot(floor(p),vec2(37.1,85.2)))*4731.));
 float ring=abs(length(fract(p)-.5)-.46*t);
 outgoingLight+=airState.x*(1.-smoothstep(.01,.045,ring))*(1.-t)*.75;
 }`
     : `float grass=1.-step(.1,abs(vSunnyTile-45.));
 bool foliage=(vSunnyTile>12.8&&vSunnyTile<14.2)||abs(vSunnyTile-53.)<.1||(vSunnyTile>=72.9&&vSunnyTile<74.2)||(vSunnyTile>=76.9&&vSunnyTile<80.2);
 if(grass>.5||foliage||vSunnyTile<8.){
   vec2 tilePos=floor(editCellPosition.xz);
   float grain=fract(52.982*fract(dot(tilePos,vec2(.06711,.00584))));
   float patchTone=sin(pool.x*.51+sin(pool.y*.45))*cos(pool.y*.77+pool.x*.19);
   float field=sin(pool.y*.22+pool.x*.33+sunnyTime*.13);
   outgoingLight*=.965+.083*patchTone+.053*field+.068*grain;
   if(grass>.5 || foliage){
     outgoingLight*=mix(vec3(.62,.92,1.14),vec3(1.19,1.04,.82),.51+.23*patchTone+.21*field);
     if(foliage)outgoingLight+=vec3(.046,.09,.027)*landLight.x*grain;
   }
 }
 if(waterInfo.x>.01 && landLight.x>.1){
   vec2 ca=pool+editCellPosition.y*vec2(.45,-.39);
   float t=sunnyTime*.83;
   float net=sin(ca.x*3.7+sin(ca.y*4.1+t))+cos(ca.y*3.5+sin(ca.x*2.7-t));
   float net2=sin(ca.y*5.4+t+cos(ca.x*3.1-t))+cos(ca.x*4.7-t*.64);
   float lines=1.-smoothstep(.015,.19,abs(net+.24*net2));
   lines+=.48*(1.-smoothstep(.0,.18,abs(net2)));
   outgoingLight+=mix(vec3(.201,.454,.372),vec3(.115,.23,.185),smoothstep(1.,1.6,waterInfo.x))*lines*landLight.x*waterSun*exp(-.24*waterInfo.x)*(.18+.82*abs(dot(normal,viewMatrix[1].xyz)));
 }
 // A small analytic specular lobe keeps the existing AO and shadow pass.
 float id=floor(vSunnyTile+.5);
 bool ore=(id>=15.&&id<=17.)||(id>=84.&&id<=88.);
 bool stone=id==3.||id==4.||id==20.||id==21.||id==82.||id==94.||id==95.||id==97.||id==99.|| (id>=120.&&id<=122.);
 bool snow=id==64.;
 bool plant=foliage||id==42.||id==36.||id==37.||id==38.||id==39.||id==89.;
 float daylight=landLight.x*landLight.w;
 vec3 V=normalize(-sunnyRay);
 vec3 N=normalize(normal*mat3(viewMatrix));
 if(plant) {
   float rim=pow(max(0.,dot(-V,sunOrbDir)),3.);
   outgoingLight+=vec3(.28,.35,.063)*daylight*rim*(.32+.68*(1.-abs(dot(V,N))));
 }else if(daylight>.02){
   float wet=max(airState.x,waterInfo.y>15.? .9:0.);
   if(waterInfo.x>.1)wet=1.;
   float polished=ore?smoothstep(.08,.34,length(diffuseColor.rgb-vec3(diffuseColor.g))):0.;
   float roughness=mix(stone?.64:ore?.51:snow?.68:.93,.39,wet);
   vec3 pixel=floor(editCellPosition*16.);
   float grain=fract(52.982*fract(dot(pixel,vec3(.06711,.01752,.00584))));
   float fade=1.-smoothstep(5.,23.,length(sunnyRay));
   vec3 grainN=vec3(grain-.5,fract(grain*7.)-.5,fract(grain*13.)-.5);
   vec3 micro=normalize(N+grainN*(stone||ore||snow?.135:.039)*fade);
   ${
     atlas?.relief
       ? `
    if(sculptGain>.001) {
      vec3 bumpN=normalize(sculptN*mat3(viewMatrix));
      float bumpShade=mix(1.,mix(.78,1.20,clamp(dot(bumpN,sunOrbDir)*.5+.5,0.,1.)),sculptGain*daylight);
      outgoingLight*=bumpShade;
      micro=normalize(mix(micro,bumpN,.65*sculptGain));
      bool timber=(id>=9.&&id<=12.)||id==75.||id==76.||id==98.||id==123.;
      if(timber||stone)roughness=mix(roughness,timber?.56:.50,sculptGain*(1.-wet));
    }`
       : ""
   }
   vec3 H=normalize(sunOrbDir+V);
   float nh=clamp(dot(micro,H),0.,1.);
   float shine=pow(nh,mix(115.,10.,roughness));
   float lit=daylight*max(0.,dot(N,sunOrbDir))*smoothstep(.024,.32,max(outgoingLight.g,outgoingLight.r));
   vec3 spec=mix(vec3(1.,.91,.74),diffuseColor.rgb*2.1,polished);
   outgoingLight+=spec*lit*shine*(.008+.13*(1.-roughness)+.18*polished+.15*wet);
   if(snow) outgoingLight+=mix(vec3(.4,.67,1.),vec3(1.,.89,.62),grain)*lit*fade*smoothstep(.96,1.,grain)*(.07+.39*shine);
   if(wet>0.)outgoingLight=mix(outgoingLight,outgoingLight*vec3(.74,.84,.90)+skyHorizon*.07,wet);
 }
 if(airState.x>.04&&dot(normal,viewMatrix[1].xyz)>.9){
 float shine=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);
 outgoingLight=outgoingLight*(1.-airState.x*.13)+skyHorizon*airState.x*(.08+.42*shine);
 }`
 }
 #include <opaque_fragment>
 ${
   material.transparent
     ? ""
     : `if(abs(vSunnyTile-96.)<.1||abs(vSunnyTile-100.)<.1||abs(vSunnyTile-102.)<.1) gl_FragColor.a=2.;
 if(abs(vSunnyTile-34.)<.1 && fract(vMapUv.y)>.65) gl_FragColor.a=2.;
 if(abs(vSunnyTile-71.)<.1||abs(vSunnyTile-72.)<.1||abs(vSunnyTile-81.)<.1||abs(vSunnyTile-83.)<.1||abs(vSunnyTile-126.)<.1){
   gl_FragColor.a=2.;
   gl_FragColor.rgb+=totalEmissiveRadiance*(.6+1.75*sunnyNight);
 }`
 }`,
      );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <map_fragment>",
      THREE.ShaderChunk.map_fragment.replace(
        "texture2D( map, vMapUv )",
        "textureGrad(map, vec2((mod(vSunnyTile,16.0)*32.0+8.0+fract(vMapUv.x)*16.0)/512.0,1.0-(floor(vSunnyTile/16.0)*32.0+8.0+(1.0-fract(vMapUv.y))*16.0)/256.0),dFdx(vMapUv)*vec2(16.0/512.0,-16.0/256.0),dFdy(vMapUv)*vec2(16.0/512.0,-16.0/256.0))",
      ),
    );
    if (!wave && !material.transparent && clipEdits) blooms(s);
    veneerShader(s, wave, !!atlas?.relief);
  };
  material.customProgramCacheKey = () =>
    (wave ? "sunny-atlas-water-v2" : "sunny-atlas-v2") +
    (clipEdits ? "-mask" : "-preview") +
    (material.transparent ? "-clear" : "-solid") +
    (atlas?.relief ? "-relief" : "");
  return material;
}
