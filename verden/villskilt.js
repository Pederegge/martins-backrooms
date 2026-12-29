// Et lite treskilt som kommer fram foran deg når noe er nytt, og går bort igjen. I jungelen har du ingen armbånd, så dette er det eneste som teller for deg der.
import * as THREE from 'three';

const [WIDE, HIGH] = [512, 224];
const STAY = 3.6;      // sekunder det er framme
const INK = '#fff1cf';

export class Plank {
  constructor(game, group) {
    this.game = game;
    const canvas = Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34 * HIGH / WIDE), new THREE.MeshBasicMaterial({ map: this.map, transparent: true, depthTest: false, depthWrite: false, fog: false }));
    this.mesh.renderOrder = 900;
    this.mesh.visible = false;
    this.left = 0;
    this.out = 0;
    group.add(this.mesh);
  }

  draw([small, big], hearts, most) {
    const { pen } = this;
    pen.clearRect(0, 0, WIDE, HIGH);
    pen.beginPath();
    pen.roundRect(8, 8, WIDE - 16, HIGH - 16, 40);
    pen.fillStyle = '#6b3f1f';
    pen.fill();
    pen.save();
    pen.clip();
    // Årene i treet.
    pen.lineWidth = 5;
    for (let i = 0; i < 9; i++) { pen.strokeStyle = i % 2 ? 'rgba(40, 20, 8, .28)' : 'rgba(190, 125, 65, .22)'; pen.beginPath(); for (let x = 0; x <= WIDE; x += 32) pen.lineTo(x, 18 + i * 25 + 6 * Math.sin(x * 0.012 + i * 1.7)); pen.stroke(); }
    pen.restore();
    pen.lineWidth = 9;
    pen.strokeStyle = '#c98f4b';
    pen.stroke();
    pen.beginPath();
    pen.roundRect(8, 8, WIDE - 16, HIGH - 16, 40);
    pen.stroke();
    const write = (words, y, size, colour) => {
      pen.font = `900 ${size}px ui-rounded, system-ui, sans-serif`;
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.lineJoin = 'round';
      pen.lineWidth = 10;
      pen.strokeStyle = 'rgba(35, 16, 5, .9)';
      pen.strokeText(words, WIDE / 2, y, WIDE - 60);
      pen.fillStyle = colour;
      pen.fillText(words, WIDE / 2, y, WIDE - 60);
    };
    const room = hearts === null ? 0 : 26;
    write(small, 58 - room * 0.45, 40, '#ffd27a');
    write(big, 134 - room * 1.35, 66, INK);
    if (hearts !== null) for (let i = 0; i < most; i++) {
      const [x, y, r] = [WIDE / 2 + (i - (most - 1) / 2) * 62, 172, 19];
      pen.beginPath();
      pen.moveTo(x, y + r);
      pen.bezierCurveTo(x - r * 2, y - r * 0.3, x - r, y - r * 1.5, x, y - r * 0.5);
      pen.bezierCurveTo(x + r, y - r * 1.5, x + r * 2, y - r * 0.3, x, y + r);
      pen.fillStyle = i < hearts ? '#ff5b52' : 'rgba(30, 12, 5, .6)';
      pen.fill();
    }
    this.map.needsUpdate = true;
  }

  // news er det som skal til for at skiltet kommer fram. keep holder det framme.
  update(delta, { lines, news, hearts = null, most = 5, keep = false }) {
    const { game, mesh } = this;
    if (this.news === undefined) this.news = news;
    if (news !== this.news) { this.news = news; this.left = STAY; }
    if (keep) this.left = Math.max(this.left, 0.3);
    this.left = Math.max(0, this.left - delta);
    const show = this.left > 0 && !game.trip && !game.scare && !(game.noteLeft > 0) && !game.quest?.chapter?.building && !game.quest?.chapter?.box; // kartet i borgen har alt på seg
    this.out += ((show ? 1 : 0) - this.out) * Math.min(1, delta * 10);
    mesh.visible = this.out > 0.03;
    if (!mesh.visible) { this.placed = false; return; }
    const text = `${lines}|${hearts}`;
    if (text !== this.text) { this.text = text; this.draw(lines, hearts, most); }
    const { camera } = game;
    if (game.inVR) {
      // Følger etter deg i ro, litt under blikket.
      const at = new THREE.Vector3(0, -0.3, -0.95).applyMatrix4(camera.matrixWorld);
      if (this.placed) mesh.position.lerp(at, Math.min(1, delta * 4)); else mesh.position.copy(at);
      this.placed = true;
      mesh.lookAt(game.head);
    } else {
      mesh.position.set(0, -0.36, -0.95).applyMatrix4(camera.matrixWorld);
      mesh.quaternion.setFromRotationMatrix(camera.matrixWorld);
    }
    mesh.scale.setScalar(this.out);
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.map.dispose(); }
}
