import * as THREE from "three";
export const EDIT_MASK_LIMIT = 32;
export const editMask = {
  count: { value: 0 },
  mins: {
    value: Array.from({ length: EDIT_MASK_LIMIT }, () => new THREE.Vector3()),
  },
  maxs: {
    value: Array.from({ length: EDIT_MASK_LIMIT }, () => new THREE.Vector3()),
  },
};
export function patchEditMask(shader) {
  shader.uniforms.editCount = editMask.count;
  shader.uniforms.editMins = editMask.mins;
  shader.uniforms.editMaxs = editMask.maxs;
  shader.vertexShader =
    "varying vec3 editCellPosition;\n" + shader.vertexShader;
  shader.vertexShader = shader.vertexShader.replace(
    "#include <begin_vertex>",
    "#include <begin_vertex>\neditCellPosition=(modelMatrix*vec4(position-normal*.001,1.)).xyz;",
  );
  shader.fragmentShader =
    `varying vec3 editCellPosition;
uniform int editCount;
uniform vec3 editMins[${EDIT_MASK_LIMIT}];
uniform vec3 editMaxs[${EDIT_MASK_LIMIT}];
` + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <clipping_planes_fragment>",
    `#include <clipping_planes_fragment>
for(int i=0;i<${EDIT_MASK_LIMIT};i++) {
  if(i>=editCount) break;
  if(all(greaterThanEqual(editCellPosition,editMins[i])) && all(lessThan(editCellPosition,editMaxs[i]))) discard;
}`,
  );
}
