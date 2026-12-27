import * as T from "three";

// Every effect shares the scene render. Sample its resolved linear HDR and
// non-linear depth only after RenderPass has finished. The view model, text,
// badges and controls are drawn later and never pass through this lens.
export function mountLens(fx, out) {
  const target = fx.readBuffer;
  const depth = new T.DepthTexture(
    target.width,
    target.height,
    T.UnsignedIntType,
  );
  depth.name = "晴野 • 镜头深度";
  depth.minFilter = depth.magFilter = T.NearestFilter;
  depth.generateMipmaps = false;
  target.depthTexture = depth;
  target.resolveDepthBuffer = true;
  out.uniforms.depthScene = { value: depth };
  fx.lens = out.uniforms.focusPlane = { value: new T.Vector4() };
}

export function focusLens(v) {
  const { fx, camera, dipped, planView } = v;
  if (!fx) return;
  const f = fx.lens.value;
  const { width, height } = fx.readBuffer;
  // Units are pixels at a 1000 px high image. Cap the support on large
  // displays. There is no focus hunting or camera-based focus animation.
  const r = Math.min(
    5.35,
    ((fx.tier === "high" ? 3.11 : 2.28) * height) / 1000,
  );
  if (dipped || planView) f.set(camera.near, camera.far, 0, 0);
  else f.set(camera.near, camera.far, r / width, r / height);
}

export const focusPrelude = `
 uniform sampler2D depthScene;
 uniform vec4 focusPlane;
 vec3 symmetricPair(sampler2D source,vec2 p,vec2 axis,vec3 safe){
   return min(safe,texture2D(source,p+axis).rgb)+min(safe,texture2D(source,p-axis).rgb);
 }
 vec3 aperture(sampler2D source,vec2 p,vec2 stepUV,vec3 central) {
   // A fixed symmetric disc gives a repeatable soft edge without dither,
   // temporal ghosting, a second full-screen pass or a downsampled halo.
   vec3 sum=central*1.4;
   vec3 safe=central*1.85+vec3(.45,.34,.26);
   sum+=symmetricPair(source,p,stepUV*vec2(.385,.148),safe)*1.09;
   sum+=symmetricPair(source,p,stepUV*vec2(-.16,.416),safe)*1.09;
   sum+=symmetricPair(source,p,stepUV*vec2(.826,.017),safe)*.73;
   sum+=symmetricPair(source,p,stepUV*vec2(.607,.607),safe)*.73;
   sum+=symmetricPair(source,p,stepUV*vec2(.0,.888),safe)*.73;
   sum+=symmetricPair(source,p,stepUV*vec2(-.623,.63),safe)*.73;
   return sum/(1.4+4.*1.09+8.*.73);
 }
`;
export const focusFragment = `
   if(focusPlane.z>0. && vUv.y>.18){
     float d=texture2D(depthScene,vUv).x;
     float z=focusPlane.x*focusPlane.y/max(.0001,focusPlane.y-d*(focusPlane.y-focusPlane.x));
     // The far plane leans away from the player below the horizon. Inside
     // interaction range the CoC is zero even when looking straight up.
     float lean=smoothstep(.19,.83,vUv.y);
     float farAmount=smoothstep(25.-9.*lean,55.-18.*lean,z)*smoothstep(.18,.55,vUv.y);
     float edge=tiltStep.x>0.?smoothstep(.68,.989,vUv.y)*smoothstep(9.,24.,z):0.;
     float safeTarget=smoothstep(.028,.103,length(vUv-.5));
     float fill=max(farAmount*.984,edge)*safeTarget;
     if(fill>.009){
       vec2 radius=(focusPlane.zw*(.41+.59*farAmount)+tiltStep*edge*.57);
       gl_FragColor.rgb=mix(gl_FragColor.rgb,aperture(tDiffuse,vUv,radius,gl_FragColor.rgb),fill);
     }
   }
`;
