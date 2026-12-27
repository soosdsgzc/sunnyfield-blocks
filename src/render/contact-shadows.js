import * as T from "three";
import { raycast } from "../game/physics.js";
import { TOY } from "./performance.js";
export class ContactShadowPool {
  constructor(scene, map) {
    const g = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.alpha = new T.InstancedBufferAttribute(new Float32Array(96), 1);
    g.setAttribute("strength", this.alpha);
    const m = new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    m.onBeforeCompile = (s) => {
      s.vertexShader =
        "attribute float strength; varying float weight;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nweight=strength;",
        );
      s.fragmentShader =
        "varying float weight;\n" +
        s.fragmentShader.replace(
          "#include <map_fragment>",
          "#include <map_fragment>\ndiffuseColor.a*=weight;",
        );
    };
    this.mesh = new T.InstancedMesh(g, m, 96);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.matrix = new T.Matrix4();
    scene.add(this.mesh);
  }
  begin(g, q) {
    this.world = g.world;
    this.p = g.player.p;
    this.cap = TOY[q].contacts;
    this.mesh.count = 0;
  }
  add(p, r, base = 0.72, player = false) {
    const m = this.mesh;
    if (
      m.count >= this.cap - (player ? 0 : 1) ||
      !this.world ||
      Math.hypot(p.x - this.p.x, p.z - this.p.z) > 34
    )
      return;
    const hit = raycast(
      this.world,
      { x: p.x, y: p.y + 0.15, z: p.z },
      { x: 0, y: -1, z: 0 },
      6,
    );
    if (!hit) return;
    const h = Math.max(0, hit.distance - 0.15),
      k = r / (1 + h * 0.28);
    this.matrix
      .makeScale(k, 1, k)
      .setPosition(p.x, p.y + 0.161 - hit.distance, p.z);
    this.alpha.setX(m.count, base / (1 + h * 0.9));
    m.setMatrixAt(m.count++, this.matrix);
  }
  finish() {
    this.mesh.visible = !!this.mesh.count;
    this.mesh.instanceMatrix.needsUpdate = this.alpha.needsUpdate = true;
  }
}

export { ContactShadowPool as ContactShadows };
