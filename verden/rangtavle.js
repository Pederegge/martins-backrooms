// Topplista for alle spillene samlet, på langveggen mellom butikken og sofaen: denne uka, dagens utfordring og alle tider.
// Uka begynner på nytt hver mandag, så alle har en sjanse. Under står hvem som ligger rett foran deg, og hvor mye du mangler.
// Er lista for hele verden på, se nett.js, vises den, og da finnes også vennegrupper. Ellers er det de som deler brillene.
import * as THREE from 'three';
import { APES } from '../monstre/valgt.js';
import { Buttons } from './knapper.js';
import { isOpen } from './laaser.js';
import { ask, playing, signing } from './navn.js';
import * as nett from './nett.js';
import { newName, profile, ranking, rival, score, stamp } from './samlet.js';
import { EXTRAS, dailyOf, spell, weekLeft } from './satser.js';
import { DIM, ON, blank, write } from './teknikk.js';

const [WIDE, HIGH, LOW] = [1.9, 1.5, 0.42]; // meter
const DOTS = 620;             // punkter per meter
const [W, H] = [Math.round(WIDE * DOTS), Math.round(HIGH * DOTS)];
const OUT = 0.17;             // så langt ut fra veggen den henger
const [NEAR, SEEN] = [1.9, 13];
const GOLD = '#ffc94d';
const MEDALS = [GOLD, '#d5dde0', '#d58b52'];
const SHOWS = 7;              // rader
const TURN = 10;              // sekunder på hver liste når ingen står der
const TABS = [['week', 'THIS WEEK'], ['day', 'TODAY'], ['all', 'ALL TIME'], ['group', 'FRIENDS']];

const x = (v) => (v + WIDE / 2) * DOTS;
const y = (v) => (LOW + HIGH - v) * DOTS;
const many = (n, word) => `${n} ${word}${n === 1 ? '' : 'S'}`;

export class RankBoard {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet.
  constructor(game, parent) {
    Object.assign(this, { game, root: parent, tab: 'week', page: 'list', wait: TURN, clock: 0, code: [0, 0, 0, 0, 0, 0], drawn: '' });
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    this.mesh = new THREE.Group();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.MeshBasicMaterial({ map: this.map }));
    face.position.set(0, LOW + HIGH / 2, OUT);
    const back = new THREE.Mesh(new THREE.BoxGeometry(WIDE + 0.09, HIGH + 0.09, 0.06), new THREE.MeshBasicMaterial({ color: 0x6b5220 }));
    back.position.set(0, LOW + HIGH / 2, OUT - 0.035);
    this.mesh.add(back, face);
    parent.add(this.mesh);
    this.shape = new THREE.CylinderGeometry(0.036, 0.042, 0.026, 28).rotateX(Math.PI / 2);
    this.lay();
    const faces = new Image();
    faces.onload = () => { if (!this.gone) { this.faces = faces; this.drawn = ''; } };
    faces.src = new URL('../monstre/figurer/aper.webp', import.meta.url).href;
  }

  // Knappene på siden som er framme: teksten, hvor den står, og hva den gjør.
  keys() {
    const go = (page) => () => { this.page = page; };
    const top = LOW + HIGH;
    if (this.page === 'grown') {
      // En voksen må si ja før noe sendes ut av brillene. Regnestykket er der for at det skal være en voksen.
      return [...this.sum.answers.map((n, i) => ({ label: String(n), at: [-0.5 + i * 0.5, top - 0.98], does: () => { if (n === this.sum.right) nett.enlist(); this.page = 'list'; } })), { label: 'NO', at: [-0.85, LOW + 0.1], does: go('list') }];
    }
    if (this.page === 'code') {
      return [
        ...this.code.flatMap((_, i) => [[1, 0.5], [-1, 0.95]].map(([step, down]) => ({ label: '', at: [-0.65 + i * 0.26, top - down], does: () => { this.code[i] = (this.code[i] + step + 10) % 10; } }))),
        { label: 'JOIN', at: [-0.2, LOW + 0.12], does: async () => { const ok = await nett.group(this.code.join('')); this.told = ok ? '' : 'NO GROUP HAS THAT CODE'; if (ok) this.page = 'list'; } },
        { label: 'BACK', at: [-0.85, LOW + 0.12], does: go('list') },
      ];
    }
    const tabs = TABS.filter(([k]) => k !== 'group' || nett.joined());
    const list = tabs.map(([k, label], i) => ({ label, tab: k, at: [-0.85 + i * (tabs.length > 3 ? 0.46 : 0.6), LOW + 0.24], does: () => { this.tab = k; this.wait = 25; } }));
    const low = LOW + 0.09;
    if (this.tab === 'group' && nett.joined()) {
      if (profile()?.world.group) list.push({ label: 'LEAVE GROUP', at: [-0.85, low], does: () => nett.group('ut') });
      else list.push({ label: 'MAKE A GROUP', at: [-0.85, low], does: () => nett.group('ny') }, { label: 'JOIN A GROUP', at: [-0.1, low], does: go('code') });
      return list;
    }
    list.push({ label: playing() ? 'NEW PLAYER?' : 'WHO ARE YOU?', at: [-0.85, low], does: () => ask(0) });
    if (playing()) list.push({ label: 'NEW NAME', at: [-0.25, low], does: newName });
    if (nett.online() && playing()) {
      if (!nett.joined()) list.push({ label: 'PLAY THE WORLD', at: [0.25, low], does: () => { this.test(); this.page = 'grown'; } });
      else list.push({ label: 'LEAVE THE WORLD', at: [0.25, low], does: () => { if (this.sure) nett.leave(); this.sure = !this.sure; } });
    }
    return list;
  }

  test() {
    const [a, b] = [6 + Math.floor(Math.random() * 4), 6 + Math.floor(Math.random() * 4)];
    const wrong = [a * b - a, a * b + b + 1];
    const answers = [a * b, ...wrong].map((n) => [Math.random(), n]).sort((p, q) => p[0] - q[0]).map(([, n]) => n);
    this.sum = { a, b, right: a * b, answers };
  }

  lay() {
    this.buttons?.dispose();
    for (const b of this.buttons?.list ?? []) { b.mesh.removeFromParent(); b.material.dispose(); }
    this.list = this.keys();
    this.laid = this.list.map((k) => k.label + k.at).join();
    this.buttons = new Buttons(this.game, this.list.map(({ at, tab }) => {
      const mesh = new THREE.Mesh(this.shape, new THREE.MeshBasicMaterial({ color: tab ? ON : GOLD }));
      const place = new THREE.Vector3(at[0], at[1], OUT + 0.012);
      mesh.position.copy(place);
      this.mesh.add(mesh);
      return { mesh, material: mesh.material, place, down: 0, wall: true };
    }), 0.085, false);
  }

  update(delta) {
    const { game } = this;
    nett.tick(delta);
    const eye = this.root.worldToLocal(game.head.clone());
    const far = Math.hypot(Math.max(0, Math.abs(eye.x) - WIDE / 2), eye.z);
    this.mesh.visible = far < SEEN;
    if (!this.mesh.visible) return;
    for (const b of this.buttons.list) b.mesh.visible = far < 5; // på avstand er de bare prikker
    this.clock += delta;
    this.wait -= delta;
    const near = eye.z > 0 && far < NEAR && !signing();
    if (!near && this.page !== 'list' && far > NEAR + 1) this.page = 'list';
    if (this.wait <= 0 && this.page === 'list') {
      if (!near) { const shown = TABS.slice(0, 3).map(([k]) => k); this.tab = shown[(shown.indexOf(this.tab) + 1) % 3]; }
      this.wait = TURN;
    }
    if (!near) this.buttons.clicked = false;
    const i = near ? this.buttons.read() : -1;
    if (i >= 0) {
      this.buttons.list[i].down = 1;
      game.sound.once('knapp');
      this.told = '';
      const was = this.sure;
      this.list[i].does();
      if (was) this.sure = false;
    }
    this.buttons.spring(delta);
    const now = [stamp(), nett.worldStamp(), this.tab, this.page, playing(), this.sure, this.told, this.code.join(''), Math.floor(this.clock / 60)].join();
    if (now === this.drawn) return;
    this.drawn = now;
    const keys = this.keys();
    if (keys.map((k) => k.label + k.at).join() !== this.laid) this.lay(); else this.list = keys;
    this.buttons.list.forEach((b, n) => b.material.color.set(this.list[n].tab ? ON : GOLD).multiplyScalar(this.list[n].tab && this.list[n].tab !== this.tab ? 0.35 : 1));
    this.draw();
  }

  face(row, at, mid, wide) {
    const n = APES.indexOf(row.ape);
    if (this.faces && n >= 0) this.pen.drawImage(this.faces, (n % 4) * 256, Math.floor(n / 4) * 256, 256, 256, at, mid - wide / 2, wide, wide);
  }

  draw() {
    const { pen } = this;
    blank(pen, W, H, '255, 201, 77');
    if (this.page === 'grown') this.grown(); else if (this.page === 'code') this.digits(); else this.rows();
    for (const { label, at, tab } of this.list) if (label) write(pen, label, x(at[0] + 0.065), y(at[1]), tab ? 38 : 34, tab ? (tab === this.tab ? ON : DIM) : GOLD, { weight: 800 });
    this.map.needsUpdate = true;
  }

  rows() {
    const { pen, tab } = this;
    const board = nett.board(tab);
    const day = dailyOf();
    const title = { week: 'THIS WEEK', day: "TODAY'S CHALLENGE", all: 'ALL TIME', group: 'FRIENDS' }[tab];
    write(pen, title, 40, 62, 76, GOLD, { weight: 800 });
    const [hours, code] = [Math.max(1, Math.ceil(weekLeft() / 36e5)), profile()?.world?.group];
    const side = { week: hours > 47 ? `${many(Math.floor(hours / 24), 'DAY')} LEFT` : `${many(hours, 'HOUR')} LEFT`, day: `+${EXTRAS.dagens} POINTS`, all: board ? 'THE WORLD' : '', group: code ? `CODE ${code}` : '' }[tab];
    write(pen, side, W - 40, 62, tab === 'group' ? 62 : 44, ON, { align: 'right', weight: 700 });
    if (tab === 'day') write(pen, day.name.toUpperCase(), 40, 128, 54, ON, { weight: 800 });
    const top = tab === 'day' ? 168 : 116;
    let rows = board?.rows ?? (tab === 'group' ? [] : ranking(tab).map((r, i) => ({ ...r, rank: i + 1 })));
    // De øverste, og så deg og dem rundt deg når du er lenger nede.
    const mine = rows.findIndex((r) => r.you);
    if (rows.length > SHOWS && mine >= SHOWS) { const from = Math.min(rows.length - 4, mine - 2); rows = [...rows.slice(0, 3), ...rows.slice(from, from + 4)]; } else rows = rows.slice(0, SHOWS);
    const tall = (H - 236 - top) / SHOWS;
    if (!rows.length) write(pen, tab === 'group' ? (code ? 'NO POINTS YET THIS WEEK' : 'PLAY AGAINST YOUR FRIENDS') : 'BE THE FIRST!', W / 2, top + tall * 3, 60, DIM, { align: 'center', weight: 800 });
    rows.forEach((r, i) => {
      const mid = top + (i + 0.5) * tall;
      pen.fillStyle = r.you ? '#17452f' : i % 2 ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.05)';
      pen.fillRect(24, mid - tall / 2 + 2, W - 48, tall - 4);
      write(pen, r.rank > 999 ? '999+' : String(r.rank), 84, mid + 2, r.rank > 99 ? 38 : 50, MEDALS[r.rank - 1] ?? '#58b486', { align: 'center', weight: 800 });
      this.face(r, 134, mid, tall * 0.92);
      const name = `${r.name.toUpperCase()}${r.who ? ` · ${r.who}` : ''}`;
      write(pen, name, 220, mid + 2, name.length > 24 ? 36 : 44, r.you ? ON : r.ghost ? '#9ab8a8' : '#e8e2cf', { weight: 700 });
      write(pen, r.points.toLocaleString('en'), W - 44, mid + 2, 50, r.rank === 1 ? GOLD : ON, { align: 'right', weight: 800 });
    });
    this.next(H - 208);
  }

  // Hva du skal gjøre for å komme opp.
  next(mid) {
    const { pen, tab } = this;
    let line = '';
    const ahead = rival();
    if (nett.problem && nett.joined()) line = 'NO CONNECTION. YOUR POINTS ARE SAFE';
    else if (this.sure) line = 'PRESS AGAIN TO DELETE YOU FROM THE WORLD';
    else if (tab === 'week' && score()) line = ahead ? `${many(ahead.points - score() + 1, 'POINT')} TO PASS ${ahead.name.toUpperCase()}` : 'YOU ARE IN THE LEAD!';
    else if (tab === 'week') line = 'PLAY ANYTHING TO GET ON THE LIST';
    else if (tab === 'day') line = isOpen(dailyOf().key) ? 'EVERYONE PLAYS THE SAME ONE TODAY' : 'LOCKED. LOOK AT THE GAME MODES';
    else if (tab === 'all' && profile()) line = `YOU ARE ${spell(profile().name).toUpperCase()}`;
    if (line) write(pen, line, 40, mid, line.length > 40 ? 32 : 40, '#e8e2cf', { weight: 700 });
  }

  grown() {
    const { pen, sum } = this;
    write(pen, 'ASK A GROWN-UP', W / 2, 80, 84, GOLD, { align: 'center', weight: 800 });
    ['Your points go on a list for the whole world.', 'Others see your ape, your points and the name', `${spell(profile(true).name)}. Never your real name.`, 'You can leave any time.'].forEach((line, i) => write(pen, line, W / 2, 170 + i * 50, 35, '#e8e2cf', { align: 'center', weight: 600 }));
    write(pen, `${sum.a} x ${sum.b} = ?`, W / 2, 430, 96, ON, { align: 'center', weight: 800 });
  }

  digits() {
    const { pen } = this;
    write(pen, 'TYPE THE CODE', W / 2, 80, 84, GOLD, { align: 'center', weight: 800 });
    if (this.told) write(pen, this.told, W / 2, 165, 44, '#ff9a7a', { align: 'center', weight: 700 });
    this.code.forEach((n, i) => write(pen, String(n), x(-0.65 + i * 0.26), y(LOW + HIGH - 0.725), 150, ON, { align: 'center', weight: 800 }));
  }

  dispose() {
    this.gone = true;
    this.buttons.dispose();
    for (const b of this.buttons.list) b.material.dispose();
    this.shape.dispose();
    this.map.dispose();
  }
}
