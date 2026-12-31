// Holder det du har kjøpt i butikken, på kroppen din på alle baner, og teller det du gjør for oppgavene.
import { points, update as count, worn } from './oppgaver.js';
import { live, wear } from './pynt-paa.js';
import { HandTrail } from './haandspor.js';
import { Pops } from './plusser.js';
import { RoundCard } from './rundetavle.js';
import { Collector } from './samler.js';
import { styled } from './stil.js';

export class Outfit {
  constructor(game) { this.game = game; }

  update(delta) {
    const { game } = this;
    count(game, delta);
    (this.pops ??= new Pops(game)).update(delta);
    (this.round ??= new RoundCard(game)).update(delta);
    (this.collector ??= new Collector(game)).update(delta); // til samleboka i lobbyen
    if (game.bracelet) game.bracelet.purse = points();
    const { me } = game;
    if (!me) return;
    const mine = { ...worn(), style: styled() };
    const crowned = Boolean(me.crowned?.on);
    const key = `${JSON.stringify(mine)} ${Boolean(me.hat)} ${crowned}`;
    if (me.wearing !== key) { // ny kropp, eller noe annet på
      me.wearing = key;
      wear(me, mine, { hatted: Boolean(me.hat), crowned });
      game.cold = true;
    }
    live(me, delta, !game.inVR);
    game.sword?.dress(mine.blade);
    if (mine.trail || this.trail) (this.trail ??= new HandTrail(game.scene)).update(delta, mine.trail, me.figure.bones, Boolean(game.trip || game.disguise?.on));
  }
}
