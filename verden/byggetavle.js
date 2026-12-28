// Byggetavla man holder i venstre hånd: et bilde av hver del, hva den koster, og hva man har samlet.
import * as THREE from 'three';
import { PARTS, TABS } from './byggedeler.js';

export const COLS = 5;
const [W, CELL_, TOP] = [640, 128, 74];
const under = (key) => PARTS.flatMap((p, n) => (p.tab === key ? [n] : []));
const ROWS = Math.max(...TABS.map(({ key }) => Math.ceil(under(key).length / COLS)));
const H = TOP + CELL_ * ROWS + 150;
const FONT = 'ui-rounded, system-ui, sans-serif';

// Tegningene av bambus, lian og stein. Midten er i x, y, og s er halve størrelsen.
const ICONS = [
  (pen, x, y, s) => {
    pen.lineCap = 'butt';
    for (const [dx, c] of [[-0.42, '#b9b04a'], [0.32, '#8fae45']]) {
      pen.strokeStyle = c; pen.lineWidth = s * 0.52;
      pen.beginPath(); pen.moveTo(x + dx * s, y + s); pen.lineTo(x + dx * s, y - s); pen.stroke();
      pen.strokeStyle = '#4e4a1c'; pen.lineWidth = s * 0.12;
      for (const k of [-0.4, 0.35]) { pen.beginPath(); pen.moveTo(x + dx * s - s * 0.28, y + (k + dx * 0.3) * s); pen.lineTo(x + dx * s + s * 0.28, y + (k + dx * 0.3) * s); pen.stroke(); }
    }
  },
  (pen, x, y, s) => {
    pen.lineCap = 'round'; pen.strokeStyle = '#63c04a'; pen.lineWidth = s * 0.3;
    pen.beginPath(); pen.moveTo(x - 0.3 * s, y - s); pen.bezierCurveTo(x + s, y - 0.4 * s, x - s, y + 0.3 * s, x + 0.35 * s, y + s); pen.stroke();
    pen.fillStyle = '#8be36a';
    for (const [dx, dy, a] of [[0.55, -0.45, 0.6], [-0.6, 0.25, -0.6], [0.6, 0.55, 0.3]]) { pen.beginPath(); pen.ellipse(x + dx * s, y + dy * s, s * 0.4, s * 0.2, a, 0, 7); pen.fill(); }
  },
  (pen, x, y, s) => {
    pen.fillStyle = '#a4a79f';
    pen.beginPath(); [[-0.95, 0.5], [-0.7, -0.35], [-0.1, -0.8], [0.65, -0.5], [0.98, 0.25], [0.6, 0.75], [-0.6, 0.8]].forEach(([a, b]) => pen.lineTo(x + a * s, y + b * s)); pen.fill();
    pen.fillStyle = '#d2d4cb';
    pen.beginPath(); [[-0.7, -0.35], [-0.1, -0.8], [0.65, -0.5], [0.1, -0.1]].forEach(([a, b]) => pen.lineTo(x + a * s, y + b * s)); pen.fill();
  },
];
export const icon = (pen, i, x, y, s) => ICONS[i](pen, x, y, s);

export class Board {
  // kinds er formene til hver del, som { base }.
  constructor(renderer, kinds) {
    // Små bilder av hver del, tegnet én gang.
    const shots = [];
    const target = new THREE.WebGLRenderTarget(112, 112);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
    const lit = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexShader: 'attribute vec3 tint; varying vec3 vN, vT; void main() { vN = normal; vT = tint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 vN, vT; void main() { float l = 0.42 + 0.58 * max(dot(normalize(vN), normalize(vec3(0.5, 0.8, 0.6))), 0.0); vec3 c = vT * l * 0.62; gl_FragColor = vec4(pow(c / (1.0 + 0.35 * c), vec3(0.6)), 1.0); }',
    });
    const [before, xr, clear, alpha] = [renderer.getRenderTarget(), renderer.xr.enabled, renderer.getClearColor(new THREE.Color()), renderer.getClearAlpha()];
    renderer.xr.enabled = false;
    renderer.setClearColor(0, 0);
    const pixels = new Uint8Array(112 * 112 * 4);
    for (const { kind } of PARTS) {
      const mesh = new THREE.Mesh(kinds[kind].base, lit);
      scene.add(mesh);
      mesh.geometry.computeBoundingBox();
      const { min, max } = mesh.geometry.boundingBox;
      const mid = min.clone().add(max).multiplyScalar(0.5);
      const size = max.distanceTo(min);
      camera.position.copy(mid).add(new THREE.Vector3(0.55, 0.5, 0.85).normalize().multiplyScalar(size * 1.75));
      camera.lookAt(mid);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, 112, 112, pixels);
      const c = Object.assign(document.createElement('canvas'), { width: 112, height: 112 });
      const data = new ImageData(112, 112);
      for (let y = 0; y < 112; y++) data.data.set(pixels.subarray((111 - y) * 448, (112 - y) * 448), y * 448);
      c.getContext('2d').putImageData(data, 0, 0);
      shots.push(c);
      scene.remove(mesh);
    }
    renderer.setRenderTarget(before);
    renderer.xr.enabled = xr;
    renderer.setClearColor(clear, alpha);
    target.dispose();
    lit.dispose();
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.pen = canvas.getContext('2d');
    this.shots = shots;
    [this.w, this.h] = [0.36, (0.36 * H) / W];
    const wood = new THREE.MeshBasicMaterial({ color: '#3a2a1a' });
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(this.w, this.h, 0.014), [wood, wood, wood, wood, new THREE.MeshBasicMaterial({ map: this.map }), wood]);
    this.mesh.visible = false;
  }

  // has(n) sier om du eier delen, open(n) om den er låst opp, og stock er bambus, lianer og stein. Er stock null, koster ingenting noe.
  draw(chosen, open, stock, has = () => true) {
    const { map, pen, shots } = this;
    const enough = (n) => !stock || PARTS[n].cost.every((c, i) => c <= stock[i]);
    pen.fillStyle = '#5b4028';
    pen.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) { pen.fillStyle = `rgba(${i % 2 ? '0,0,0' : '255,230,190'},.05)`; pen.fillRect(0, (i * 53) % H, W, 2 + (i % 5)); }
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    // Fanene øverst, de som har noe i seg.
    const { tab } = PARTS[chosen];
    this.shown = under(tab).filter(has);
    this.tabs = TABS.filter(({ key }) => under(key).some(has));
    this.tabs.forEach(({ key, name }, i) => {
      const wide = W / this.tabs.length;
      pen.fillStyle = key === tab ? '#ffcf4a' : 'rgba(0,0,0,.32)';
      pen.beginPath();
      pen.roundRect(i * wide + 6, 8, wide - 12, TOP - 14, 16);
      pen.fill();
      pen.fillStyle = key === tab ? '#3a2412' : '#ffeec4';
      pen.font = `800 36px ${FONT}`;
      pen.fillText(name, (i + 0.5) * wide, TOP / 2 + 2);
    });
    this.shown.forEach((n, at) => {
      const p = PARTS[n];
      const [x, y] = [(at % COLS) * CELL_, TOP + Math.floor(at / COLS) * CELL_];
      pen.fillStyle = n === chosen ? '#ffcf4a' : 'rgba(0,0,0,.28)';
      pen.beginPath();
      pen.roundRect(x + 5, y + 5, 118, 118, 16);
      pen.fill();
      pen.globalAlpha = !open(n) ? 0.2 : enough(n) ? 1 : 0.42;
      pen.drawImage(shots[n], x + 8, y + 8);
      pen.globalAlpha = 1;
      if (open(n)) return;
      // Låst: så mange gullkokosnøtter må du finne.
      pen.fillStyle = '#ffd84a';
      pen.font = `900 52px ${FONT}`;
      pen.fillText(String(p.need), x + 50, y + 66);
      pen.beginPath();
      pen.arc(x + 88, y + 70, 17, 0, 7);
      pen.fill();
      pen.beginPath();
      for (const [a, b] of [[-15, -13], [-19, -34], [-8, -25], [0, -37], [8, -25], [19, -34], [15, -13]]) pen.lineTo(x + 88 + a, y + 70 + b);
      pen.fill();
    });
    const p = PARTS[chosen];
    const top = TOP + CELL_ * ROWS;
    pen.fillStyle = '#ffeec4';
    pen.textAlign = 'left';
    pen.font = `800 44px ${FONT}`;
    pen.fillText(open(chosen) ? p.name : `Find ${p.need} coconuts`, 22, top + 40, stock && open(chosen) ? 300 : W - 40);
    if (stock) {
      // Det den koster, til høyre for navnet. Det du mangler, er rødt.
      let x = W - 24;
      pen.textAlign = 'right';
      if (open(chosen)) for (let i = 2; i >= 0; i--) if (p.cost[i]) {
        pen.fillStyle = p.cost[i] <= stock[i] ? '#ffffff' : '#ff6a4a';
        pen.font = `900 46px ${FONT}`;
        pen.fillText(String(p.cost[i]), x, top + 41);
        icon(pen, i, x - 52, top + 39, 19);
        x -= 102;
      }
      // Det du har samlet.
      pen.fillStyle = 'rgba(0,0,0,.38)';
      pen.beginPath();
      pen.roundRect(10, top + 76, W - 20, 64, 16);
      pen.fill();
      pen.textAlign = 'left';
      pen.font = `800 40px ${FONT}`;
      stock.forEach((v, i) => { icon(pen, i, 52 + i * 205, top + 108, 20); pen.fillStyle = '#ffeec4'; pen.fillText(String(v), 86 + i * 205, top + 110); });
    }
    map.needsUpdate = true;
  }

  // Den ligger i venstre hånd og vender mot øynene. På skjerm ligger den nede til venstre.
  hold(game, camera, left) {
    const { mesh } = this;
    if (!game.inVR) {
      mesh.position.set(-0.36, 0.0, -0.62).applyMatrix4(camera.matrixWorld);
      mesh.quaternion.setFromRotationMatrix(camera.matrixWorld).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.35, 0)));
      mesh.scale.setScalar(0.76);
      return;
    }
    mesh.visible = Boolean(left);
    if (!left) return;
    mesh.position.copy(left.position).addScaledVector(left.direction, 0.1);
    mesh.position.y += 0.15;
    mesh.lookAt(game.head);
    mesh.scale.setScalar(0.75);
    mesh.updateMatrixWorld(true);
  }

  // Delen høyre hånd tar på, navnet på fanen, -1 hvis den er på tavla uten å ta på noe, og null ellers.
  touched(hand) {
    const tip = this.mesh.worldToLocal(hand.position.clone().addScaledVector(hand.direction, 0.07));
    if (Math.abs(tip.z) > 0.06 || Math.abs(tip.x) > this.w / 2 || Math.abs(tip.y) > this.h / 2) return null;
    const [x, y] = [(tip.x / this.w + 0.5) * W, (0.5 - tip.y / this.h) * H - TOP];
    if (y < 0) return this.tabs[Math.min(this.tabs.length - 1, Math.floor((x / W) * this.tabs.length))].key;
    return this.shown[Math.floor(y / CELL_) * COLS + Math.floor(x / CELL_)] ?? -1;
  }

  dispose() { this.map.dispose(); this.mesh.removeFromParent(); }
}
