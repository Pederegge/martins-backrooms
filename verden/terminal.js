// Terminalen under tribunen i arenaen, og den store skjermen over den. De viser det samme.
// Under kampen står det FINAL TEST der. Etterpå hacker Pip seg inn, og prosjektørene blir synlige, se prosjektorer.js.
// Er Pip borte, river Bo av dekselet på koblingsboksen, og du setter i tre kabler selv. Er Bo også borte, river du det av med hendene.
// Til slutt står spørsmålet romvesenene aldri fant ut av, og Pip svarer.
import * as THREE from 'three';
import * as look from './flater.js';
import { BAD, DIM, ON, blank, piece, write } from './teknikk.js';

const [W, H] = [1024, 716];
const PLACE = { x: 33, z: 18.02 };             // inntil muren under den store skjermen
const DESK = { x: 32.75, z: 19.02 };           // der Pip står
const RISES = 1.6;                             // sekunder den bruker på å komme opp av sanden
const TYPES = 4.6;                             // så lenge hacker han
const LATE = 12;                               // kommer han ikke fram, går det likevel etter så lenge
const RIPS = 1.3;                              // så lenge river Bo i dekselet
const BOX = { x: 1.02, y: 0.94, z: 0.2, w: 0.62, h: 0.62 };
const REACH = 0.17;                            // så nær en plugg må hånden være
const [NEAR, EACH] = [2.1, 0.7];               // på skjermen holder det å stå så nær, og da går det så lenge mellom hver kabel
const COLOURS = ['#ff4a35', '#ffd23a', '#38a8ff'];
const ASKS = [1.6, 3.4, 6.2];                  // når spørsmålet begynner, når svaret begynner, og når det er ferdig
const CLOSE = 9.5;                             // så nær deg stopper den store skjermen da
const [QUESTION, ANSWER] = ['WHY DOES IT COME BACK?', 'They pushed me first.'];
export const LONG = 9.6;                       // så lenge skal man få lese det
const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;

export class Terminal {
  // board er stedet den store skjermen henger, og turn veien den vender.
  constructor(game, group, board, turn) {
    Object.assign(this, { game, state: 'test', time: 0, shown: '', plugged: 0, left: 3 });
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    const screen = new THREE.MeshBasicMaterial({ map: this.map, fog: false });
    this.group = new THREE.Group();
    group.add(this.group);
    // Den store skjermen henger i to vaiere fra taket i hangaren, så den blir hengende når tribunen er borte.
    this.board = new THREE.Group();
    this.board.position.copy(board);
    this.board.rotation.y = turn;
    const [wide, high] = [7, 4.9];
    const iron = look.prop('#23292b', { light: [0.4, 0.42, 0.4], shine: 0.7 });
    this.board.add(new THREE.Mesh(new THREE.PlaneGeometry(wide, high), screen), new THREE.Mesh(look.join([
      new THREE.BoxGeometry(wide + 0.4, high + 0.4, 0.2).translate(0, 0, -0.12),
      ...[-1, 1].map((s) => new THREE.CylinderGeometry(0.03, 0.03, 30, 6).translate(s * 2.8, 17.4, -0.12)),
    ]), iron));
    // Terminalen selv.
    this.desk = new THREE.Group();
    this.desk.position.set(PLACE.x, 0, PLACE.z);
    this.desk.visible = false;
    const body = piece('kontroll', 'datamaskin', { light: [0.62, 0.62, 0.56] });
    if (body.children[0]) body.children[0].visible = false; // skiltene hører til den i lobbyen
    const small = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.434), screen);
    small.position.set(0, 0.98, 0.367);
    this.desk.add(body, small);
    this.group.add(this.board, this.desk);
    this.draw();
    game.sound.prepare?.('spak', 'metall', 'knapp', 'holo', 'ras');
  }

  noise(name, at, more) { this.game.sound.from(name, [at.x, at.y, at.z], more); }

  next(state) { Object.assign(this, { state, time: 0 }); }

  // friends er vennene som er igjen. done kalles når noen har kommet seg inn.
  open(friends, done) {
    Object.assign(this, { friends, done, pip: friends.ids.includes(2), bo: friends.ids.includes(0) });
    this.next('stiger');
    this.desk.visible = true;
    this.noise('ras', { x: PLACE.x, y: 0.5, z: PLACE.z + 0.4 }, { level: 1.2, reach: 10 });
    this.game.world.arena?.crater(PLACE.x, PLACE.z + 0.5, 1);
    if (!this.pip) this.wires();
    friends.post = (mate) => this.where(mate);
    const { game } = this;
    if (this.pip) { game.say('“None of this\nis real!”', 3.5); this.mate(2)?.cry('sjimp-rop', 1.4); } else game.say('None of this is real!\nOpen the box!', 5);
  }

  // Figuren kan være borte et øyeblikk, for den lastes inn etter at man fortsetter fra lagringen.
  mate(id) { return this.friends.left.find((m) => m.id === id); }

  // Der de står mens det skjer.
  where(mate) {
    const typing = this.state !== 'inne';
    if (mate.id === 2) return typing ? { ...DESK, close: 0.2, speed: 3.6, act: 'type', more: { at: V(PLACE.x - 0.28, 0.68, PLACE.z + 0.52), screen: V(PLACE.x, 1, PLACE.z + 0.36) } } : { x: 31.2, z: 20.6 };
    if (mate.id === 0 && !this.pip && this.cover) return { x: PLACE.x + BOX.x, z: PLACE.z + 1, close: 0.2, speed: 3.4, act: 'type', more: { at: V(PLACE.x + BOX.x, BOX.y, PLACE.z + 0.3), screen: V(PLACE.x + BOX.x, BOX.y, PLACE.z) } };
    return mate.id === 1 ? { x: 30.6, z: 20.4 } : { x: 35.4, z: 20.6 };
  }

  // Boksen med tre løse kabler, og dekselet foran.
  wires() {
    const { x, y, z, w, h } = BOX;
    const steel = look.prop('#5d6668', { light: [0.6, 0.6, 0.54], shine: 0.7 });
    const dark = look.prop('#101414', { light: [0.5, 0.5, 0.46], shine: 0.3 });
    const box = new THREE.Mesh(look.join([[-w / 2, y, 0.04, h], [w / 2, y, 0.04, h]].map(([a, b, t, l]) => new THREE.BoxGeometry(t, l, 0.24).translate(x + a, b, z)).concat([-1, 1].map((s) => new THREE.BoxGeometry(w + 0.04, 0.04, 0.24).translate(x, y + (s * h) / 2, z)))), steel);
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03).translate(x, y, z - 0.09), dark);
    this.cover = new THREE.Mesh(look.join([new THREE.BoxGeometry(w + 0.05, h + 0.05, 0.03), new THREE.BoxGeometry(0.2, 0.05, 0.06).translate(0, -0.1, 0.03)]), look.prop('#7a6a3a', { light: [0.7, 0.64, 0.5], shine: 0.7 }));
    this.cover.position.set(x, y, z + 0.14);
    this.desk.add(box, back, this.cover);
    this.plugs = COLOURS.map((colour, i) => {
      const sx = x + (i - 1) * 0.19;
      const from = V(sx, y + h / 2 - 0.02, z - 0.02);
      const loose = V(sx + 0.05 * (i - 1), y + 0.02, z + 0.1);
      const socket = V(sx, y - 0.2, z - 0.05);
      const paint = new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(0.45) });
      const cord = new THREE.Mesh(this.cord(from, loose), paint);
      const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.024, 0.09, 14), steel);
      plug.position.copy(loose);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.011, 8, 24), paint.clone());
      ring.position.copy(socket);
      this.desk.add(cord, plug, ring);
      return { from, socket, colour, cord, plug, ring, in: false };
    });
  }

  cord(a, b) { return new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, V((a.x + b.x) / 2, (a.y + b.y) / 2, Math.max(a.z, b.z) + 0.09), b), 12, 0.014, 7); }

  rip() {
    this.torn = 0.001;
    this.noise('metall', { x: PLACE.x + BOX.x, y: BOX.y, z: PLACE.z + 0.3 }, { level: 2, rate: 0.8, reach: 9 });
    this.game.say('Connect the cables!', 5);
  }

  plug(p) {
    const { game } = this;
    p.in = true;
    p.plug.position.copy(p.socket).setZ(p.socket.z + 0.04);
    p.plug.rotation.x = Math.PI / 2;
    p.cord.geometry.dispose();
    p.cord.geometry = this.cord(p.from, p.plug.position);
    for (const m of [p.cord, p.ring]) m.material.color.set(p.colour).multiplyScalar(1.5);
    const at = this.desk.localToWorld(p.socket.clone());
    game.spark?.(at, 14);
    this.noise('spak', at, { level: 1.5, rate: 1.2, reach: 6 });
    game.shudder?.(0.4, 90);
    this.plugged++;
  }

  // Dekselet og kablene. Hendene dine gjør det, og på skjermen holder det å stå der.
  tinker(delta) {
    const { game, cover } = this;
    const bo = this.mate(0);
    const { head } = game;
    const at = V(PLACE.x + BOX.x, BOX.y, PLACE.z + BOX.z);
    const near = Math.hypot(head.x - at.x, head.z - at.z) < NEAR;
    const hands = game.inVR ? Object.values(game.hands()).map((h) => h?.position).filter(Boolean) : [];
    if (cover && !this.torn) {
      const his = bo && Math.hypot(bo.x - at.x, bo.z - at.z) < 1.5;
      this.pull = his || (!game.inVR && near) ? (this.pull ?? 0) + delta : 0;
      if (this.pull > RIPS || hands.some((h) => h.distanceTo(at) < 0.42)) this.rip();
      return;
    }
    if (this.plugged === 3) { this.enter(); return; }
    this.wait = (this.wait ?? 0) - delta;
    const loose = this.plugs.filter((p) => !p.in);
    const touched = game.inVR ? loose.find((p) => { const w = this.desk.localToWorld(p.plug.position.clone()); return hands.some((h) => h.distanceTo(w) < REACH); }) : near && this.wait < 0 && loose[0];
    if (touched && this.wait < 0) { this.wait = game.inVR ? 0.25 : EACH; this.plug(touched); }
  }

  // Noen er inne.
  enter() {
    this.next('inne');
    this.noise('holo', { x: PLACE.x, y: 1, z: PLACE.z + 0.4 }, { level: 1.4, reach: 9 });
    this.done();
  }

  // En prosjektør er skutt ned.
  count(left) { this.left = left; }

  // Alt er borte, og bare spørsmålet står igjen.
  // Den store skjermen kommer kjørende mot deg i vaierne sine, så spørsmålet er lett å lese.
  ask() {
    this.next('spør');
    const { head } = this.game;
    this.start = this.board.position.clone();
    const way = V(this.start.x - head.x, 0, this.start.z - head.z);
    const far = way.length();
    this.goal = V(head.x, 4.6, head.z).addScaledVector(way.normalize(), Math.min(far, CLOSE));
    this.friends.post = (mate) => this.where(mate);
    this.noise('metall', this.start, { level: 1.6, rate: 0.6, reach: 20 });
  }

  // Må du gjøre noe her selv?
  get needs() { return !this.pip && (this.state === 'stiger' || this.state === 'hacker') ? V(PLACE.x + BOX.x, BOX.y, PLACE.z + BOX.z) : null; }

  update(delta) {
    this.time += delta;
    const { state, time, desk } = this;
    if (state === 'stiger') {
      desk.position.y = -1.6 * (1 - smooth(time, 0, RISES));
      if (time > RISES) this.next('hacker');
    }
    if (state === 'hacker') {
      if (!this.pip) this.tinker(delta);
      else {
        const there = this.mate(2)?.act?.name === 'type' || time > LATE;
        this.typed = (this.typed ?? 0) + (there ? delta : 0);
        this.tick = (this.tick ?? 0) - delta;
        if (there && this.tick < 0) { this.tick = 0.09 + 0.12 * Math.random(); this.noise('knapp', { x: PLACE.x - 0.28, y: 0.7, z: PLACE.z + 0.5 }, { level: 0.5, rate: 1.7 + 0.5 * Math.random(), reach: 4 }); }
        if (this.typed > TYPES) this.enter();
      }
    }
    if (state === 'spør') {
      this.board.position.lerpVectors(this.start, this.goal, smooth(time, 0, 2.6));
      const { x, z } = this.board.position;
      const turn = Math.atan2(this.game.head.x - x, this.game.head.z - z) - this.board.rotation.y;
      this.board.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, 2 * delta);
      if (time > ASKS[2] + 0.4) this.friends.post = null; // nå kommer de bort til deg
    }
    if (state === 'spør' && time > ASKS[1] && time < ASKS[2] && this.pip) {
      this.tick = (this.tick ?? 0) - delta;
      if (this.tick < 0) { this.tick = 0.13; this.noise('knapp', this.board.position, { level: 0.9, rate: 1.7, reach: 14 }); }
    }
    if (this.torn && this.cover) {
      const t = this.torn += delta;
      this.cover.position.set(BOX.x + 0.7 * t, Math.max(0.05, BOX.y + 1.2 * t - 4.9 * t * t), BOX.z + 0.14 + 1.4 * t);
      this.cover.rotation.set(-3 * t, 0.6 * t, 2 * t);
      if (t > 0.7) { this.noise('metall', { x: PLACE.x + 1.5, y: 0, z: PLACE.z + 1.2 }, { level: 1.2, reach: 7 }); this.cover.removeFromParent(); this.cover = null; }
    }
    this.draw();
  }

  // Det som står på skjermen nå. Den tegnes bare på nytt når noe er endret.
  draw() {
    const { pen, state, time } = this;
    const blink = Math.floor(time * 2.2) % 2;
    const share = state === 'hacker' ? (this.pip ? Math.min(1, (this.typed ?? 0) / TYPES) : this.plugged / 3) : 0;
    const asked = state === 'spør' ? Math.floor(THREE.MathUtils.clamp((time - 0.4) / (ASKS[0] - 0.4), 0, 1) * QUESTION.length) : 0;
    const answered = state === 'spør' && this.pip ? Math.floor(THREE.MathUtils.clamp((time - ASKS[1]) / (ASKS[2] - ASKS[1] - 0.6), 0, 1) * ANSWER.length) : 0;
    const now = [state, state === 'test' ? 0 : blink, Math.floor(share * 24), this.left, asked, answered].join();
    if (now === this.shown) return;
    this.shown = now;
    blank(pen, W, H);
    const mid = { align: 'center', weight: 800 };
    if (state === 'test' || state === 'stiger') {
      write(pen, 'FINAL TEST', W / 2, 250, 132, BAD, mid);
      write(pen, 'WILL IT LEAVE THEM?', W / 2, 430, 66, ON, mid);
      write(pen, 'SUBJECT: APE', W / 2, 560, 46, DIM, mid);
    } else if (state === 'hacker') {
      write(pen, this.pip ? 'ACCESS DENIED' : 'NO SIGNAL', W / 2, 210, 96, share > 0.95 ? DIM : BAD, mid);
      pen.strokeStyle = ON;
      pen.lineWidth = 6;
      pen.strokeRect(112, 330, 800, 100);
      pen.fillStyle = ON;
      pen.fillRect(126, 344, 772 * share, 72);
      write(pen, blink ? '> _' : '>', 130, 560, 64, ON, { weight: 800 });
    } else if (state === 'inne') {
      write(pen, 'PROJECTORS', W / 2, 180, 104, ON, mid);
      for (let i = 0; i < 3; i++) {
        const on = i < this.left;
        const x = W / 2 + (i - 1) * 260;
        pen.beginPath();
        pen.arc(x, 420, 84, 0, 7);
        pen.lineWidth = 12;
        pen.strokeStyle = on ? ON : BAD;
        pen.stroke();
        if (on) { pen.fillStyle = blink ? ON : DIM; pen.beginPath(); pen.arc(x, 420, 52, 0, 7); pen.fill(); }
        else { pen.beginPath(); pen.moveTo(x - 46, 374); pen.lineTo(x + 46, 466); pen.moveTo(x + 46, 374); pen.lineTo(x - 46, 466); pen.stroke(); }
      }
      write(pen, `${this.left} LEFT`, W / 2, 610, 64, DIM, mid);
    } else {
      const words = QUESTION.slice(0, asked);
      write(pen, 'THE ALIENS', W / 2, 60, 40, DIM, mid);
      write(pen, words.slice(0, 11).trimEnd(), W / 2, 150, 116, BAD, mid);
      write(pen, words.slice(11), W / 2, 280, 116, BAD, mid);
      const said = ANSWER.slice(0, answered);
      const mark = blink ? '_' : '';
      if (time > ASKS[0] && this.pip) write(pen, 'PIP', 70, 385, 54, DIM, { weight: 800 });
      if (time > ASKS[0]) write(pen, `> ${said.slice(0, 11)}${answered < 12 ? mark : ''}`, 70, 470, 98, ON, { weight: 800 });
      if (answered >= 12) write(pen, `  ${said.slice(12)}${mark}`, 70, 590, 98, ON, { weight: 800 });
    }
    this.map.needsUpdate = true;
  }

  dispose() {
    if (this.friends) this.friends.post = null;
    this.map.dispose();
    this.group.removeFromParent();
    this.group.traverse((o) => { if (o.isMesh && o.parent !== this.desk) o.geometry.dispose(); });
  }
}
