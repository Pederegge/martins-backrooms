// Myke skygger rett under ting som står på et gulv. Uten dem ser tingene ut som de svever.
import * as THREE from 'three';

// Myke skygger der noe står på noe. Hvert sted er { at: [x, y, z], wide: [halv bredde, halv dybde], round, soft, much }. round er 1 for runde ting og 0 for firkantede.
export function grounded(places) {
  const g = new THREE.InstancedBufferGeometry();
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  g.index = flat.index;
  g.setAttribute('position', flat.attributes.position);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(places.flatMap(({ at: [x, y, z], turn = 0 }) => [x, y, z, turn])), 4));
  g.setAttribute('shape', new THREE.InstancedBufferAttribute(new Float32Array(places.flatMap(({ wide, round = 0, soft = 0.6 }) => [...wide, round, soft])), 4));
  g.setAttribute('much', new THREE.InstancedBufferAttribute(new Float32Array(places.map(({ much = 0.6 }) => much)), 1));
  g.instanceCount = places.length;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: /* glsl */`
      attribute vec4 place, shape; attribute float much; varying vec2 vAt; varying vec4 vShape; varying float vMuch;
      void main() {
        vAt = position.xz * (shape.xy + shape.w); vShape = shape; vMuch = much;
        float s = sin(place.w), c = cos(place.w);
        gl_Position = projectionMatrix * viewMatrix * vec4(place.xyz + vec3(vAt.x * c + vAt.y * s, 0.012, vAt.y * c - vAt.x * s), 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vAt; varying vec4 vShape; varying float vMuch;
      void main() {
        vec2 q = abs(vAt) - vShape.xy;
        float box = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0), ball = (length(vAt / vShape.xy) - 1.0) * min(vShape.x, vShape.y);
        float a = 1.0 - clamp(mix(box, ball, vShape.z) / vShape.w, 0.0, 1.0);
        gl_FragColor = vec4(0.05, 0.02, 0.01, a * a * vMuch);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}
