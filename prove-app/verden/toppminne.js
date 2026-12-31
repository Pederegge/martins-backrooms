// Toppen av trærne slik du husker den: paviljongen, brua og bålet om natta. Brukes i minnet på slutten, se door i minne.js.
// Det er det samme stedet som i starten av historien, men bare det du ser derfra, så det er lett nok til å bygges midt i arenaen.
import * as THREE from 'three';
import { Fires } from './bakkelys.js';
import { leafy, rich, shading } from './dagslys.js';
import { shared } from './flater.js';
import { jungleMap } from './jungel.js';
import { sky } from './kronehimmel.js';
import { air, grit, picture, setMood } from './ruinlys.js';
import { buildBridge } from './toppbygg.js';
import { HOURS } from './toppdogn.js';
import { DECKS, FIRE, MAIN } from './toppkart.js';
import { night } from './villstoff.js';

const [LOW, HIGH] = [MAIN.h1, MAIN.h0];
const DARK = HOURS[7][1];   // den mørke himmelen fra den gangen
const { clamp, lerp } = THREE.MathUtils;

// Høyden på dekkene og brua mellom dem.
export const deckAt = (x, z) => lerp(HIGH, LOW, clamp((z - MAIN.z0) / (MAIN.z1 - MAIN.z0), 0, 1));

export function loadTop(renderer) {
  return Promise.all([picture('jungel-blader', { repeat: false, renderer }), picture('bark', { renderer, along: 4 }), picture('hus-gulv', { renderer, along: 4 })]);
}

// Et kart med bare dekket under deg.
export function topMap() {
  const bane = jungleMap();
  bane.trunks = [];
  return Object.assign(bane, { earthAt: deckAt, groundAt: deckAt, isInside: () => true });
}

const kept = (list) => list.map((u) => ({ u, value: u.value?.clone?.() ?? u.value }));

export class TopStage {
  constructor(maps) {
    const [leaves, bark, plank] = maps;
    // Lufta og lyset ute er felles for hele spillet, så det settes tilbake etterpå.
    this.before = kept([...['uTime', 'uLow', 'uGlowing', 'uHigh', 'uSunny', 'uSoft', 'uWay', 'uThick', 'uBolt', 'uDim'].map((k) => air[k]), shading.uShadeOn, sky.uMist, sky.uAurora, sky.uShift, night, shared.uFogColour]);
    const mats = {
      bark: rich(grit(bark, { pale: 0.25, bright: 3.2, side: THREE.FrontSide }), { relief: 0.05, moss: 0.65, worn: 0.4 }),
      wood: rich(grit(plank, { pale: 0.5, bright: 2.3 }), { relief: 0.022, moss: 0.16, worn: 0.35 }),
      leaf: leafy(leaves, { bright: 1.6 }),
    };
    this.maps = maps;
    this.group = new THREE.Group();
    const { group, lit } = buildBridge({ mats, leaves });
    this.group.add(group);
    this.fires = new Fires(this.group, [{ at: [FIRE.x, DECKS[1][4] + 0.1, FIRE.z], flame: 0.85, reach: 11, tint: [3, 1.3, 0.4] }, ...lit.map((at) => ({ at, tint: [2.2, 1.2, 0.48], reach: 9 }))]);
    setMood(DARK);
    shading.uShadeOn.value = 0;
    sky.uMist.value = 0.25;
    sky.uAurora.value = 0;
    air.uBolt.value = 0;
    air.uDim.value = 1;
    night.value = 0.9;
    shared.uFogColour.value.setRGB(...air.uLow.value.clone().lerp(air.uGlowing.value, 0.25).toArray(), THREE.LinearSRGBColorSpace);
  }

  update(delta, head) {
    air.uTime.value += delta;
    this.fires.update(air.uTime.value, head);
  }

  dispose() {
    this.fires.dispose();
    for (const { u, value } of this.before) if (value?.copy && u.value?.copy) u.value.copy(value); else u.value = value;
    for (const map of this.maps) map.dispose(); // lastes opp igjen av seg selv hvis de vises en gang til
  }
}
