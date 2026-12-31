// Det Produsenten kan gjøre i Boss rush: bestemme hvilken boss som kommer nå, mutere, sende inn små hjelpere, og hjelpe apen. Se tvsjef.js og tvarena.js.
// Bossen bytter plass med den som skulle ha kommet, og den må tåle så mye som passer med sverdet apen har. Se bring i bossjakt.js.
import { KINDS } from '../monstre/monster.js';
import { SKILLS } from '../monstre/evner.js';
import { HUGE } from './gladiator.js';
import { BossRatings } from './seertall.js';
import { power } from './tvting.js';
import { CHIEFS, Studio as Arena, WAITS } from './tvarena.js';

const HELPERS = ['vanlig', 'liten', 'kryper', 'stor', 'sag', 'kriger', 'mutant', 'sagmann']; // de som er hentet i bossjakt.js, og som passer ved siden av en boss
const OWN = ['vanlig', 'liten', 'kryper', 'stor'];
const TOGETHER = 2;              // så mange hjelpere fra Produsenten kan stå bak porten til neste boss
const AFTER = 3;                 // sekunder etter en boss der den teller som nettopp slått

export class Studio extends Arena {
  constructor(show, chapter) {
    super(show, chapter);
    Object.assign(this, { was: this.fighting, since: 99 });
  }

  get Judge() { return BossRatings; }

  get part() { const { state } = this.chapter; return state === 'ferdig' ? 'premie' : state === 'pause' && this.since < AFTER ? 'premie' : state; }
  get floor() { return this.chapter.beaten + (this.fighting ? 1 : 0); }
  get left() { return this.game.foes; }
  get fallen() { return this.chapter.beaten; }
  get resting() { return ['pause', 'sverd'].includes(this.chapter.state); }
  get bossy() { return this.resting; }
  get dares() { return false; }
  get waits() { return WAITS[0]; }
  get set() { return false; }
  get giant() { const { huge } = this.chapter; return huge?.alive ? { x: huge.x, z: huge.z } : null; }

  get more() {
    const { chapter } = this;
    const { goal, boss, beaten, lap, order, at } = chapter;
    const next = this.fighting ? order[at + 1] ?? order[0] : boss;
    // Hvor mye bossen har igjen, hvilken det er, hvor mange i alt (0 er uten slutt), hvem det er, og hvem som kommer etterpå.
    return { u: [this.fighting ? Math.round(100 * chapter.health) : 100, Math.min(beaten + 1, goal), Number.isFinite(goal) ? goal : 0, this.fighting ? boss.kind : 0, next.kind], q: lap + 1, c: this.fighting ? boss.kind : 0 };
  }

  figured(kind) { const { chapter } = this; return chapter.kinds.has(KINDS[kind]?.figure ?? kind) || chapter.waiting.some(([k]) => k === (KINDS[kind]?.figure ?? kind)); }

  open(kind) {
    if (!HELPERS.includes(kind)) return 99;
    if (!OWN.includes(kind) && !this.kit[`a_${kind}`]) return 1;
    return this.figured(kind) ? 0 : -1;
  }

  ready(kind) {
    const { chapter } = this;
    if (!this.kit[`b_${kind}`]) return 1;
    if (chapter.order.findIndex((b) => b.kind === kind) <= chapter.at) return -1; // slått, eller den er neste fra før
    if (kind in HUGE) return chapter.giants[kind] && !chapter.net.company ? 0 : -1;
    return this.figured(kind) ? 0 : -1;
  }

  picks() { return null; }
  chief() { return null; }

  plan(k, x, z, strain = null, list = null, boss = null, on = null) {
    if (k === 'neste') {
      if (boss && !this.resting) return 'Wait for the next boss';
      const v = Array.isArray(list) ? list : [];
      if (v.length > TOGETHER) return 'No room for more next to a boss';
      if (boss && boss === this.next?.b) return super.plan(k, x, z, strain, v, null, on);
    }
    if (k === 'klar') return this.chapter.state === 'pause' ? {} : 'Not right now';
    if (k === 'en') {
      if (!this.fighting) return 'Wait for the next boss';
      const [own] = Array.isArray(list) ? list : [];
      if (this.chapter.huge?.alive) return 'No room next to that one';
      return super.plan(k, x, z, strain, [HELPERS.includes(own) ? own : 'vanlig'], boss, on);
    }
    return super.plan(k, x, z, strain, list, boss, on);
  }

  get skill() {
    const { skills, bracelet } = this.game;
    const free = Object.keys(SKILLS).filter((id) => !skills.owned.has(id) && !bracelet.waiting.includes(id));
    return (free.length ? free : Object.keys(SKILLS))[Math.floor(Math.random() * (free.length || Object.keys(SKILLS).length))];
  }

  does(k, d) {
    const { chapter, game } = this;
    if (k === 'neste') {
      super.does(k, d);
      if (d.b && Object.hasOwn(CHIEFS, d.b)) { chapter.bring(d.b); game.sound?.once('horn'); game.say(`The TV boss picked\n${chapter.boss.name}!`, 3); }
      return;
    }
    if (k === 'en' && !HELPERS.includes(d.n)) return;
    super.does(k, d);
  }

  gate() { const { chapter } = this; if (chapter.state === 'pause' && !chapter.net.follows) chapter.wait = Math.min(chapter.wait, WAITS[1]); }

  // Kampen begynte. Hjelperne som sto bak porten, kommer etter bossen.
  starts(next) { if (next?.v.length && !this.chapter.net.follows && !this.chapter.huge) this.game.queue.push(...next.v.filter((o) => HELPERS.includes(o)).slice(0, TOGETHER)); }

  get sight() { const { chapter } = this; return { ...super.sight, over: chapter.state === 'ferdig' }; }

  update(delta) {
    this.since += delta;
    const now = this.fighting;
    if (this.was && !now && this.chapter.beaten > 0) this.since = 0;
    this.was = now;
    super.update(delta);
  }
}
