// Papegøya som følger med deg. Den sitter på skulderen din og sier det som før bare var tekst i lufta.
// Navnet og replikkene står her. Med ?plain i adressen, eller COMPANION = false, er alt som før.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { load } from './lyd.js';
import { wrap } from './smaatt.js';
import { mangoFree, storyBegins } from './lagret.js';
import { COLOUR, updateTalk, voice } from './venneprat.js';

export const COMPANION = !new URLSearchParams(location.search).has('plain');
export const NAME = 'Mango'; // valgt av Peder og Martin

// Det papegøya sier på sin egen måte. Den er med deg, så det er «vi» og «oss».
const WORDS = {
  'They found you. RUN!': 'They found us! RUN!',
  'Keep your friends alive!\nPull out the sword.': 'Keep our friends alive!\nPull out the sword.',
  'It is locked in with you.': 'A giant is in here\nwith us!',
  'They know where you are.': 'They know where we are!',
  'They know where you live.': 'They know where we live!',
  'It lost you.': 'Phew! It lost us.',
  'You lost them!': 'Phew! We lost them.',
  'Something sleeps in here.': 'Shh!\nSomething sleeps in here.',
  'Empty.': 'Nobody home.',
  'You sank it!': 'We sank it!',
  'Protect your friends!': 'Protect our friends!',
  'Your friend is here!\nStay out of the light.': 'Our friend is here!\nStay out of the light.',
  'Follow your friend!': 'Follow our friend!',
  '1 stone left.\nFree your friend!': '1 stone left.\nFree our friend!',
  'Home. Alone.': 'Home.\nJust you and me.',
  'You can not move.': 'Oh no!\nYou can not move!',
  'Your legs ...': 'Oh no.\nYour legs ...',
};
// Alle beskjeder og tanker kommer fra Mango (Peder 27.12.2026). Bare det de andre sier selv, står i anførselstegn uten Mango.
const NOT_MINE = /^“|^Help me!$|^You are the OWNER|^Name tag|did not load/;
// Mango prater høyt når det forklarer noe, og bare første gang på denne enheten. Har du hørt det før, holder den bare fram bobla.
const HELPS = /\b(find|follow|look|stay|swim|hide|throw|shoot|swing|pull|take|climb|open|keep|free|squeeze|grab|eat|get|steer|dodge|duck|click|hold|touch|protect|save|run to|hit|use|press|space|needs?|remember|locked in|one house|that is you|going down|sleeps|know where|found you|lost|trap|home|catch|wait|back to)\b/i;
const SCORE = /[+-]\d|points/;
const HEARD = 'chimps.mango';          // det den har forklart
const GAP = 5;                         // minst så mange sekunder mellom hver gang den flyr fram
const TIRED = 2;                       // har du mistet så mange liv på en bane, forklarer den det banen handler om én gang til
const same = (text) => text.replace(/\d+/g, '#');
const DANGER = /\bRUN\b|HOLD ON|Hurry|^Shock/;

// I åpningen har du ikke møtt Mango ennå, og da er det vennene som snakker. Uten navn er det Kiki.
const FRIENDS = { 'Over the bridge!': 'pip', 'Bo wants to do it!': 'pip', 'Hit the gong!': 'bo', 'What was that?': 'pip', 'Run!': 'bo' };
const BUTTONS = /\b(press|space|squeeze|hold|stick|trigger|click|mouse|WASD|enter|pause|button|grip)\b|^(W A S D|[A-Z]) to /i; // knappene er det spillet som forklarer
const CRIES = /^(Pip|Bo|Kiki)!$/;         // det roper du selv
const present = (game) => (game.quest?.chapter?.story?.mates ?? game.quest?.finale?.mates ?? []).filter((m) => m.chimp?.root.visible && m.risen === undefined);

// Så lenge må en beskjed stå for at du skal rekke å lese den.
export const reading = (text) => READY + text.length / READS;

export function voiceOf(text, game, who = null) {
  if (COMPANION && game.mate?.caged && !NOT_MINE.test(text) && !SCORE.test(text)) {
    const mates = present(game);
    if (CRIES.test(text)) return { who: 'deg', text };
    if (who) return { who, text, mates };
    if (BUTTONS.test(text) || (!mates.length && !game.quest?.finale)) return { who: null, text };
    return { who: mates.length ? FRIENDS[text] ?? 'kiki' : 'deg', text, mates };
  }
  if (!COMPANION || NOT_MINE.test(text) || game.quest?.chapter?.disguised || game.quest?.chapter?.alone || game.quest?.finale?.recalls) return { who: null, text };
  if (SCORE.test(text)) return { who: null, text }; // poeng er en tavle, ikke noe noen sier
  return { who: 'fugl', loud: game.mate?.wants(text) ?? true, text: WORDS[text] ?? text.replace('\nYou are alone.', '\nIt is just us now.') };
}

const [SMALL, SIZE] = [0.38, 0.62];    // på skulderen, og når den snakker. Modellen er en halv meter høy
const FEET = 0.2 * SIZE;               // så langt under midten er føttene
const SHOULDER = new THREE.Vector3(-0.25, -0.235, 0.0);
const EARSHOT = 9;                       // så langt unna kan den snakke til deg når den venter et sted, i meter
const [LEADING, SPEED] = [0.95, 6];    // når den flyr foran deg og viser vei: hvor stor den er, og hvor fort den flyr, i meter i sekundet
const CAGED = 0.85;                    // og når den sitter i buret
const [CALLING, LOW] = [14, 0.45];     // sekunder mellom hver gang den plystrer derfra, og hvor svakt
const FLIGHT = 0.32;                   // sekunder fra skulderen til bobla
const LETTERS = 34;                    // bokstaver i sekundet når den snakker rolig
const VOICE = 'papegoye-ekte2';         // ekte papegøyer, laget av papegoye_ekte.py
const SLOT = 0.9;                      // hver lyd har så mange sekunder i lydfila
const CALLS = { skrik: [[0, 0.5], [1, 0.55], [2, 0.32]], rop: [[3, 0.47], [4, 0.44], [5, 0.49], [6, 0.45]], floyt: [[7, 0.86], [8, 0.7]] }; // plassen i fila, og hvor lenge den varer
const [AKS, AK] = [8, 0.25];           // og så de korte stavelsene, klippet ut av de samme skrikene
const HARSH = 3;                       // de første av dem er hese. De andre er rene toner, og høres ut som en ape når de går fort
const [BEAT, BREATH, MOST] = [0.125, 0.07, 14]; // sekunder per stavelse, pausen mellom ordene, og flest stavelser
const TUNES = [[1.2, 1.5, 1.2, 1.7], [1.6, 1.35, 1.15, 1.35], [1.15, 1.15, 1.55, 1.3, 1.8], [1.7, 1.2, 1.7, 1.25], [1.1, 1.3, 1.5, 1.75]]; // hvor lyst hver stavelse er
const [LOUD, ROOM] = [3, 0.12];          // styrken, og så mye av den som går ut i rommet og kommer tilbake
const CALLS_END = 9 * SLOT;
const TOOTS = [[0, 0.2], [0.5, 0.42]].map(([from, long]) => ({ from: CALLS_END + AKS * AK + from, long })); // en kort og en lang plystretone
// Små stubber den plystrer for seg selv: [halvtoner, lang eller kort, pause etterpå]
const DITTIES = [
  [[0, 0, 0.03], [4, 0, 0.03], [7, 0, 0.12], [4, 0, 0.03], [9, 1, 0]],
  [[7, 0, 0.02], [5, 0, 0.02], [7, 0, 0.2], [0, 1, 0]],
  [[0, 1, 0.05], [2, 0, 0.02], [0, 0, 0.02], [-3, 0, 0.1], [5, 1, 0]],
  [[5, 0, 0.12], [5, 0, 0.12], [9, 0, 0.02], [7, 0, 0.02], [2, 1, 0]],
  [[-3, 0, 0.02], [0, 0, 0.02], [4, 1, 0]],
];
const [CALM, SOFT] = [[150, 300], 0.35]; // så mange sekunder med ro før den plystrer for seg selv, og hvor svakt
const LATE = 2.5;                      // så mange sekunder for sent kan den begynne
const [KEEPS, QUEUE] = [8, 2];          // så mange sekunder er en beskjed verdt å vente på, og så mange kan vente
const [LINGER, GLIMPSE] = [1, 0.9];     // så lenge står en setning etter at den er sagt, og så lenge står en beskjed uten prat, før den neste kommer
const [READS, READY] = [15, 1.4];       // så mange bokstaver i sekundet leser en på ti, og så lenge før en har fått øye på teksten
const HOVERS = 3;                      // så lenge venter den der fremme etter en setning, i tilfelle det kommer en til
const CLEARS = 1.15;                   // så langt unna hodet ditt holder den seg når den flyr, i meter
const HUSH = 1;                        // minst så mange sekunder mellom hver gang den lager lyd
const [WIDE, TALL, LINE] = [1024, 256, 76];
const PLATE = [18, 16, 13];

const INK = 'vec3(0.0033, 0.0052, 0.0296)'; // den samme fargen som streken rundt apen

const { clamp, damp, smoothstep } = THREE.MathUtils;
const [a, b, c, origin] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

// Samme farger som apen: blå pels, lyst ansikt, røde kinn og store, brune øyne. Kroppen er gul som en banan, så den synes i mørket.
function feathers(uniforms, flying, line = false) {
  const eye = flying ? 'vec3(0.05, 0.097, 0.254)' : 'vec3(0.05, 0.222, 0.119)';
  const head = flying ? 'vec3(0.0, 0.075, 0.18)' : 'vec3(0.0, 0.2, 0.045)';
  return new THREE.ShaderMaterial({
    uniforms,
    ...(line && { side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4 }),
    vertexShader: /* glsl */`
      attribute vec4 color;  // stoff, hvor åpent det er, kroppsdel og hvor langt ut
      uniform float uTime, uFront, uJaw, uCrest, uFlap, uShake, uHop; uniform vec3 uTurn;
      varying vec3 vN, vV, vAt; flat varying float vMatter; varying float vOpen;
      mat2 turn(float a) { float s = sin(a), c = cos(a); return mat2(c, s, -s, c); }
      void main() {
        float part = floor(color.b * 8.0 + 0.5), far = color.a;
        vMatter = floor(color.r * 8.0 + 0.5); vOpen = color.g; vAt = position;
        vec3 p = position, n = normal, head = ${head};
        if (part == 0.0) p.xz *= 1.0 + 0.025 * sin(uTime * 2.6);
        if (part == 6.0) { vec3 h = head + vec3(0.0, -0.044, 0.06); p -= h; p.yz = turn(uJaw * 0.75) * p.yz; n.yz = turn(uJaw * 0.75) * n.yz; p += h; }
        if (part == 5.0) { vec3 h = head + vec3(0.0, 0.07, 0.0); float k = -0.75 * (1.0 - uCrest) + 0.1 * sin(uTime * 3.0) * far; p -= h; p.yz = turn(k) * p.yz; n.yz = turn(k) * n.yz; p += h; }
        if (part == 1.0 || part == 5.0 || part == 6.0) {
          vec3 neck = head - vec3(0.0, 0.07, 0.02);
          p -= neck;
          p.xy = turn(uTurn.z) * p.xy; n.xy = turn(uTurn.z) * n.xy;
          p.yz = turn(uTurn.y) * p.yz; n.yz = turn(uTurn.y) * n.yz;
          p.xz = turn(-uTurn.x) * p.xz; n.xz = turn(-uTurn.x) * n.xz;
          p += neck;
        }
        if (part == 2.0 || part == 3.0) {
          float side = part == 3.0 ? 1.0 : -1.0;
          ${flying ? `float beat = uTime * 24.0, lift = (0.8 * sin(beat - far * 1.2) + 0.15) * far * 0.42;
          p.y += lift; p.x -= side * abs(lift) * 0.35; n.xy = turn(side * 0.6 * cos(beat)) * n.xy;`
    : `vec2 root = vec2(side * 0.07, 0.09); float k = side * uFlap * (0.75 + 0.35 * sin(uTime * 26.0));
          p.xy = turn(k) * (p.xy - root) + root; n.xy = turn(k) * n.xy;`}
        }
        p.x += uShake * 0.006 * sin(uTime * 71.0);
        p.y += uHop;
        vN = normalize(mat3(modelViewMatrix) * n);
        vec4 at = modelViewMatrix * vec4(p, 1.0);
        ${line ? 'at.xyz += vN * clamp(-at.z * 0.0034, 0.0014, 0.0090); // streken er baksiden av den samme formen, litt større, som i strek.js' : ''}
        vV = -at.xyz;
        gl_Position = projectionMatrix * at;
        // Når den snakker, tegnes den foran alt annet, akkurat som bobla.
        gl_Position.z = mix(gl_Position.z, -gl_Position.w + (gl_Position.z + gl_Position.w) * 0.02, uFront);
      }`,
    fragmentShader: line ? `void main() { gl_FragColor = vec4(${INK}, 1.0);\n#include <colorspace_fragment>\n}` : /* glsl */`
      uniform vec3 uLight; uniform float uTime, uBlink, uWide; uniform vec2 uGaze;
      varying vec3 vN, vV, vAt; flat varying float vMatter; varying float vOpen;
      void main() {
        vec3 n = normalize(vN), v = normalize(vV);
        vec3 yellow = vec3(0.95, 0.52, 0.035), blue = vec3(0.018, 0.13, 0.62), cream = vec3(0.86, 0.66, 0.43);
        vec3 c = vMatter < 0.5 ? yellow : vMatter < 1.5 ? blue : vMatter < 2.5 ? cream : vMatter < 3.5 ? vec3(0.06, 0.045, 0.045) : vec3(0.03, 0.27, 0.78);
        float shine = 0.06, own = 0.0;
        vec3 eye = ${eye};
        float side = sign(vAt.x);
        if (vMatter == 2.0) { // røde kinn, som på apen
          vec2 k = vec2(abs(vAt.x) - 0.074, vAt.y - eye.y + 0.064);
          c = mix(c, vec3(0.85, 0.2, 0.13), 0.65 * smoothstep(0.03, 0.006, length(k)));
        }
        if (vMatter == 4.0) {
          vec2 e = vec2(vAt.x - side * eye.x, vAt.y - eye.y);
          vec2 q = e - uGaze * 0.008 - vec2(side * -0.002, 0.0);
          float d = length(q), iris = 0.037, pupil = mix(0.027, 0.012, uWide);
          c = vec3(0.92);
          c = mix(c, mix(vec3(0.42, 0.14, 0.02), vec3(0.09, 0.025, 0.006), smoothstep(0.004, -0.02, -q.y)), smoothstep(iris + 0.0015, iris - 0.0015, d));
          c = mix(c, vec3(0.006), smoothstep(pupil + 0.0015, pupil - 0.0015, d));
          float spark = smoothstep(0.0095, 0.0075, length(q - vec2(0.010, 0.014))) + 0.8 * smoothstep(0.005, 0.0035, length(q + vec2(0.008, 0.011)));
          c = mix(c, vec3(1.0), min(spark, 1.0)); own = 0.35 * min(spark, 1.0);
          float lid = mix(0.06, -0.06, uBlink);
          if (e.y > lid) { c = cream * 0.85; own = 0.0; }
          shine = 0.0;
        }
        if (vMatter == 3.0) shine = 0.35;
        float up = dot(n, normalize(vec3(-0.35, 0.75, 0.55)));
        vec3 lit = uLight * (0.42 + 0.68 * smoothstep(-0.6, 1.0, up)) * mix(0.45, 1.0, vOpen);
        c = c * lit + own + uLight * shine * pow(max(dot(reflect(-normalize(vec3(-0.35, 0.75, 0.55)), n), v), 0.0), 18.0);
        c += uLight * vec3(0.16, 0.17, 0.2) * pow(1.0 - max(dot(n, v), 0.0), 3.0) * (vMatter == 4.0 ? 0.0 : 1.0);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Bobla med luft den har rundt seg under vann.
function airBubble(uniforms) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.33, 20, 14), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      uniform float uTime, uFront; varying vec3 vN, vV;
      void main() { vec3 p = position * (1.0 + 0.02 * sin(uTime * 2.3 + position.y * 9.0)); vN = normalMatrix * normal; vec4 at = modelViewMatrix * vec4(p, 1.0); vV = -at.xyz; gl_Position = projectionMatrix * at;
        gl_Position.z = mix(gl_Position.z, -gl_Position.w + (gl_Position.z + gl_Position.w) * 0.02, uFront); }`,
    fragmentShader: /* glsl */`
      varying vec3 vN, vV;
      void main() {
        vec3 n = normalize(vN); float edge = pow(1.0 - max(dot(n, normalize(vV)), 0.0), 2.5), spot = smoothstep(0.93, 0.98, dot(n, normalize(vec3(-0.5, 0.6, 0.6))));
        gl_FragColor = vec4(vec3(0.6, 0.85, 0.95), 0.03 + 0.4 * edge + 0.6 * spot);
      }`,
  }));
  mesh.position.y = 0.04;
  mesh.renderOrder = 979;
  mesh.visible = false;
  return mesh;
}

export class Companion {
  constructor(game) {
    this.game = game;
    this.uniforms = {
      uTime: { value: 0 }, uFront: { value: 0 }, uJaw: { value: 0 }, uCrest: { value: 0.2 }, uFlap: { value: 0 }, uShake: { value: 0 }, uHop: { value: 0 },
      uTurn: { value: new THREE.Vector3() }, uGaze: { value: new THREE.Vector2() }, uLight: { value: new THREE.Vector3(1, 1, 1) }, uBlink: { value: 0 }, uWide: { value: 0 },
    };
    this.group = new THREE.Group();
    this.group.scale.setScalar(SMALL);
    this.group.visible = false;
    this.air = airBubble(this.uniforms);
    this.group.add(this.air);
    this.seen = { value: new THREE.Vector4(9999, 9999, 9999, 0) }; // hvor langt hver linje er skrevet, og hvor den første begynner
    this.span = { value: new THREE.Vector2() };
    this.queue = [];    // beskjeder som venter
    this.box = [0.45, 0.08];
    this.perch = [-0.35, 0.08];
    this.busy = 0;      // så lenge er den opptatt med det den sier
    this.out = 0;       // fra 0 på skulderen til 1 på bobla
    this.time = 0;
    this.heading = 0;
    this.fear = 0;
    this.quiet = -99;   // da den sist lagde lyd
    this.blink = 2;
    this.lit = 0;       // sekunder til lyset måles igjen
    this.glow = [0.6, [1, 1, 1]];
    this.glance = { left: 0, yaw: 0, nod: 0, tilt: 0 };
    this.calm = CALM[0]; // sekunder til den plystrer for seg selv
    this.spoke = -99;   // da den sist fløy fram
    this.here = { quest: null, lives: 0, lost: 0, told: [] }; // hva som har skjedd på denne banen
    try { this.heard = new Set(JSON.parse(localStorage.getItem(HEARD)) ?? []); } catch { this.heard = new Set(); }
    if (!COMPANION) return;
    game.scene.add(this.group);
    this.reveal(game.note.material);
    new GLTFLoader().loadAsync(new URL('./modeller/papegoye-venn.glb', import.meta.url).href).then((gltf) => {
      const [sits, flies] = ['sitter', 'flyr'].map((name) => {
        const mesh = new THREE.Mesh(gltf.scene.getObjectByName(name).geometry, feathers(this.uniforms, name === 'flyr'));
        mesh.frustumCulled = false; // hodet og vingene beveger seg i skyggeleggeren
        const line = new THREE.Mesh(mesh.geometry, feathers(this.uniforms, name === 'flyr', true));
        line.frustumCulled = false;
        mesh.add(line);
        this.group.add(mesh);
        return mesh;
      });
      flies.visible = false;
      Object.assign(this, { sits, flies });
    }).catch((error) => console.error(error)); // da er det bare bobla
  }

  // Snakker den foran øynene dine nå? Da skal den ikke være med i speil.
  get front() { return this.group.visible && this.out > 0 ? this.group : null; }

  // Sitter den i buret i lobbyen, eller er den der og du ikke kommet dit ennå? Den er ikke med i jungelen når historien begynner.
  get caged() {
    const { quest } = this.game; // introen er en egen liten jungel, men oppdraget er det samme
    return COMPANION && (quest?.bane.key === 'martins-kart' || Boolean(quest?.chapter?.story)) && (!mangoFree() || (storyBegins() && Boolean(quest.finale || quest.chapter?.story)));
  }

  // I buret: den ser på deg, og hopper og flakser når den roper. cell er { at, heading, calls }, og settes av mangobur.js.
  sitIn(delta) {
    const { game, group, uniforms: u, cell } = this;
    this.out = 0;
    this.away = false;
    group.visible = Boolean(cell && this.sits) && !game.scare;
    if (!group.visible) return;
    if (group.parent !== game.scene) game.scene.add(group);
    const beat = game.context ? this.place(game.context) : 0;
    const calls = this.time - (cell.called ?? -99) < 1.4;
    group.scale.setScalar(CAGED);
    group.position.copy(cell.at);
    const look = Math.atan2(game.head.x - cell.at.x, game.head.z - cell.at.z);
    group.rotation.set(0, group.rotation.y + wrap(look - group.rotation.y) * Math.min(1, delta * 5), 0);
    this.sits.visible = true;
    this.flies.visible = this.air.visible = false;
    u.uFront.value = 0;
    u.uJaw.value = damp(u.uJaw.value, beat, 30, delta);
    u.uCrest.value = damp(u.uCrest.value, calls ? 1 : 0.2, 9, delta);
    u.uFlap.value = damp(u.uFlap.value, calls ? 0.7 : 0, 10, delta);
    u.uHop.value = calls ? 0.05 * Math.abs(Math.sin(this.time * 9)) : 0;
    u.uWide.value = damp(u.uWide.value, calls ? 0.6 : 0, 5, delta);
    u.uShake.value = 0;
    u.uTurn.value.set(0, 0, damp(u.uTurn.value.z, calls ? 0 : 0.25 * Math.sin(this.time * 0.9), 6, delta));
    this.blink -= delta;
    if (this.blink < -0.14) this.blink = 1.5 + 3 * Math.random();
    u.uBlink.value = this.blink < 0 ? 1 : 0;
    u.uLight.value.lerp(b.set(0.95, 0.85, 0.7), Math.min(1, delta * 6)); // lampa over buret
  }

  // Ut av buret: den flyr derfra, og ikke fra skulderen din.
  leave() {
    if (!this.cell) return;
    Object.assign(this, { away: true, big: 1, shout: 2, heading: Math.atan2(-this.game.forward.x, -this.game.forward.z) });
    (this.at ??= new THREE.Vector3()).copy(this.cell.at);
    (this.going ??= new THREE.Vector3()).set(0, 0, 0);
    this.cell = null;
  }

  // Skal Mango si dette, eller holder det med teksten?
  wants(text) {
    this.notice();
    if (text === this.must) { this.must = null; this.quiet = -99; return true; } // en rekke fra fortell.js
    const key = same(text);
    if (text === 'Follow me!') return true; // du har stått fast lenge, og hjelp.js spør bare én gang på hver bane
    if (!HELPS.test(text) || SCORE.test(text) || this.heard.has(key) || (this.time - this.spoke < GAP && !DANGER.test(text))) return false;
    this.heard.add(key);
    this.here.told.push({ key, at: this.time });
    this.remember();
    return true;
  }

  remember() { try { localStorage.setItem(HEARD, JSON.stringify([...this.heard])); } catch { /* da forklarer den det igjen neste gang */ } }

  // Mister du flere liv på samme bane, får du høre det viktigste én gang til.
  notice() {
    const { quest } = this.game;
    const { here } = this;
    if (here.quest !== quest) { this.here = { quest, lives: quest?.lives, lost: 0, told: here.told.filter((t) => this.time - t.at < 3) }; return; }
    if (quest && quest.lives < here.lives) {
      here.lost++;
      if (here.lost === TIRED) { for (const { key } of here.told) this.heard.delete(key); here.told = []; this.remember(); }
    }
    here.lives = quest?.lives;
  }

  get struggling() { return this.here.lost >= TIRED; }

  // Et lite pip fra skulderen, uten tekst.
  chirp() { this.call(this.game, 'hint'); }

  // Er det så skummelt at den bare skriker kort?
  get tense() {
    const { feeling } = this.game;
    return Boolean(feeling?.hunted || (feeling?.tension ?? 0) >= 0.55);
  }

  // Skjuler det av teksten som ikke er sagt ennå. Bare tall endres mens den snakker, så bildet lastes opp én gang.
  reveal(material) {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uSeen: this.seen, uSpan: this.span });
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uSeen; uniform vec2 uSpan;')
        .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
          { vec2 px = vec2(vMapUv.x * ${WIDE}.0, (1.0 - vMapUv.y) * ${TALL}.0); float row = floor((px.y - uSeen.w) / ${LINE}.0);
            float end = row < 0.5 ? uSeen.x : row < 1.5 ? uSeen.y : uSeen.z;
            if (row >= 0.0 && row < 3.0 && px.x > end && px.x > uSpan.x && px.x < uSpan.y && diffuseColor.a > 0.5) diffuseColor = vec4(${PLATE.map((c) => ((c / 255 + 0.055) / 1.055) ** 2.4).map((c) => c.toFixed(5)).join(', ')}, opacity * 0.82); }`);
    };
  }

  // Tegner bobla. Svarer nei når teksten ikke er papegøyas eller dine tanker, og da tegnes den som før.
  tell(pen, { who, text, loud = true, mates = [] }) {
    this.seen.value.set(9999, 9999, 9999, 0);
    this.lines = null;
    this.who = who;
    this.busy = 0;
    if (!who) return false;
    const lines = text.split('\n');
    const mine = who !== 'deg';
    const friend = mine && who !== 'fugl';
    pen.clearRect(0, 0, WIDE, TALL);
    pen.font = `${mine ? '' : 'italic '}700 58px ui-rounded, system-ui, sans-serif`;
    pen.textAlign = 'left';
    pen.textBaseline = 'middle';
    pen.lineJoin = 'round';
    const widths = lines.map((l) => pen.measureText(l).width);
    const squeeze = Math.min(1, 920 / Math.max(...widths));
    const wide = Math.max(...widths) * squeeze + 84;
    const tall = Math.min(TALL - 10, lines.length * LINE + 26);
    const [left, top] = [(WIDE - wide) / 2, (TALL - tall) / 2];
    this.box = [(wide / 2 / WIDE) * 1.1, (tall / 2 / TALL) * 0.275]; // halve bredden og høyden i meter, se plass.js
    pen.fillStyle = `rgba(${PLATE.join(', ')}, ${mine ? 0.82 : 0.5})`;
    pen.beginPath();
    pen.roundRect(left, top, wide, tall, mine ? 34 : tall / 2);
    pen.fill();
    if (mine) {
      pen.lineWidth = 5;
      pen.strokeStyle = COLOUR[friend ? who : 'mango'];
      pen.stroke();
      if (friend) this.tag(pen, who, left + 34, top);
    }
    pen.lineWidth = 8;
    pen.strokeStyle = 'rgba(0, 0, 0, .6)';
    pen.fillStyle = mine ? '#f6efdc' : '#cfdbe6';
    const first = TALL / 2 - (lines.length * LINE) / 2;
    lines.forEach((line, i) => {
      const [x, y] = [(WIDE - widths[i] * squeeze) / 2, first + (i + 0.5) * LINE];
      pen.save();
      pen.translate(x, y);
      pen.scale(squeeze, 1);
      pen.strokeText(line, 0, 0);
      pen.fillText(line, 0, 0);
      pen.restore();
    });
    if (!mine) return true;

    // Er det fare, eller har du nettopp hørt det samme, står alt der med en gang.
    const { game } = this;
    const danger = !this.tale && this.tense || this.mood === 'redd' || DANGER.test(text) && !this.mood;
    const again = text === this.last && this.time - this.said < 25;
    Object.assign(this, { last: text, said: this.time, spoke: this.time, spoken: 0, letters: text.replace('\n', '').length, danger });
    this.excited = text.includes('!') || danger;
    this.perch = [((left + 78) / WIDE - 0.5) * 1.1, (tall / 2 / TALL) * 0.275];
    this.chat = danger || again || !loud ? 0 : this.letters / LETTERS;
    this.busy = this.time + (danger ? GLIMPSE : Math.max(this.chat + LINGER, reading(text) - 0.6)); // før dette kommer ingen annen beskjed oppå
    if (this.chat) {
      this.lines = lines.map((line, i) => ({ start: (WIDE - widths[i] * squeeze) / 2, at: Array.from({ length: line.length + 1 }, (_, k) => pen.measureText(line.slice(0, k)).width * squeeze) }));
      this.span.value.set(left + 12, left + wide - 12);
      this.seen.value.w = first;
      this.write();
    }
    if (friend) {
      const long = voice(game, who, text, danger ? 'redd' : text.endsWith('?') ? 'undring' : text.endsWith('!') ? 'jubel' : 'hei', mates);
      if (this.chat && long) this.chat = clamp(long, this.letters / LETTERS, 2 * this.letters / LETTERS);
    } else if (danger || loud) this.call(game, danger ? 'redd' : this.chat ? text : 'hei');
    return true;
  }

  // Navnet på vennen som snakker, på kanten av bobla.
  tag(pen, who, x, y) {
    pen.save();
    pen.font = '800 34px ui-rounded, system-ui, sans-serif';
    const wide = pen.measureText(who.toUpperCase()).width + 34;
    const up = Math.max(2, y - 24);
    pen.fillStyle = COLOUR[who];
    pen.beginPath();
    pen.roundRect(x, up, wide, 42, 21);
    pen.fill();
    pen.fillStyle = '#1c1410';
    pen.fillText(who.toUpperCase(), x + 17, up + 23);
    pen.restore();
  }

  // Setter hvor langt teksten er kommet.
  write() {
    let left = this.spoken * LETTERS;
    this.lines.forEach((line, i) => {
      const n = clamp(Math.floor(left), 0, line.at.length - 1);
      this.seen.value.setComponent(i, n ? line.start + line.at[n] + 3 : 0);
      left -= line.at.length - 1;
    });
  }

  // Den prater i takt med teksten: et lite «ak» for hver stavelse, i en liten melodi som er ny hver gang, og pause mellom ordene.
  // Så kommer poenget: plystring som svinger opp etter et spørsmål, og et langt skrik etter et utrop. Er det fare, roper den to ganger.
  phrase(text, ends = true) {
    const said = [];
    const any = (list) => list[Math.floor(Math.random() * list.length)];
    let at = 0;
    const add = (name, rate, bend = 1, pause = 0.05) => {
      const [slot, long] = any(CALLS[name]);
      said.push({ from: slot * SLOT, long, at, rate, bend, last: long / (rate * (1 + bend) / 2) });
      at += said.at(-1).last + pause;
    };
    const ak = (rate) => { said.push({ from: CALLS_END + Math.floor(Math.random() * HARSH) * AK, long: 0.2, at, rate, bend: 0.94, last: 0.16 / rate }); at += BEAT; };
    // Hest og litt synkende, som en papegøye. Lyse, stigende rop høres ut som en ape i nød (Peder 31.12).
    if (text === 'redd') { ak(1); ak(1.1); add('skrik', 1.02, 0.92); return said; }
    if (text === 'hint') { ak(0.95); ak(1.05); return said; }
    if (text === 'hei') { add('skrik', 0.98, 0.94); return said; }
    const tune = any(TUNES);
    const base = (this.mood ? 0.8 : 0.7) + 0.06 * Math.random(); // er den redd, blir stemmen litt lysere
    let n = 0;
    for (const word of text.split(/\s+/)) {
      const beats = Math.max(1, (word.replace(/e\b/i, '').match(/[aeiouy]+/gi) ?? []).length);
      for (let i = 0; i < beats && n < MOST; i++, n++) {
        const rate = base * tune[n % tune.length];
        said.push({ from: CALLS_END + Math.floor(Math.random() * HARSH) * AK, long: 0.2, at, rate, bend: i === beats - 1 ? 1.12 : 0.9, last: 0.16 / rate });
        at += BEAT;
      }
      if (n < MOST) at += BREATH;
    }
    if (!ends) return said;
    at += 0.04;
    if (/\?$/.test(text)) add('floyt', 1, 1.12);
    else if (/!$/.test(text)) add('skrik', 1, 0.92);
    else if (!this.mood) said.push(...this.ditty(at));
    return said;
  }

  ditty(at = 0) {
    const key = 1.05 + 0.2 * Math.random();
    return DITTIES[Math.floor(Math.random() * DITTIES.length)].map(([tone, long, pause]) => {
      const rate = key * 2 ** (tone / 12);
      const { from, long: length } = TOOTS[long];
      const note = { from, long: length, at, rate, bend: long ? 1.06 : 1, last: length / rate };
      at += note.last + pause;
      return note;
    });
  }

  // Er det rolig og ingen har sagt noe på en stund, plystrer den litt for seg selv. Er det skummelt, begynner ventingen på nytt.
  hum(delta, threat) {
    const { game } = this;
    if (this.tense || this.tale) this.calm = CALM[0];
    if (this.out || this.tense || threat || game.under || game.note.visible || this.time - this.quiet < 12) return;
    this.calm -= delta;
    if (this.calm > 0) return;
    this.calm = CALM[0] + (CALM[1] - CALM[0]) * Math.random();
    this.quiet = this.time;
    this.sing(game, this.ditty(), SOFT);
  }

  call(game, text) {
    if (this.time - this.quiet < HUSH) return;
    this.quiet = this.time;
    this.sing(game, this.phrase(text));
  }

  // Prater lavt, uten skriket eller plystringen til slutt. Det andre du hører, viker ikke for det.
  murmur(game, text, level) {
    if (this.time - this.quiet < HUSH) return;
    this.quiet = this.time;
    this.sing(game, this.phrase(text, false), level);
  }

  // Den sier én ting om gangen. Er den midt i noe, venter det neste, men ikke lenge. Fare og det andre sier, kommer med en gang.
  holds(text, seconds, who = null) {
    if (!COMPANION || this.broken || text === this.must || DANGER.test(text) || NOT_MINE.test(text)) return false;
    if (!this.tale && (this.time >= this.busy || !(this.game.noteLeft > 0))) return false;
    if (text === this.saying && !this.tale) return true; // den sier det akkurat nå
    if (SCORE.test(text)) return true; // poengene ser du på tavla
    this.queue = [...this.queue.filter((m) => m.text !== text), { text, seconds, who, at: this.time }].slice(-QUEUE);
    return true;
  }

  // Er den ferdig med det forrige? Da kommer det neste som fortsatt er verdt å høre.
  next() {
    if (this.tale || !this.queue.length || (this.time < this.busy && this.game.noteLeft > 0)) return;
    const { text, seconds, who, at } = this.queue.shift();
    if (this.time - at < KEEPS) this.game.say(text, seconds, who);
  }

  // Rekka er ferdig.
  told() { Object.assign(this, { tale: null, mood: null }); }

  // Stopper lyden midt i. Brukes når noe skjer som er viktigere enn det den sier.
  silence() {
    const { context } = this.game;
    this.voice?.gain.setTargetAtTime(0, context.currentTime, 0.04);
    this.song = null;
  }

  sing(game, said, soft = 0) {
    const { context } = game;
    if (!game.sound || !context) return;
    const from = context.currentTime + FLIGHT * 0.6;
    load(context, VOICE).then((buffer) => {
      const { sound } = game; // kan være en ny bane siden lyden ble hentet
      if (!sound || sound.stopped || context.currentTime > from + LATE) return;
      const first = Math.max(context.currentTime, from);
      const end = Math.max(...said.map((s) => s.at + s.last));
      if (!soft) sound.give(first - context.currentTime + end, ...(sound.crowd ? [0.8, 0.6] : [])); // alt annet viker når den sier noe, men ikke når den plystrer for seg selv
      const gain = new GainNode(context, { gain: (sound.crowd ? 1.3 : 0.7 * LOUD) * (soft || 1) });
      this.voice = gain;
      // Stemmen kommer ofte, så det skarpeste dempes. I The Colosseum ligger varslene akkurat der.
      const mild = new BiquadFilterNode(context, sound.crowd ? { type: 'peaking', frequency: 4200, Q: 0.8, gain: -8 } : { type: 'highshelf', frequency: 3200, gain: -8 });
      // Stemmen kommer derfra Mango er, og litt av den kastes tilbake av rommet. Den blir ikke svakere av avstanden.
      const panner = new PannerNode(context, { panningModel: 'HRTF', rolloffFactor: 0 });
      const room = new GainNode(context, { gain: ROOM });
      gain.connect(mild).connect(panner).connect(sound.talk);
      gain.connect(room).connect(sound.klang.in);
      this.song = { said, first, end: first + end, panner };
      this.place(context);
      let left = said.length;
      for (const s of said) {
        const source = new AudioBufferSourceNode(context, { buffer, playbackRate: s.rate });
        source.playbackRate.setValueAtTime(s.rate, first + s.at);
        source.playbackRate.linearRampToValueAtTime(s.rate * s.bend, first + s.at + s.last);
        source.connect(gain);
        source.start(first + s.at, s.from, s.long);
        source.onended = () => { left--; if (!left) for (const node of [gain, room, panner]) node.disconnect(); };
      }
    }).catch(() => {});
  }

  // Lyden følger med når den flyr. Svarer hvor åpent nebbet er akkurat nå.
  place(context) {
    const { song, group } = this;
    if (!song) return 0;
    const now = context.currentTime;
    if (now > song.end) { this.song = null; return 0; }
    group.getWorldPosition(a);
    ['X', 'Y', 'Z'].forEach((axis, i) => { song.panner[`position${axis}`].value = a.getComponent(i); });
    const note = song.said.find((s) => now >= song.first + s.at && now < song.first + s.at + s.last);
    return note ? Math.sin(Math.PI * clamp((now - song.first - note.at) / note.last, 0, 1)) ** 0.5 : 0;
  }

  // Går noe galt med papegøya, forsvinner den, og teksten står der som før. Spillet skal aldri stoppe for dens skyld.
  update(delta) {
    updateTalk(delta, this.game.head);
    if (!COMPANION || this.broken) return;
    try {
      if (this.tale && !this.game.light && !this.tale.update(delta)) this.told();
      this.next();
      this.move(delta);
    } catch (error) {
      this.broken = true;
      this.lines = null;
      this.group.visible = false;
      this.seen.value.set(9999, 9999, 9999, 0);
      console.error(error);
    }
  }

  move(delta) {
    const { game, uniforms: u, group } = this;
    this.time += delta;
    this.notice();
    u.uTime.value = this.time % 1000;
    const { note, camera, head, trip } = game;
    if (game.context && !this.fetched) { this.fetched = true; for (const name of [VOICE, 'apesprak3']) load(game.context, name).catch(() => {}); } // klar før den første beskjeden
    if (this.lines) {
      this.spoken = Math.min(this.chat, this.spoken + delta);
      this.write();
    }
    if (this.caged) { this.sitIn(delta); return; }
    const cast = !game.scare && !game.quest?.finale?.alone && !(trip && trip.kind !== 'slutt' && !game.note.visible);
    const lead = this.target(note);
    const says = this.who === 'fugl' && note.visible && !this.aloft && !game.seated && game.noteLeft > FLIGHT * 0.6;
    // Mellom setningene blir den der den er, i stedet for å fly til skulderen og tilbake (Peder 31.12).
    this.stays = says ? HOVERS : Math.max(0, (this.stays ?? 0) - delta);
    const speaks = says || (this.stays > 0 && this.out > 0 && !this.aloft && !lead && !game.seated && !this.tense);
    this.out = clamp(this.out + (speaks ? delta : -delta) / FLIGHT, 0, 1);
    // På skulderen sitter den bare når du styrer deg selv, og ikke når du er gjort om til en ting.
    const rests = !trip || Boolean(trip.free);
    const film = Boolean(game.quest?.finale) && !trip?.free;
    group.visible = Boolean(this.sits) && cast && !game.quest?.chapter?.disguised && !game.quest?.chapter?.alone && (this.out > 0 || (rests && !film && !game.asleep && !game.quest?.chapter?.thing));
    if (!group.visible) return;

    // Skulderen følger kroppen, ikke blikket, så du kan snu hodet og se på den. På skjerm er hodet og kroppen det samme.
    const yaw = Math.atan2(-game.forward.x, -game.forward.z);
    const body = game.body.rotation.y;
    this.heading += wrap(body - (this.body ?? body));
    this.body = body;
    const off = wrap(yaw - this.heading);
    const moved = this.was ? this.was.distanceTo(head) / Math.max(delta, 0.001) : 0;
    (this.was ??= new THREE.Vector3()).copy(head);
    if (!game.inVR || Math.abs(off) > 1.9) this.heading = yaw;
    else this.heading += off * Math.min(1, delta * (moved > 0.4 ? 2.5 : 0.4));

    const talking = this.out > 0;
    group.scale.setScalar(SMALL + (SIZE - SMALL) * smoothstep(this.out, 0, 1));
    const parent = talking ? camera : game.scene;
    if (group.parent !== parent) parent.add(group);
    u.uFront.value = talking ? 1 : 0;
    const shoulder = a.copy(SHOULDER).applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.heading).add(head);
    const threat = this.nearest();
    const leads = this.scout(delta, talking || (threat && !this.guides) ? null : lead, shoulder);
    if (leads) group.scale.setScalar(SMALL + (LEADING - SMALL) * this.big);
    const flying = (talking && this.out < 1) || leads;
    const ahead = !threat && game.quest?.help?.ahead; // viser den vei, ser den dit du skal
    let [lookYaw, lookNod] = [0, 0];
    if (talking) {
      camera.worldToLocal(shoulder);
      const perch = b.set(this.perch[0], this.perch[1] + FEET - 0.006, 0.02).applyQuaternion(note.quaternion).add(note.position);
      const t = smoothstep(this.out, 0, 1);
      group.position.lerpVectors(shoulder, perch, t);
      group.position.y += 0.12 * Math.sin(Math.PI * t);
      group.quaternion.copy(note.quaternion);
      group.rotateY(flying ? (speaks ? 2.6 : -0.6) * (1 - t) + 0.35 : 0.35); // litt på skrå, vendt mot deg
      lookYaw = -0.2;
      lookNod = -0.08;
    } else if (leads) {
      group.position.copy(this.at);
      group.position.y += 0.05 * Math.sin(this.time * 4);
      // Er den på vei, ser den dit den flyr. Venter den på deg, ser den på deg.
      b.copy(this.going.lengthSq() > 0.6 ? this.going : head).sub(this.going.lengthSq() > 0.6 ? origin : this.at);
      group.rotation.set(0, group.rotation.y + wrap(Math.atan2(b.x, b.z) - group.rotation.y) * Math.min(1, delta * 7), 0);
    } else {
      group.position.copy(shoulder);
      group.rotation.set(0, this.heading + Math.PI + 0.25, 0);
      if (threat || ahead) {
        b.copy(threat || ahead).sub(shoulder);
        lookYaw = clamp(wrap(Math.atan2(b.x, b.z) - group.rotation.y), -1.4, 1.4);
      } else {
        this.glance.left -= delta;
        if (this.glance.left < 0) Object.assign(this.glance, { left: 1.2 + 3 * Math.random(), yaw: Math.random() < 0.35 ? 1.1 : (Math.random() - 0.5) * 1.6, nod: (Math.random() - 0.5) * 0.4, tilt: (Math.random() - 0.5) * 0.5 });
        lookYaw = this.glance.yaw;
        lookNod = this.glance.nod;
      }
    }
    if (!leads) this.hum(delta, threat);
    this.sits.visible = !flying;
    this.flies.visible = flying;
    this.air.visible = Boolean(game.under);

    const beat = game.context ? this.place(game.context) : 0;
    const scared = this.tense || (talking && this.danger) || Boolean(this.mood);
    this.fear = damp(this.fear, scared ? 1 : 0, scared ? 9 : 2, delta);
    u.uJaw.value = damp(u.uJaw.value, beat, 30, delta);
    u.uCrest.value = damp(u.uCrest.value, this.fear > 0.5 || (talking && this.excited) ? 1 : 0.15, 9, delta);
    u.uFlap.value = damp(u.uFlap.value, talking && !flying && this.excited && this.time - this.said < 1.3 ? 0.8 : 0, 10, delta);
    u.uWide.value = this.fear;
    u.uShake.value = this.fear;
    u.uHop.value = flying ? 0 : 0.018 * beat;
    const { uTurn, uGaze } = u;
    const tilt = talking ? 0.14 * Math.sin(this.time * 2.7) * (1 - this.fear) : threat || ahead ? 0 : this.glance.tilt;
    uTurn.value.set(damp(uTurn.value.x, lookYaw, 10, delta), damp(uTurn.value.y, lookNod, 10, delta), damp(uTurn.value.z, tilt, 10, delta));
    uGaze.value.set(clamp(lookYaw * 0.4, -1, 1), 0);
    this.blink -= delta;
    if (this.blink < -0.14) this.blink = 1.5 + 3 * Math.random();
    u.uBlink.value = this.blink < 0 && this.fear < 0.5 ? 1 : 0;
    this.shade(delta, talking || leads);
  }

  // Dit den skal fly nå. Viser den vei gjennom banen, blir den der foran også når den snakker, og teksten kommer der den er.
  target(note) {
    const { beckon, quest } = this.game;
    const { help, seized } = quest ?? {};
    // Vakten løper med Kiki. Mango følger med ved siden av, så du ser dem.
    const chase = !help?.lead && seized?.leads ? seized.perch(this.after ??= new THREE.Vector3()) : null;
    const way = help?.lead ?? chase;
    // Er den i nærheten, snakker den derfra så lenge du ser den, i stedet for å fly bort til deg og tilbake mellom hver setning. Ellers kommer den bort til deg.
    const near = Boolean(beckon) && beckon.distanceTo(this.game.head) < EARSHOT && !this.game.bane.wallsBetween(this.game.head.x, this.game.head.z, beckon.x, beckon.z);
    this.guides = beckon ? near : Boolean(way);
    if (this.guides && this.who === 'fugl') this.aloft = true; else if (!note.visible) this.aloft = false;
    return beckon ?? way;
  }

  // Der teksten skal stå når Mango snakker mens den flyr: [til siden, opp, hvor langt unna], målt som på en skjerm en og en halv meter fram.
  get caption() {
    if (!this.aloft || !this.away || this.who !== 'fugl') return null;
    const p = this.game.camera.worldToLocal(c.copy(this.at));
    const far = clamp(p.length(), 1.2, 5);
    if (p.z > -0.4) return [0.5 * Math.sign(p.x || 1), -0.2, 1.5]; // den er bak deg eller ved siden av
    return [clamp((p.x / -p.z) * 1.5, -0.5, 0.5), clamp((p.y / -p.z) * 1.5 - 0.15 - 0.4 / far, -0.42, 0.25), far];
  }

  // Den er der alt når du kommer, og venter.
  waitAt(at) {
    this.away = true;
    this.big = 1;
    (this.at ??= new THREE.Vector3()).copy(at);
    (this.going ??= new THREE.Vector3()).set(0, 0, 0);
  }

  // Flyr den foran deg nå? at er der den er, og big hvor langt den er kommet fra skulderen.
  scout(delta, lead, shoulder) {
    if (!lead && !this.away) return false;
    if (!this.away) { this.away = true; this.big = 0; (this.at ??= new THREE.Vector3()).copy(shoulder); (this.going ??= new THREE.Vector3()).set(0, 0, 0); this.shout = 0.6; }
    const to = lead ?? shoulder;
    const far = this.at.distanceTo(to);
    this.big = clamp(this.big + (lead ? delta : -delta) * 3, 0, 1);
    if ((!lead && far < 0.25) || (far > 14 && !lead?.stays)) { this.away = false; return false; }
    const step = Math.min(far, SPEED * delta * clamp(far / 0.8, 0.15, 1.6));
    c.copy(to).sub(this.at).multiplyScalar(far > 0.001 ? step / far : 0);
    this.at.add(c);
    this.dodge(delta, Boolean(lead));
    this.going.lerp(c.divideScalar(Math.max(delta, 0.001)), Math.min(1, delta * 6));
    if (!lead?.stays) this.shout -= delta; // den som venter, maser ikke
    if (lead && this.shout < 0) {
      this.shout = CALLING;
      if (this.time - this.quiet > 3) { this.quiet = this.time; this.sing(this.game, this.phrase('hint'), LOW); }
    }
    return true;
  }

  // Den flyr rundt deg og ikke rett over hodet ditt. På vei hjem til skulderen får den komme nær.
  dodge(delta, on) {
    this.wide = clamp((this.wide ?? 0) + (on ? 2.2 : -4) * delta, 0, CLEARS);
    const { head } = this.game;
    const [dx, dz] = [this.at.x - head.x, this.at.z - head.z];
    const far = Math.hypot(dx, dz);
    if (!on || far >= this.wide) return;
    const { x, z } = this.going;
    const side = dx * z - dz * x < 0 ? 1 : -1; // den siden den alt er på
    const [ux, uz] = far > 0.05 ? [dx / far, dz / far] : [Math.sin(this.heading), Math.cos(this.heading)];
    const slip = Math.min(1, SPEED * delta / Math.max(0.3, this.wide)); // litt rundt også, så den ikke blir hengende rett bak deg
    this.at.x = head.x + (ux * Math.cos(slip) - side * uz * Math.sin(slip)) * this.wide;
    this.at.z = head.z + (uz * Math.cos(slip) + side * ux * Math.sin(slip)) * this.wide;
  }

  // Det nærmeste som jager deg. Papegøya ser det før deg.
  nearest() {
    let best = null;
    let far = 12;
    for (const h of this.game.hunters ?? []) {
      if (h.state !== 'jager') continue;
      const d = Math.hypot(h.x - this.game.head.x, h.z - this.game.head.z);
      if (d < far) { far = d; best = h; }
    }
    return best && b.set(best.x, this.game.head.y, best.z).clone();
  }

  // Lyset der du står. Når den snakker, er den alltid lys nok til at du ser ansiktet.
  shade(delta, talking) {
    this.lit -= delta;
    if (this.lit <= 0) {
      this.lit = 0.25;
      const { figureLight, head } = this.game;
      const l = figureLight?.at(head.x, head.y, head.z, 0, 0, 0);
      const sum = [0, 1, 2].map((i) => (l ? l[i] + l[i + 3] + l[i + 6] + l[9] * [1, 0.55, 0.25][i] : 0.6));
      const most = Math.max(...sum, 0.001);
      this.glow = [clamp(most * 1.3, 0, 1.1), sum.map((c) => 0.6 + 0.4 * (c / most))];
    }
    const level = Math.max(this.glow[0], talking ? 0.8 : 0.42);
    this.uniforms.uLight.value.lerp(b.fromArray(this.glow[1]).multiplyScalar(level), Math.min(1, delta * 6));
  }
}
