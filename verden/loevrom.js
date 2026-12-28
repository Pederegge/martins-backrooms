// Et rom av grønne blader rundt deg, i de samme fargene som startmenyen. Det står bak tavla mellom banene, så den ikke henger i et tomt, svart rom.
import * as THREE from 'three';

const FAR = 6; // meter ut til bladene

export class LeafRoom {
  constructor(scene) {
    this.uniforms = { uTime: { value: 0 }, uShow: { value: 0 } };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(FAR, 32, 20), new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        varying vec3 vWay; uniform float uTime, uShow;
        // En ring med blader som peker inn mot midten. from er der spissene begynner, og many hvor mange det er.
        void ring(inout vec3 c, float off, float turn, float from, float many, float shift, vec3 colour) {
          float at = turn * many + shift + 0.05 * sin(uTime * 0.5 + shift * 9.0), one = floor(at), s = abs(fract(at) - 0.5) * 2.0;
          float luck = fract(sin(mod(one, many) * 12.99 + shift * 78.2) * 437.5);
          float deep = off - from - 0.09 * luck, edge = 0.34 * pow(s, 1.6), soft = fwidth(off) * 1.5 + 0.002;
          float leaf = smoothstep(-soft, soft, deep - edge);
          float rib = 1.0 - smoothstep(0.0, 0.07, s);
          c = mix(c, colour * (0.86 + 0.28 * luck + 0.3 * rib) * mix(0.62, 1.0, smoothstep(0.0, 0.12, deep - edge)), leaf);
        }
        void main() {
          vec3 d = normalize(vWay);
          float off = acos(clamp(-d.z, -1.0, 1.0)), turn = atan(d.y, d.x) / 6.28318 + 0.5;
          vec3 c = mix(vec3(0.030, 0.150, 0.098), vec3(0.006, 0.030, 0.022), smoothstep(0.1, 1.0, off));
          ring(c, off, turn, 0.62, 17.0, 0.1, vec3(0.012, 0.089, 0.060));
          ring(c, off, turn, 0.76, 17.0, 0.6, vec3(0.009, 0.069, 0.045));
          ring(c, off, turn, 0.92, 15.0, 0.3, vec3(0.006, 0.041, 0.027));
          ring(c, off, turn, 1.10, 13.0, 0.8, vec3(0.004, 0.024, 0.016));
          gl_FragColor = vec4(c, uShow);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.renderOrder = 991; // over mørket og under tavla
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  // at er der hodet er, og way retningen tavla henger i.
  update(delta, at, way, show) {
    this.mesh.position.copy(at);
    this.mesh.rotation.y = way + Math.PI;
    this.uniforms.uTime.value += delta;
    this.uniforms.uShow.value = show;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
