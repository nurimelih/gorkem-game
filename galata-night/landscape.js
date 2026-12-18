import * as T from 'three';

// Run after instancing, including in the depth pass. This keeps all street
// furniture, tyre contact points and shadows registered with the road mesh.
export function installLandscape() {
  const chunks = T.ShaderChunk;
  chunks.common += `
    vec4 streetPoint(vec4 p) {
      float shore = smoothstep(74.,122.,abs(mod(p.x-110.+216.,432.)-216.));
      return vec4(p.x + 8.*sin(p.z*.044)+3.*sin(p.z*.076),
        p.y + shore*(4.4*sin(p.z*.038)+3.6*sin(p.x*.041)),
        p.z + 8.*sin(p.x*.042), p.w);
    }
  `;
  chunks.project_vertex = chunks.project_vertex.replace('modelViewMatrix * mvPosition',
    'viewMatrix * streetPoint(modelMatrix * mvPosition)');
  chunks.worldpos_vertex = chunks.worldpos_vertex.replace('modelMatrix * worldPosition',
    'streetPoint(modelMatrix * worldPosition)');
  T.ShaderLib.sprite.vertexShader = T.ShaderLib.sprite.vertexShader.replace('modelViewMatrix[ 3 ]',
    'viewMatrix * streetPoint(modelMatrix[3])');
}

// Undo the local horizontal shear for rigid vehicles. Leave the height gradient
// intact so the wheels follow the pitch and camber of the road.
const basis = new T.Matrix4();
export function alignVehicle(g) {
  const {x,z}=g.position;
  const a=.352*Math.cos(z*.044)+.228*Math.cos(z*.076);
  const b=.336*Math.cos(x*.042);
  const d=1-a*b;
  const c=Math.cos(g.rotation.y),s=Math.sin(g.rotation.y);
  const forwardX=s+a*c, forwardZ=c+b*s;
  const yaw=Math.atan2(forwardX,forwardZ);
  g.matrixAutoUpdate=false;
  basis.makeRotationFromEuler(new T.Euler(0,yaw,g.rotation.z));
  g.matrix.set(1/d,0,-a/d,0, 0,1,0,0, -b/d,0,1/d,0, 0,0,0,1);
  g.matrix.multiply(basis).setPosition(g.position);
  g.matrixWorldNeedsUpdate=true;
}
