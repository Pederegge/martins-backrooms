// Stillingen mens man spiller: en smal tavle øverst med alle, hva de har, og hvem som leder. Lik i alle modusene som teller noe.
// På skjerm er den festet øverst i bildet. I brillene henger den litt over blikket og følger rolig etter når du snur deg, så den ikke sitter fast i ansiktet.
import * as THREE from 'three';
import { write } from './teknikk.js';

const [WIDE, HIGH] = [1024, 108]; // punkter
const MOST = 5;                   // så mange får plass
const [GOLD, YOU, PLAIN] = ['#ffc94d', '#7dffb8', '#f1ead9'];
const [FAR, UP, BIG] = [1.5, 0.26, 1.2]; // i brillene: meter foran deg, radianer over blikket og bredden i meter
const [LEVEL, DOWN] = [0.12, 0.75];      // ser du mer ned enn dette, kommer den etter ned, men aldri lenger enn hit
const LOOSE = 0.22;               // så mye kan du snu deg før den kommer etter, i radianer
const V = (...a) => new THREE.Vector3(...a);

const clock = (time) => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`;

// En liten krone til den som leder.
function crown(pen, x, y, r, colour) {
  pen.fillStyle = colour;
  pen.beginPath();
  for (const [i, [a, b]] of [[-1, 0.7], [-1, -0.5], [-0.45, 0.1], [0, -0.8], [0.45, 0.1], [1, -0.5], [1, 0.7]].entries()) pen[i ? 'lineTo' : 'moveTo'](x + a * r, y + b * r);
  pen.fill();
}

export class Standing {
  constructor(game, group) {
    this.game = game;
    const canvas = Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, HIGH / WIDE), new THREE.MeshBasicMaterial({ map: this.map, transparent: true, depthTest: false, depthWrite: false, fog: false }));
    Object.assign(this.mesh, { renderOrder: 898, frustumCulled: false, visible: false });
    Object.assign(this, { turn: null, had: new Map(), lit: new Map() });
    group.add(this.mesh);
  }

  // rows er alle, med den beste først: { id, name, score, you, colour, lives }. Med liv er lives hvor mange den har igjen, og most hvor mange alle begynte med. time er sekunder igjen, og goal hvor mange poeng som skal til. Begge kan være tomme.
  // Med lag er hver rad et lag (team), og rule er det som står under klokka i stedet for målet.
  update(delta, on, { rows = [], time = null, goal = null, most = 0, rule = null } = {}) {
    const { mesh } = this;
    mesh.visible = on && rows.length > 0 && !this.game.trip;
    if (!mesh.visible) { this.turn = null; if (!on) { this.had.clear(); this.lit.clear(); } return; }
    this.place(delta);
    // Den som nettopp fikk noe, lyser et øyeblikk.
    for (const { id, score } of rows) {
      const left = (this.lit.get(id) ?? 0) - delta;
      this.lit.set(id, score > (this.had.get(id) ?? score) ? 1.2 : left);
      this.had.set(id, score);
    }
    const list = rows.slice(0, this.game.inVR ? MOST : MOST + 1);
    const you = rows.find((r) => r.you);
    if (you && !list.includes(you)) list[MOST - 1] = you; // du er alltid med
    const seen = [time === null ? '' : Math.floor(time), goal, rule, ...list.map((r) => [r.id, r.name, r.score, r.lives, this.lit.get(r.id) > 0])].join();
    if (seen !== this.seen) { this.seen = seen; this.draw(list, rows, time, goal, most, rule); }
  }

  place(delta) {
    const { mesh, game: { head, forward, camera, inVR } } = this;
    if (!inVR) {
      const high = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.5;
      const wide = Math.min(0.5, 2 * high * camera.aspect * 0.8);
      mesh.scale.setScalar(wide);
      mesh.position.set(0, high * 0.96 - (wide * HIGH) / WIDE / 2, -0.5).applyMatrix4(camera.matrixWorld);
      camera.getWorldQuaternion(mesh.quaternion);
      return;
    }
    const now = Math.atan2(forward.x, forward.z);
    const first = this.turn === null;
    this.turn ??= now;
    const off = Math.atan2(Math.sin(now - this.turn), Math.cos(now - this.turn));
    const over = Math.abs(off) - LOOSE;
    if (over > 0) this.turn += Math.sign(off) * over * (1 - Math.exp(-delta * 7));
    mesh.scale.setScalar(BIG);
    // Ser du ned på hendene, ville den ellers vært over kanten av bildet.
    const down = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(forward.y / forward.length(), -1, 1)) + LEVEL, -DOWN, 0);
    this.tip = first ? down : THREE.MathUtils.damp(this.tip, down, 4, delta);
    const lift = UP + this.tip;
    mesh.position.copy(head).add(V(Math.sin(this.turn) * Math.cos(lift), Math.sin(lift), Math.cos(this.turn) * Math.cos(lift)).multiplyScalar(FAR));
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(head, mesh.position, V(0, 1, 0)));
  }

  draw(list, rows, time, goal, most, rule) {
    const { pen } = this;
    pen.clearRect(0, 0, WIDE, HIGH);
    const box = (x, wide, fill, edge) => { pen.fillStyle = fill; pen.beginPath(); pen.roundRect(x + 2, 3, wide - 4, HIGH - 6, 18); pen.fill(); if (edge) { pen.strokeStyle = edge; pen.lineWidth = 5; pen.stroke(); } };
    const first = time === null ? 0 : 150;
    const each = Math.min(290, (WIDE - first) / list.length);
    let x = (WIDE - first - each * list.length) / 2;
    if (first) {
      box(x, first - 4, 'rgba(6, 10, 10, .78)');
      write(pen, clock(time), x + first / 2 - 2, goal || most || rule ? 40 : 54, 50, time <= 30 ? '#ff7a5a' : PLAIN, { align: 'center', weight: 800 });
      if (rule) write(pen, rule, x + first / 2 - 2, 83, 19, '#b9b09a', { align: 'center', weight: 700, room: first - 16 });
      else if (goal) write(pen, `FIRST TO ${goal}`, x + first / 2 - 2, 83, 21, '#b9b09a', { align: 'center', weight: 700 });
      if (most) write(pen, 'LAST APE WINS', x + first / 2 - 2, 83, 19, '#b9b09a', { align: 'center', weight: 700, room: first - 16 });
      x += first;
    }
    const top = rows[0].score;
    const alone = top > 0 && rows.filter((r) => r.score === top).length === 1;
    const tight = each < 200 ? list.some((r) => r.score > 9) : each < 260 && list.some((r) => r.score > 99); // så mange siffer ved siden av navnet får ikke plass
    for (const r of list) {
      const leads = most ? rows[1] && r === rows[0] && r.lives > rows[1].lives : alone && r.score === top;
      pen.globalAlpha = r.lives === 0 ? 0.45 : 1; // ute
      const lit = this.lit.get(r.id) > 0;
      box(x, each - 4, lit ? 'rgba(122, 84, 10, .92)' : r.you ? 'rgba(12, 62, 40, .86)' : 'rgba(6, 10, 10, .78)', leads ? GOLD : null);
      pen.fillStyle = r.you ? YOU : r.colour ?? PLAIN;
      pen.beginPath();
      pen.roundRect(x + 12, 20, 7, HIGH - 40, 3);
      pen.fill();
      if (leads) crown(pen, tight ? x + 44 : x + 42, tight ? 74 : 28, 13, GOLD);
      write(pen, r.you ? 'YOU' : r.name.toUpperCase(), x + 30, tight ? 31 : leads ? 70 : 55, 30, r.you ? YOU : PLAIN, { weight: 800, room: tight ? each - 46 : each - 100 });
      write(pen, String(r.score), x + each - 18, tight ? 74 : 56, tight ? 48 : 60, leads ? GOLD : PLAIN, { align: 'right', weight: 900 });
      if (most) this.lifeline(x + 30, most, r.lives, each - 100);
      x += each;
    }
    pen.globalAlpha = 1;
    this.map.needsUpdate = true;
  }

  // Livene under navnet, som små streker.
  lifeline(x, most, left, wide) {
    const { pen } = this;
    const step = Math.min(20, wide / most);
    for (let i = 0; i < most; i++) {
      pen.fillStyle = i < left ? '#ff5a4a' : 'rgba(255, 255, 255, .22)';
      pen.beginPath();
      pen.roundRect(x + i * step, HIGH - 22, step - 4, 9, 4);
      pen.fill();
    }
  }

  dispose() { this.map.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
