import { liveSky } from "./marzipan-sky.js";
import { TOY } from "./performance.js";
import * as T from "three";

const delta = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
// A tiny independent scene avoids capturing the player's own meshes in reflections.
export function updateEnvMap(force = false) {
  const {
    scene,
    handScene,
    quality,
    skyUniforms: { top, bottom, air },
  } = this;
  if (
    quality === "low" ||
    !this.renderer.extensions.has("EXT_color_buffer_float")
  ) {
    scene.environment = handScene.environment = null;
    this.envRT?.dispose();
    this.envRT = null;
    if (this.pmrem) {
      this.pmrem.dispose();
      this.pmrem = null;
    }
    return;
  }
  const cave = this.subsurface || 0;
  scene.environmentIntensity = handScene.environmentIntensity =
    T.MathUtils.lerp(
      T.MathUtils.lerp(TOY[quality].env, 0.35, air.value.z),
      0.25,
      cave,
    );
  const age = this.elapsed - this.envTime;
  if (
    !force &&
    this.envRT &&
    age < 1.35 &&
    (age < 0.24 ||
      Math.max(
        delta(top.value, this.envTop),
        delta(bottom.value, this.envBottom),
      ) <= 0.04)
  )
    return;
  this.pmrem ??= new T.PMREMGenerator(this.renderer);
  if (!this.envScene) {
    this.envTop = new T.Color();
    this.envBottom = new T.Color();
    this.envScene = liveSky(this);
  }
  this.envTime = this.elapsed;
  this.envTop.copy(top.value);
  this.envBottom.copy(bottom.value);
  this.envRT?.dispose();
  this.envRT = this.pmrem.fromScene(this.envScene, 0.018, 0.1, 20, {
    size: quality === "high" ? 64 : 32,
  });
  scene.environment = handScene.environment = this.envRT.texture;
}
const inverse = new T.Quaternion(),
  peachFill = new T.Color("#ffeede"),
  honey = new T.Color("#ee9364");
export function syncHand(v) {
  const { handHemi: h, handSun: s, handTorch: t, hemi, sun, camera } = v;
  h.color.copy(hemi.color);
  h.groundColor.copy(hemi.groundColor);
  h.intensity = hemi.intensity * 1.13;
  h.color.lerp(peachFill, 0.25);
  h.groundColor.lerp(honey, 0.33);
  s.color.copy(sun.color);
  s.intensity = sun.intensity * 0.78;
  s.position
    .subVectors(sun.position, sun.target.position)
    .normalize()
    .applyQuaternion(inverse.copy(camera.quaternion).invert());
  const light = v.torchLights[0];
  const carried = [34, 52, 96, 100].includes(v.handItem);
  t.intensity = carried
    ? 0.65
    : Math.min(
        0.64,
        (light.intensity * 0.11) /
          (1 + 0.23 * camera.position.distanceToSquared(light.position)),
      );
  t.position.set(0.05, 0.08, -0.36);
}

function studioSky(top, bottom) {
  const envScene = new T.Scene();
  envScene.add(
    new T.Mesh(
      new T.SphereGeometry(10, 16, 8),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { zenith: top, horizon: bottom },
        vertexShader:
          "varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec3 ray;uniform vec3 zenith,horizon;
    void main(){ vec3 d=normalize(ray);
    vec3 c=mix(horizon,zenith,smoothstep(0.,.95,d.y));
    c=mix(c,vec3(.36,.29,.115)*horizon,smoothstep(.0,.43,-d.y));
    c+=3.2*horizon*pow(max(0.,dot(d,normalize(vec3(-.54,.73,.4)))),36.);
    gl_FragColor=vec4(c,1.);}`,
      }),
    ),
  );
  return envScene;
}
// The wardrobe has its own GL context. Bake its fixed softbox once and
// release the temporary generator and scene, never share GPU render targets.
export function wardrobeLight(renderer, scene) {
  if (!renderer.extensions.has("EXT_color_buffer_float")) return null;
  const dome = studioSky(
    { value: new T.Color("#9cd8ff") },
    { value: new T.Color("#fff3ce") },
  );
  const generator = new T.PMREMGenerator(renderer);
  const sky = generator.fromScene(dome, 0.04, 0.1, 20, { size: 32 });
  generator.dispose();
  dome.children[0].geometry.dispose();
  dome.children[0].material.dispose();
  scene.environment = sky.texture;
  scene.environmentIntensity = TOY.medium.env;
  return sky;
}
