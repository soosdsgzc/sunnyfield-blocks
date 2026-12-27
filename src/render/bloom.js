import { mountLens, focusPrelude, focusFragment } from "./lens.js";
import { TOY } from "./performance.js";
import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// RGB is linear scene colour. Values above one in the HDR alpha channel are
// reserved for emitters. A white wall or a white cloud cannot bloom by itself.
class LampBloom extends UnrealBloomPass {
  constructor(high) {
    super(
      new T.Vector2(64, 64),
      high ? 0.34 : 0.25,
      high ? 0.58 : 0.51,
      high ? 0.85 : 0.9,
    );
    this.levels = TOY[high ? "high" : "medium"].bloom;
    this.quad = new FullScreenQuad();
    const filter = this.materialHighPassFilter;
    filter.fragmentShader = filter.fragmentShader.replace(
      "float v = luminance( texel.xyz );",
      "float v = luminance(texel.rgb)*smoothstep(1.005,1.16,texel.a);",
    );
  }
  setSize(w, h) {
    const factor = Math.min(
      this.levels === 3 ? 0.73 : 0.5,
      1550 / Math.max(w, h),
    );
    super.setSize(Math.max(64, w * factor), Math.max(64, h * factor));
  }
  render(renderer, write, read) {
    // Reuse Three's high-pass filter and separable kernels. Fuse the additive
    // composite with OutputPass to avoid a second full-resolution HDR resolve.
    const draw = (material, target) => {
      renderer.setRenderTarget(target);
      this.quad.material = material;
      this.quad.render(renderer);
    };
    this.highPassUniforms.tDiffuse.value = read.texture;
    this.highPassUniforms.luminosityThreshold.value = this.threshold;
    draw(this.materialHighPassFilter, this.renderTargetBright);
    let source = this.renderTargetBright;
    for (let i = 0; i < this.levels; i++) {
      const m = this.separableBlurMaterials[i],
        a = this.renderTargetsHorizontal[i],
        b = this.renderTargetsVertical[i];
      m.uniforms.colorTexture.value = source.texture;
      m.uniforms.direction.value = UnrealBloomPass.BlurDirectionX;
      draw(m, a);
      m.uniforms.colorTexture.value = a.texture;
      m.uniforms.direction.value = UnrealBloomPass.BlurDirectionY;
      draw(m, b);
      source = b;
    }
  }
  attach(out) {
    out.uniforms.tiltStep = { value: new T.Vector2() };
    let decl = focusPrelude + "uniform vec2 tiltStep;\n",
      mix = "";
    for (let i = 0; i < this.levels; i++) {
      const name = "bloomMap" + i;
      decl += "uniform sampler2D " + name + ";\n";
      out.uniforms[name] = { value: this.renderTargetsVertical[i].texture };
      const gain = T.MathUtils.lerp(1 - 0.24 * i, 0.28 + 0.24 * i, this.radius);
      mix +=
        "gl_FragColor.rgb+=texture2D(" +
        name +
        ",vUv).rgb*" +
        (gain * this.strength).toFixed(4) +
        ";\n";
    }
    out.material.fragmentShader = out.material.fragmentShader
      .replace("void main()", decl + "void main()")
      .replace(
        "// tone mapping",
        focusFragment +
          mix +
          `
    vec2 edge=vUv-.5;
    gl_FragColor.rgb*=1.-.068*smoothstep(.08,.53,dot(edge,edge));
    gl_FragColor.a=1.;
    // tone mapping`,
      )
      .replace(
        "// color space",
        `
      float luma=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
      gl_FragColor.rgb=clamp(mix(vec3(luma),gl_FragColor.rgb,1.06),0.,1.);
      // color space`,
      );
  }
  dispose() {
    this.quad.dispose();
    super.dispose();
  }
}
export function resizeLighting(v) {
  const r = v.renderer,
    tier = v.quality;
  if (v.fx?.tier !== tier) {
    if (v.fx) {
      for (const pass of v.fx.passes) pass.dispose();
      v.fx.dispose();
      v.fx = null;
    }
    if (tier === "low" || !r.extensions.has("EXT_color_buffer_float")) return;
    const fx = (v.fx = new EffectComposer(r));
    fx.tier = tier;
    // RenderPass is the only pass writing the full-sized scene.
    const gl = r.getContext();
    const samples = gl.getInternalformatParameter(
      gl.RENDERBUFFER,
      gl.RGBA16F,
      gl.SAMPLES,
    );
    fx.readBuffer.samples = Array.from(samples || []).find((n) => n <= 4) || 0;
    const glow = new LampBloom(tier === "high"),
      out = new OutputPass();
    // OutputPass writes directly to the canvas. Never rotate the multisampled
    // scene buffer with the unused scratch target on alternate frames.
    out.needsSwap = false;
    mountLens(fx, out);
    glow.attach(out);
    fx.tilt = out.uniforms.tiltStep;
    fx.radius = TOY[tier].tilt;
    fx.addPass(new RenderPass(v.scene, v.camera));
    fx.addPass(glow);
    fx.addPass(out);
  }
  v.fx.setPixelRatio(r.getPixelRatio());
  v.fx.setSize(innerWidth, innerHeight);
}
export function emitters(v) {
  v.sunOrb.material.color.multiplyScalar(3.2);
  v.sunOrb.material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      "#include <opaque_fragment>\n gl_FragColor.a=2.;",
    );
  };
  // Preserve normal colour blending, accumulate only the night-light tag.
  Object.assign(v.glass, {
    blending: T.CustomBlending,
    blendSrc: T.SrcAlphaFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.ConstantAlphaFactor,
    blendDstAlpha: T.OneFactor,
    blendAlpha: 0,
  });
}
export function emissiveBloom(material) {
  material.userData.emissiveBloom = true;
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      "#include <opaque_fragment>\ngl_FragColor.a=2.;",
    );
  };
  return material;
}
