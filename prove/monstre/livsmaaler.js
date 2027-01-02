// Navnet og livet til bossen, over hodet på den. Er den høy eller nær, senkes det så du ser det uten å legge hodet bakover.
import * as THREE from 'three';
import { beatOf } from './rasende.js';

const FAR = 3.2;       // så langt unna henger det, i meter, eller nærmere når bossen er det
const STEEP = 0.36;    // høyeste vinkel over øynene dine, i radianer
const [W, H] = [768, 144];

const HOT = new THREE.Color('#ffc23a');
const way = new THREE.Vector3();
// Navnet og rammen er et bilde som tegnes én gang for hver boss. Selve strekene er tall skjermkortet får, for ble bildet tegnet på nytt hver gang de krympet, rykket det midt i kampen.
const [LEFT, LONG, LOW, HIGH] = [22 / W, (W - 44) / W, 1 - 120 / H, 1 - 96 / H];
const material = (map) => new THREE.ShaderMaterial({
  uniforms: { uMap: { value: map }, uOpacity: { value: 0 }, uFull: { value: 1 }, uGhost: { value: 1 }, uColour: { value: new THREE.Color() }, uPale: { value: new THREE.Color('#e8c27a') } },
  transparent: true, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D uMap; uniform float uOpacity, uFull, uGhost; uniform vec3 uColour, uPale; varying vec2 vAt;
    void main() {
      vec4 c = texture2D(uMap, vAt);
      float along = (vAt.x - ${LEFT.toFixed(5)}) / ${LONG.toFixed(5)}, on = step(0.0, along) * step(${LOW.toFixed(5)}, vAt.y) * step(vAt.y, ${HIGH.toFixed(5)});
      c = mix(c, vec4(uPale, 1.0), on * step(along, uGhost));
      c = mix(c, vec4(uColour, 1.0), on * step(along, uFull));
      gl_FragColor = vec4(c.rgb, c.a * uOpacity);
      #include <colorspace_fragment>
    }`,
});

export class BossBar {
  constructor(scene) {
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, H / W), material(this.map));
    this.mesh.renderOrder = 20;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.ghost = 1; // det lyse bak som viser hva du nettopp tok
  }

  update(delta, boss, head) {
    const { mesh } = this;
    const { uOpacity, uFull, uGhost, uColour } = mesh.material.uniforms;
    uOpacity.value += ((boss ? 1 : 0) - uOpacity.value) * Math.min(1, 5 * delta);
    mesh.visible = uOpacity.value > 0.03;
    if (!mesh.visible) { this.who = null; return; }
    if (!boss) return;
    const full = Math.max(0, boss.health / (boss.whole ?? boss.kind.health));
    if (this.who !== boss.name) { this.who = boss.name; this.ghost = full; }
    this.ghost = Math.max(full, this.ghost - delta * 0.35);
    uFull.value = full;
    uGhost.value = this.ghost;
    uColour.value.set(boss.fury ? '#ff5a2a' : '#c23a2c');
    if (boss.wild) uColour.value.lerp(HOT, 0.75 * beatOf(this.time = ((this.time ?? 0) + delta) % 100)); // nesten slått, og farligst nå
    this.draw(boss.kind.title);
    const { x, y, z } = boss.root.position;
    way.set(x - head.x, 0, z - head.z);
    const gap = Math.max(0.6, way.length());
    way.divideScalar(gap);
    const top = Math.atan2(Math.max(y, 0) + (boss.kind.tall ?? 1.5) * boss.kind.size + 0.35 - head.y, gap);
    const angle = Math.min(STEEP, Math.max(0.05, top));
    const far = Math.min(FAR, Math.max(1.4, gap - 0.4 * boss.kind.size));
    const at = mesh.position;
    const goal = way.multiplyScalar(far * Math.cos(angle)).add(head);
    goal.y = head.y + far * Math.sin(angle);
    if (this.placed) at.lerp(goal, 1 - Math.exp(-9 * delta)); else at.copy(goal);
    this.placed = true;
    mesh.lookAt(head);
    mesh.scale.setScalar(0.36 * at.distanceTo(head));
  }

  draw(title) {
    if (title === this.title) return;
    this.title = title;
    const { pen } = this;
    pen.clearRect(0, 0, W, H);
    pen.font = '700 58px system-ui, sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineWidth = 10;
    pen.strokeStyle = 'rgba(0,0,0,0.75)';
    pen.strokeText(title, W / 2, 44);
    pen.fillStyle = '#f3e6c8';
    pen.fillText(title, W / 2, 44);
    pen.fillStyle = 'rgba(8,6,5,0.82)';
    pen.fillRect(14, 88, W - 28, 40);
    pen.strokeStyle = '#b98f46';
    pen.lineWidth = 4;
    pen.strokeRect(14, 88, W - 28, 40);
    this.map.needsUpdate = true;
  }

  dispose() { this.mesh.removeFromParent(); this.map.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
