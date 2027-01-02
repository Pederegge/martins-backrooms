// Lysbåndet rundt sanden i Gladiator, og skiltet som viser hvem som sendte det neste monsteret. Romvesenene ser på, så det er deres skjerm.
// Båndet står foran brystningen på alle åtte sider, så du kan lese hvordan det går uansett hvor du ser. Alt er ett mesh og ett tegnekall.
// Se gunst.js for stemningen og entre.js for skiltet.
import * as THREE from 'three';
import * as style from './tavlestil.js';
import { join, shared, FINISH } from './flater.js';

const EIGHTH = Math.PI / 4;
const [WIDE, HIGH, LOW] = [9.3, 0.73, 2.68]; // skjermen på hver side, i meter, og hvor høyt over sanden den begynner
const OUT = 0.66;                 // så langt foran brystningen står den
const [W, H] = [2048, 160];       // punktene i bildet på båndet
// Fire tavler i stedet for et bånd hele veien rundt. Sett false her, så er båndet tilbake.
export const BOARDS = false;
const SIGN = { wide: 8.4, high: 2.1, w: 1024, h: 256, y: 4.78 }; // skiltet, og høyden til midten av det
const BAR = { x: 752, y: 110, w: 560, h: 32 };                    // måleren i båndet, i punkter
export const GIFT = 65;           // så godt likt må du være før de kaster ned noe
const PARTS = { screen: 0, frame: 1, sign: 2, edge: 3, iron: 1.25 };
// Stemningen fra 0 til 100: hva den heter, og fargen på den.
const DARED = [['CALM', '#6fd0e8'], ['HOT', '#ffb02e'], ['WILD', '#ff5a3a']]; // samme ord og farger som i appen, se DARES i tv/spill.js
export const MOODS = [[0, 'BORED', '#6fa8ff'], [25, 'WATCHING', '#7de6ff'], [50, 'EXCITED', '#ffc93c'], [78, 'CRAZY', '#ff7a3c']];
export const moodOf = (heat) => MOODS.findLast(([from]) => heat >= from);
const BOO = '#ff5a5a';
const TEAM = ['#ffb45c', '#ff8fc8', '#7dffb8', '#b69cff', '#8fd0ff', '#ffe27a'];

const place = new THREE.Matrix4(), to = new THREE.Vector3();

const tagged = (g, part) => Object.assign(g, { part });

export class LightBand {
  // middle er midten av arenaen, og flat og slant er hvor langt det er fra den til de rette og de skrå sidene.
  constructor(group, { middle, flat, slant }) {
    Object.assign(this, { group, middle, flat, slant, seen: '', heat: 0, open: 0, wants: 0 });
    const list = [];
    const slab = (w, h, d, x, y, z, part) => tagged(new THREE.BoxGeometry(w, h, d).translate(x, y, z), part);
    for (let k = 0; k < 8; k++) {
      if (BOARDS && k % 2) continue; // fire tavler, og åpent foran masken og kolossene på de skrå sidene
      const far = (k % 2 ? slant : flat) - OUT;
      const wide = k % 2 ? 13.6 : BOARDS ? 8.9 : 9.5;
      const screen = new THREE.PlaneGeometry(wide, HIGH);
      const { uv } = screen.attributes;
      for (let i = 0; i < uv.count; i++) uv.setX(i, 0.5 + (uv.getX(i) - 0.5) * wide / WIDE); // de skrå sidene er lengre, og der er det bare lys ytterst
      const parts = [tagged(screen, PARTS.screen), slab(wide + 0.1, 0.05, 0.1, 0, HIGH / 2 + 0.025, -0.02, PARTS.frame), slab(wide + 0.1, 0.07, 0.12, 0, -HIGH / 2 - 0.035, -0.02, PARTS.frame)];
      for (const x of [-wide / 2 - 0.02, wide / 2 + 0.02]) parts.push(slab(0.09, HIGH + 0.2, 0.14, x, 0, -0.02, PARTS.frame));
      if (BOARDS) { // tung ramme av jern med bolter, så tavla hører til muren
        for (const s of [-1, 1]) parts.push(slab(wide + 0.5, 0.16, 0.2, 0, s * (HIGH / 2 + 0.15), -0.06, PARTS.iron), slab(0.24, HIGH + 0.56, 0.24, s * (wide / 2 + 0.17), 0, -0.06, PARTS.iron));
        for (const s of [-1, 1]) for (const t of [-1, 1]) parts.push(slab(0.13, 0.13, 0.08, s * (wide / 2 + 0.17), t * (HIGH / 2 + 0.15), 0.08, PARTS.iron));
      }
      place.makeRotationY(k * EIGHTH + Math.PI).setPosition(middle + far * Math.sin(k * EIGHTH), LOW + HIGH / 2, middle + far * Math.cos(k * EIGHTH));
      for (const g of parts) list.push(g.applyMatrix4(place));
    }
    const { wide, high } = SIGN;
    list.push(tagged(new THREE.PlaneGeometry(wide, high), PARTS.sign));
    for (const s of [-1, 1]) list.push(slab(wide + 0.24, 0.09, 0.14, 0, s * (high / 2 + 0.045), -0.02, PARTS.edge), slab(0.12, high + 0.34, 0.2, s * (wide / 2 + 0.06), 0, -0.02, PARTS.edge));
    const [band, sign] = [[W, H], [SIGN.w, SIGN.h]].map(([w, h]) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      return { map, pen: canvas.getContext('2d') };
    });
    Object.assign(this, { band, sign });
    const u = this.uniforms = {
      ...shared, uBand: { value: band.map }, uSignMap: { value: sign.map }, uHeat: { value: 0 }, uTone: { value: new THREE.Color('#7de6ff') }, uSignTone: { value: new THREE.Color(style.SUN) },
      uWord: { value: 0 }, uNews: { value: 0 }, uOpen: { value: 0 }, uPlace: { value: new THREE.Matrix4() }, uLit: { value: 0 },
    };
    const parts = list.flatMap((g) => Array(g.attributes.position.count).fill(g.part));
    const form = join(list);
    form.setAttribute('part', new THREE.Float32BufferAttribute(parts, 1));
    this.mesh = new THREE.Mesh(form, new THREE.ShaderMaterial({ uniforms: u,
      vertexShader: /* glsl */`
        attribute float part; uniform mat4 uPlace; uniform float uOpen;
        varying vec2 vUv; varying vec3 vWorld, vN; varying float vPart;
        void main() {
          vUv = uv; vPart = part; vec3 p = position, n = normal;
          if (part > 1.5) { // skiltet folder seg ut fra midten: først en strek, så hele høyden
            p.x *= smoothstep(0.0, 0.55, uOpen); p.y *= max(0.03, smoothstep(0.45, 1.0, uOpen));
            p = (uPlace * vec4(p, 1.0)).xyz; n = mat3(uPlace) * n;
          }
          vWorld = p; vN = n;
          gl_Position = part > 1.5 && uOpen <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uBand, uSignMap; uniform vec3 uTone, uSignTone; uniform float uHeat, uWord, uNews, uOpen, uLit;
        varying vec2 vUv; varying vec3 vWorld, vN; varying float vPart;
        ${FINISH}
        void main() {
          float d = distance(vWorld, cameraPosition);
          vec3 c;
          if (vPart > 0.5 && vPart < 1.5 || vPart > 2.5) { // rammen: mørkt metall med en lyslist
            if (vPart > 1.1 && vPart < 1.5) c = vec3(0.06, 0.05, 0.043) * (0.45 + 0.75 * smoothstep(-0.2, 0.9, vN.y)) * (0.7 + 0.5 * step(0.5, fract(vWorld.y * 3.0))); else {
            vec3 tone = vPart > 2.0 ? uSignTone : uTone;
            float side = smoothstep(0.3, 0.7, vN.y), front = 1.0 - abs(vN.y);
            c = vec3(0.03, 0.036, 0.042) * (0.5 + 0.8 * side) + tone * front * smoothstep(0.22, 0.08, abs(vUv.y - 0.5)) * 0.55 * uLit;
            }
          } else if (vPart > 1.5) {
            c = texture2D(uSignMap, vUv).rgb * (1.0 + 0.9 * (1.0 - smoothstep(0.7, 1.0, uOpen)));
          } else {
            vec2 dots = vUv * vec2(${W / 4}.0, ${H / 4}.0);
            float close = smoothstep(7.0, 3.0, d);        // hver pære synes når du står inntil
            vec2 cell = abs(fract(dots) - 0.5);
            float lamp = mix(1.0, 1.25 * smoothstep(0.5, 0.28, max(cell.x, cell.y)), close);
            c = vec3(0.003, 0.008, 0.013) + uTone * 0.006;
            if (vUv.x > 0.0 && vUv.x < 1.0) {
              vec3 ink = texture2D(uBand, vUv).rgb;
              // Måleren over hvor godt publikum liker det. Tjue ruter, fra kaldt til varmt.
              vec2 b = (vUv * vec2(${W}.0, ${H}.0) - vec2(${BAR.x}.0, ${H - BAR.y - BAR.h}.0)) / vec2(${BAR.w}.0, ${BAR.h}.0);
              if (uWord < 0.5 && b.x > 0.0 && b.x < 1.0 && b.y > 0.0 && b.y < 1.0) {
                float at = (floor(b.x * 20.0) + 0.5) / 20.0, gap = step(0.12, fract(b.x * 20.0));
                vec3 hue = at < 0.45 ? mix(vec3(0.1, 0.3, 1.0), vec3(0.15, 0.85, 1.0), at / 0.45) : at < 0.72 ? mix(vec3(0.15, 0.85, 1.0), vec3(1.0, 0.62, 0.08), (at - 0.45) / 0.27) : mix(vec3(1.0, 0.62, 0.08), vec3(1.0, 0.16, 0.04), (at - 0.72) / 0.28);
                ink = hue * gap * mix(0.07, 0.95, step(at, uHeat + 0.02));
              }
              c += ink * lamp * (1.0 + 0.7 * uNews);
            } else { // piler som vandrer innover mot skjermen, saktere enn ett blink i sekundet
              float x = abs(vUv.x - 0.5) - 0.5, wave = 0.5 + 0.5 * sin((x * 60.0 - abs(vUv.y - 0.5) * 3.0) + uTime * 1.6);
              c += uTone * smoothstep(0.72, 0.95, wave) * smoothstep(0.24, 0.02, x) * 0.4 * lamp;
            }
            c *= uLit;
          }
          c = mix(c, uFogColour * 0.05, 0.5 * fogAmount(d)); // lyset går lenger gjennom røyken enn steinen gjør
          gl_FragColor = vec4(finish(c), 1.0);
          #include <colorspace_fragment>
        }` }));
    this.mesh.frustumCulled = false; // den står rundt deg hele veien
    group.add(this.mesh);
  }

  // Setter skiltet på brystningen der du ser det rett bak (x, z), eller over en dør. Svarer med stedet.
  raise(head, { x, z, y = SIGN.y }) {
    const { middle, flat, slant } = this;
    to.set(x - head.x, 0, z - head.z);
    if (to.lengthSq() < 0.01) to.set(0, 0, -1);
    to.normalize();
    // Så langt er det langs siktelinjen til den nærmeste av de åtte sidene.
    let [near, side] = [Infinity, 0];
    for (let k = 0; k < 8; k++) {
      const [s, c] = [Math.sin(k * EIGHTH), Math.cos(k * EIGHTH)];
      const speed = to.x * s + to.z * c;
      if (speed < 1e-3) continue;
      const far = ((k % 2 ? slant : flat) - OUT - (head.x - middle) * s - (head.z - middle) * c) / speed;
      if (far < near) [near, side] = [far, k];
    }
    const at = { x: head.x + to.x * near, z: head.z + to.z * near };
    // Det holdes unna hjørnene, så det ikke stikker inn i den neste siden.
    const [s, c] = [Math.sin(side * EIGHTH), Math.cos(side * EIGHTH)];
    const [far, room] = [(side % 2 ? slant : flat) - OUT, side % 2 ? 2.6 : 0.6];
    const along = THREE.MathUtils.clamp((at.x - middle) * c - (at.z - middle) * s, -room, room);
    this.uniforms.uPlace.value.makeRotationY(side * EIGHTH + Math.PI).setPosition(middle + far * s + along * c, y, middle + far * c - along * s);
    return this.uniforms.uPlace.value;
  }

  // Det som står på skiltet: hvem som sendte det, og hva det er.
  announce(top, below, tone = style.SUN) {
    const { pen, map } = this.sign;
    pen.clearRect(0, 0, SIGN.w, SIGN.h);
    style.backdrop(pen, SIGN.w, SIGN.h, tone);
    style.headline(pen, top, SIGN.w / 2, below ? 98 : 128, 128, tone, { room: 960 });
    if (below) style.write(pen, below, SIGN.w / 2, 204, 62, style.PALE, { align: 'center', weight: 900, room: 940 });
    this.uniforms.uSignTone.value.set(tone);
    map.needsUpdate = true;
  }

  // now er { lives, team: [falt?], wave, left, heat, boo, words, tone, pot, bet, gift }. words står midt på båndet så lenge det er noe der.
  show(now) {
    const { lives, team, wave, left, heat, boo, words = null, tone = null, pot = null, bet = 0, gift = false } = now;
    const [, name, colour] = boo ? [0, 'BOOING', BOO] : moodOf(heat);
    this.heat = heat;
    this.colour = colour;
    const seen = JSON.stringify([lives, team, wave, left, name, words, tone, pot, bet, gift]);
    if (seen === this.seen) return;
    this.seen = seen;
    const { pen, map } = this.band;
    pen.clearRect(0, 0, W, H);
    pen.fillStyle = '#000';
    pen.fillRect(0, 0, W, H);
    // Livene.
    const few = lives <= 1;
    if (lives > 6) { heart(pen, 66, 80, 48, BOO); style.write(pen, `x${lives}`, 126, 84, 96, style.PALE, { weight: 900 }); }
    else for (let i = 0; i < lives; i++) heart(pen, 58 + i * 66, 80, 34, few ? '#ff3030' : BOO);
    // Hvordan det går med laget ditt.
    team.forEach((down, i) => { if (i < 4) face(pen, 446 + i * 104 - (team.length > 2 ? 40 : 0), 82, 42, down ? null : TEAM[i % TEAM.length]); });
    // Stemningen, eller det som nettopp skjedde.
    if (words) style.write(pen, words, W / 2, 84, 120, tone ?? colour, { align: 'center', weight: 900, room: 690 });
    else {
      alien(pen, 678, 80, 58, colour, boo ? -1 : heat / 50 - 1);
      style.write(pen, name, W / 2, 52, 88, colour, { align: 'center', weight: 900, room: 540 });
      parcel(pen, BAR.x + BAR.w * GIFT / 100, BAR.y - 16, 38, gift ? style.SUN : '#4b5a63');
    }
    // Bølgen, hvor mange som er igjen, og potten når det er en Produsent med.
    const right = pot === null ? 0 : 250;
    style.write(pen, `WAVE ${wave || 1}`, 1420, left === null ? 84 : 46, left === null ? 96 : 66, style.SOFT, { weight: 900, room: 330 });
    if (left !== null) style.write(pen, left === 1 ? 'LAST ONE' : `${left} LEFT`, 1420, 116, 80, style.PALE, { weight: 900, room: 330 });
    if (right) {
      const [name, tone] = DARED[bet - 1] ?? ['POT', style.SUN]; // hvor mye Produsenten tror du tåler, og poengene som står på spill
      style.write(pen, name, 2010, 46, 62, tone, { align: 'right', weight: 900, room: 250 });
      style.write(pen, String(pot), 2010, 116, 80, style.PALE, { align: 'right', weight: 900, room: 250 });
    }
    if (words && words !== this.said) this.uniforms.uNews.value = 1;
    this.said = words;
    this.uniforms.uWord.value = words ? 1 : 0;
    map.needsUpdate = true;
  }

  update(delta, on = true) {
    const { uHeat, uTone, uNews, uOpen, uLit } = this.uniforms;
    const near = (a, b, speed) => a + (b - a) * (1 - Math.exp(-delta * speed));
    uHeat.value = near(uHeat.value, this.heat / 100, 4);
    if (this.colour) uTone.value.lerp(tint.set(this.colour), 1 - Math.exp(-delta * 3));
    uNews.value = Math.max(0, uNews.value - delta * 1.6);
    uLit.value = near(uLit.value, on ? 1 : 0.12, 2.5);
    uOpen.value = THREE.MathUtils.clamp(uOpen.value + (this.wants ? delta / 0.5 : -delta / 0.35), 0, 1);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    for (const { map } of [this.band, this.sign]) map.dispose();
  }
}
const tint = new THREE.Color();

// --- Tegnene på båndet. De er enkle og tykke, så de kan leses fra den andre siden av sanden ---

function heart(pen, x, y, r, colour) {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.moveTo(x, y + r);
  pen.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.75, y - r * 1.35, x, y - r * 0.45);
  pen.bezierCurveTo(x + r * 0.75, y - r * 1.35, x + r * 1.7, y - r * 0.2, x, y + r);
  pen.fill();
}

const dot = (pen, x, y, r, colour, tall = 1) => { pen.fillStyle = colour; pen.beginPath(); pen.ellipse(x, y, r, r * tall, 0, 0, Math.PI * 2); pen.fill(); };

// Et apeansikt. Uten farge ligger den nede.
function face(pen, x, y, r, colour) {
  const fur = colour ?? '#46525a';
  for (const s of [-1, 1]) dot(pen, x + s * r * 0.98, y - r * 0.05, r * 0.36, fur);
  dot(pen, x, y, r, fur);
  dot(pen, x, y + r * 0.34, r * 0.62, '#10161a', 0.78);
  if (colour) {
    for (const s of [-1, 1]) dot(pen, x + s * r * 0.36, y - r * 0.26, r * 0.2, '#10161a', 1.25);
    dot(pen, x, y + r * 0.34, r * 0.5, colour, 0.68);
    return;
  }
  Object.assign(pen, { strokeStyle: BOO, lineWidth: r * 0.3, lineCap: 'round' });
  pen.beginPath();
  for (const s of [-1, 1]) { pen.moveTo(x - s * r * 0.8, y - r * 0.8); pen.lineTo(x + s * r * 0.8, y + r * 0.8); }
  pen.stroke();
}

// Et romvesen som ser på. glad går fra -1 til 1.
function alien(pen, x, y, r, colour, glad) {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.moveTo(x, y + r);
  pen.bezierCurveTo(x - r * 1.35, y + r * 0.1, x - r * 1.1, y - r * 1.1, x, y - r);
  pen.bezierCurveTo(x + r * 1.1, y - r * 1.1, x + r * 1.35, y + r * 0.1, x, y + r);
  pen.fill();
  for (const s of [-1, 1]) {
    pen.save();
    pen.translate(x + s * r * 0.42, y - r * 0.12);
    pen.rotate(s * (glad < -0.6 ? -0.5 : 0.5));
    dot(pen, 0, 0, r * 0.2, '#0a1014', glad > 0.5 ? 1.9 : 1.4);
    pen.restore();
  }
  Object.assign(pen, { strokeStyle: '#0a1014', fillStyle: '#0a1014', lineWidth: r * 0.13, lineCap: 'round' });
  pen.beginPath();
  if (glad > 0.5) { pen.arc(x, y + r * 0.42, r * 0.26, 0, Math.PI); pen.fill(); }
  else { pen.moveTo(x - r * 0.24, y + r * 0.52); pen.quadraticCurveTo(x, y + r * (0.52 + 0.36 * glad), x + r * 0.24, y + r * 0.52); pen.stroke(); }
}

// Gaven de kaster når du er godt nok likt.
function parcel(pen, x, y, r, colour) {
  pen.fillStyle = colour;
  pen.fillRect(x - r * 0.42, y - r * 0.2, r * 0.84, r * 0.62);
  pen.fillRect(x - r * 0.5, y - r * 0.42, r, r * 0.26);
  pen.fillStyle = '#000';
  pen.fillRect(x - r * 0.08, y - r * 0.42, r * 0.16, r * 0.84);
  Object.assign(pen, { strokeStyle: colour, lineWidth: r * 0.13 });
  pen.beginPath();
  for (const s of [-1, 1]) pen.ellipse(x + s * r * 0.2, y - r * 0.55, r * 0.2, r * 0.13, 0, 0, Math.PI * 2);
  pen.stroke();
}
