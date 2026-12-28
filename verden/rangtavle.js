// Topplista for alle spillene samlet, på langveggen mellom butikken og sofaen: denne uka, dagens utfordring og alle tider.
// Uka begynner på nytt hver mandag, så alle har en sjanse. Under står hvem som ligger rett foran deg, og hvor mye du mangler.
// Er lista for hele verden på, se nett.js, vises den, og da finnes også vennegrupper. Ellers er det de som deler brillene.
import * as THREE from 'three';
import { APES } from '../monstre/valgt.js';
import { Buttons } from './knapper.js';
import { isOpen } from './laaser.js';
import { playing } from './navn.js';
import * as nett from './nett.js';
import { everyone, newName, profile, ranking, rival, score, stamp, swapTo } from './samlet.js';
import { badge, levelOf } from './nivaaer.js';
import { EXTRAS, dailyOf, spell, weekLeft } from './satser.js';
import { DIM, ON, blank, wideOf, write } from './teknikk.js';
import { grownUpSum } from './voksen.js';

const [WIDE, HIGH, LOW] = [1.9, 1.5, 0.42]; // meter
const DOTS = 620;             // punkter per meter
const [W, H] = [Math.round(WIDE * DOTS), Math.round(HIGH * DOTS)];
const OUT = 0.17;             // så langt ut fra veggen den henger
const [NEAR, SEEN] = [1.9, 13];
const GOLD = '#ffc94d';
const MEDALS = [GOLD, '#d5dde0', '#d58b52'];
const CODE = 12;              // sifre i koden til kontoen
const PLAYERS = 5;            // spillere å velge mellom
const SHOWS = 7;              // rader
const TURN = 10;              // sekunder på hver liste når ingen står der
const TABS = [['week', 'THIS WEEK'], ['day', 'TODAY'], ['all', 'ALL TIME'], ['group', 'FRIENDS']];

const x = (v) => (v + WIDE / 2) * DOTS;
const y = (v) => (LOW + HIGH - v) * DOTS;
const textAt = (big) => (big ? 0.055 : 0.065);           // fra midten av merket til teksten, i meter
const sizeOf = (tab, big) => (big ? 72 : tab ? 38 : 34); // punkter
const many = (n, word) => `${n} ${word}${n === 1 ? '' : 'S'}`;

export class RankBoard {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet.
  constructor(game, parent) {
    Object.assign(this, { game, root: parent, tab: 'week', page: 'list', wait: TURN, clock: 0, code: [0, 0, 0, 0, 0, 0], typed: '', drawn: '' });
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
      return [...this.sum.answers.map((n, i) => ({ label: String(n), at: [-0.5 + i * 0.5, top - 1.02], does: () => (n === this.sum.right ? this.make() : go('list')()) })), { label: 'NO', at: [-0.85, LOW + 0.1], does: go('list') }];
    }
    const foot = LOW + 0.12;
    if (this.page === 'door') return [{ label: 'NEW ACCOUNT', at: [-0.45, top - 0.62], does: () => { this.sum = grownUpSum(); this.page = 'grown'; } }, { label: 'I HAVE A CODE', at: [-0.45, top - 0.84], does: () => { this.typed = ''; this.page = 'login'; } }, { label: 'BACK', at: [-0.85, foot], does: go('list') }];
    if (this.page === 'wait') return [];
    if (this.page === 'players') {
      const to = (who) => () => { swapTo(who); this.page = 'list'; };
      return [...everyone().slice(0, PLAYERS).map((p, i) => ({ label: p.name.toUpperCase(), at: [-0.8, top - 0.42 - i * 0.16], does: to(p.who) })), { label: 'NEW PLAYER', at: [-0.8, foot], does: to() }, { label: 'BACK', at: [0.3, foot], does: go('list') }];
    }
    if (this.page === 'show') return [{ label: 'I WROTE IT DOWN', at: [-0.35, foot], does: () => { this.shown = ''; this.page = 'list'; } }];
    if (this.page === 'login') {
      const pad = (n, i) => ({ label: n, big: true, at: [-0.76 + (i % 5) * 0.36, top - 0.64 - Math.floor(i / 5) * 0.27], does: () => { if (this.typed.length < CODE) this.typed += n; } });
      return [...'1234567890'].map(pad).concat({ label: 'BACK', at: [-0.85, foot], does: go('list') }, { label: 'ERASE', at: [-0.3, foot], does: () => { this.typed = this.typed.slice(0, -1); } }, ...(this.typed.length === CODE ? [{ label: 'LOG IN', at: [0.25, foot], does: () => this.login() }] : []));
    }
    if (this.page === 'whose') return [['MINE', true, -0.45], ["A FRIEND'S", false, 0.15]].map(([label, own, at]) => ({ label, at: [at, top - 0.85], does: () => { nett.settleIn(own); this.page = 'list'; } }));
    if (this.page === 'mine') {
      // Det som ikke kan gjøres om, må trykkes to ganger.
      const twice = (label, f) => ({ label, does: () => { if (this.sure === label) f(); this.asked = this.sure === label ? null : label; } });
      return [
        { label: 'SHOW MY CODE', does: () => this.reveal(false) }, twice('NEW CODE', () => this.reveal(true)),
        twice('LOG OUT', () => this.busy(nett.logOut())), twice('DELETE ACCOUNT', () => this.busy(nett.leave())),
      ].map((k, i) => ({ ...k, at: [i % 2 ? 0.1 : -0.8, top - 0.6 - Math.floor(i / 2) * 0.22] })).concat({ label: 'BACK', at: [-0.85, foot], does: go('list') });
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
    list.push({ label: 'CHANGE PLAYER', at: [-0.85, low], does: go('players') }, { label: 'NEW NAME', at: [-0.2, low], does: newName });
    if (nett.online()) {
      list.push(nett.joined() ? { label: 'MY ACCOUNT', at: [0.25, low], does: go('mine') } : { label: 'PLAY THE WORLD', at: [0.25, low], does: go('door') });
    }
    return list;
  }

  // Venter på nettet, og går så til siden next(svar) sier. Svarer det ikke, står det på lista.
  async busy(answer, next = () => 'list') {
    this.page = 'wait';
    const got = await answer;
    if (this.gone) return;
    this.told = got === null ? 'NO CONNECTION. TRY AGAIN LATER' : '';
    this.page = got === null ? 'list' : next(got);
  }

  make() { this.busy(nett.enlist(), (code) => { this.shown = code; return 'show'; }); }
  reveal(fresh) { this.busy(nett.showCode(fresh), (code) => { this.shown = code; return 'show'; }); }
  login() {
    this.busy(nett.enter(this.typed), (ok) => {
      this.typed = '';
      if (!ok) this.told = 'NO ACCOUNT HAS THAT CODE';
      return ok ? 'whose' : 'login';
    });
  }

  lay() {
    this.buttons?.dispose();
    for (const b of this.buttons?.list ?? []) { b.mesh.removeFromParent(); b.material.dispose(); }
    this.list = this.keys();
    this.laid = this.list.map((k) => k.label + k.at).join();
    this.buttons = new Buttons(this.game, this.list.map(({ at, tab, label, big }) => {
      const mesh = new THREE.Mesh(this.shape, new THREE.MeshBasicMaterial({ color: tab ? ON : GOLD }));
      const place = new THREE.Vector3(at[0], at[1], OUT + 0.012);
      mesh.position.copy(place);
      this.mesh.add(mesh);
      // Teksten ved siden av merket er en del av knappen.
      const [from, to] = [-0.045, label ? textAt(big) + wideOf(this.pen, label, sizeOf(tab, big)) / DOTS + 0.015 : 0.045];
      return { mesh, material: mesh.material, place, half: [(to - from) / 2, 0.045], mid: [(from + to) / 2, 0], down: 0, wall: true };
    }), this.page === 'login' ? 0.06 : 0.085, false); // tallene står tett, så der må man treffe bedre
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
    const near = eye.z > 0 && far < NEAR;
    if (!near && !['list', 'wait'].includes(this.page) && far > NEAR + 1) { this.page = 'list'; this.shown = ''; } // koden skal ikke bli stående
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
      this.asked = null;
      this.list[i].does();
      this.sure = this.asked;
    }
    this.buttons.spring(delta);
    const now = [stamp(), nett.worldStamp(), this.tab, this.page, playing(), this.sure, this.told, this.code.join(''), this.typed, this.shown, Math.floor(this.clock / 60)].join();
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
    const { page } = this;
    if (page === 'grown') this.grown(); else if (page === 'code') this.digits(); else if (page === 'list') this.rows(); else this.account();
    for (const { label, at, tab, big } of this.list) if (label) write(pen, label, x(at[0] + textAt(big)), y(at[1]), sizeOf(tab, big), tab ? (tab === this.tab ? ON : DIM) : GOLD, { weight: 800 });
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
      const [name, points] = [r.name.toUpperCase(), r.points.toLocaleString('en')];
      write(pen, name, 220, mid + 2, 50, r.you ? ON : r.ghost ? '#9ab8a8' : '#e8e2cf', { weight: 700, room: W - 370 - 31 * points.length });
      // Nivået står rett etter navnet. Fra lista for hele verden er det bare kjent når alle poengene er med.
      const total = r.total ?? (tab === 'all' ? r.points : null);
      if (total !== null && !r.ghost) badge(pen, 262 + Math.min(wideOf(pen, name, 50, 700), W - 370 - 31 * points.length), mid, 30, levelOf(total));
      write(pen, points, W - 44, mid + 2, 50, r.rank === 1 ? GOLD : ON, { align: 'right', weight: 800 });
    });
    this.next(H - 208);
  }

  // Hva du skal gjøre for å komme opp.
  next(mid) {
    const { pen, tab } = this;
    let line = '';
    const ahead = rival();
    if (this.told) line = this.told;
    else if (nett.problem && nett.joined()) line = 'NO CONNECTION. YOUR POINTS ARE SAFE';
    else if (tab === 'week' && score()) line = ahead ? `${many(ahead.points - score() + 1, 'POINT')} TO PASS ${ahead.name.toUpperCase()}` : 'YOU ARE IN THE LEAD!';
    else if (tab === 'week') line = 'PLAY ANYTHING TO GET ON THE LIST';
    else if (tab === 'day') line = isOpen(dailyOf().key) ? 'EVERYONE PLAYS THE SAME ONE TODAY' : 'LOCKED. LOOK AT ITS PORTAL';
    else if (tab === 'all' && profile()) line = `YOU ARE ${spell(profile().name).toUpperCase()}`;
    if (line) write(pen, line, 40, mid, line.length > 40 ? 32 : 40, '#e8e2cf', { weight: 700, room: W - 80 });
  }

  grown() {
    const { pen, sum } = this;
    write(pen, 'ASK A GROWN-UP', W / 2, 80, 84, GOLD, { align: 'center', weight: 800 });
    ['Your points go on a list for the whole world.', 'What you collect is saved in your account.', 'Others see your ape, your points and the name', `${spell(profile(true).name)}. Never your real name.`, 'No email. You can delete it any time.'].forEach((line, i) => write(pen, line, W / 2, 158 + i * 48, 35, '#e8e2cf', { align: 'center', weight: 600 }));
    write(pen, `${sum.a} x ${sum.b} = ?`, W / 2, 480, 96, ON, { align: 'center', weight: 800 });
  }

  // Sidene om kontoen. Knappene tegnes for seg.
  account() {
    const { pen, page } = this;
    const [title, ...lines] = {
      door: ['YOUR ACCOUNT', 'Play against everyone, and keep your points', 'and your things on every headset.'],
      wait: ['ONE MOMENT'],
      players: ['WHO IS PLAYING?', ...(everyone().length > 1 ? [] : ['Every player gets a name and their own points.'])],
      show: ['YOUR SECRET CODE', 'Write it down. It is the only way back in.', 'Anyone who has it can be you.'],
      login: ['TYPE YOUR CODE'],
      whose: ['WELCOME BACK!', `You are ${spell(profile()?.name)}.`, 'Whose headset is this?'],
      mine: ['MY ACCOUNT', spell(profile()?.name)],
    }[page];
    write(pen, title, W / 2, 80, 84, GOLD, { align: 'center', weight: 800 });
    lines.forEach((line, i) => write(pen, line, W / 2, 176 + i * 54, 40, '#e8e2cf', { align: 'center', weight: 600 }));
    const digits = page === 'show' ? this.shown : page === 'login' ? this.typed.padEnd(CODE, '_') : '';
    if (digits) write(pen, digits.match(/.{4}/g).join('  '), W / 2, page === 'show' ? 450 : 210, 104, ON, { align: 'center', weight: 800 });
    const warn = { 'NEW CODE': 'PRESS AGAIN. THE OLD CODE STOPS WORKING', 'LOG OUT': 'PRESS AGAIN. YOU NEED THE CODE TO GET BACK', 'DELETE ACCOUNT': 'PRESS AGAIN TO DELETE IT FOR EVER' }[this.sure];
    if (this.told || warn) write(pen, this.told || warn, W / 2, page === 'login' ? 300 : 700, 40, '#ff9a7a', { align: 'center', weight: 700 });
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
