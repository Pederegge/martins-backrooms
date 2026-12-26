// Navnet og livet til bossen, over hodet på den. Er den høy eller nær, senkes det så du ser det uten å legge hodet bakover.
import * as THREE from 'three';

const FAR = 3.2;       // så langt unna henger det, i meter, eller nærmere når bossen er det
const STEEP = 0.36;    // høyeste vinkel over øynene dine, i radianer
const STEPS = 60;
const [W, H] = [768, 144];

const way = new THREE.Vector3();

export class BossBar {
  constructor(scene) {
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, H / W), new THREE.MeshBasicMaterial({ map: this.map, transparent: true, depthTest: false, depthWrite: false, fog: false, opacity: 0 }));
    this.mesh.renderOrder = 20;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.ghost = 1; // det lyse bak som viser hva du nettopp tok
  }

  update(delta, boss, head) {
    const { mesh } = this;
    const { material } = mesh;
    material.opacity += ((boss ? 1 : 0) - material.opacity) * Math.min(1, 5 * delta);
    mesh.visible = material.opacity > 0.03;
    if (!mesh.visible) { this.who = null; return; }
    if (!boss) return;
    const full = Math.max(0, boss.health / (boss.whole ?? boss.kind.health));
    if (this.who !== boss.name) { this.who = boss.name; this.ghost = full; this.seen = ''; }
    this.ghost = Math.max(full, this.ghost - delta * 0.35);
    this.draw(boss.kind.title, full, this.ghost, boss.fury);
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

  draw(title, full, ghost, angry) {
    const seen = [title, Math.round(full * STEPS), Math.round(ghost * STEPS), angry].join();
    if (seen === this.seen) return;
    this.seen = seen;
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
    pen.fillStyle = '#e8c27a';
    pen.fillRect(22, 96, (W - 44) * ghost, 24);
    pen.fillStyle = angry ? '#ff5a2a' : '#c23a2c';
    pen.fillRect(22, 96, (W - 44) * full, 24);
    pen.strokeStyle = '#b98f46';
    pen.lineWidth = 4;
    pen.strokeRect(14, 88, W - 28, 40);
    this.map.needsUpdate = true;
  }

  dispose() { this.mesh.removeFromParent(); this.map.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
