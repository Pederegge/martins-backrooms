// Bildene inne i portalene: et bilde fra stedet hver av dem leder til, tatt i spillet av verktoy/portalbilder.cjs.
// Bildet ligger på et gulv og en vegg et stykke bak portalen. Derfor flytter det seg når du flytter hodet, og øynene ser hvert sitt, som gjennom et vindu.
//
// Et nytt bilde av et sted: node verden/verktoy/portalbilder.cjs <sted>
import * as THREE from 'three';
import { card } from './metall.js';

const here = (path) => new URL(path, import.meta.url).href;

// file er nummeret på bildet. high er hvor høyt over gulvet det er tatt, deep hvor langt det er til det som er bakerst, og roof hvor høyt det er under taket, alt i meter.
export const PLACES = {
  'martins-kart': { file: 4, high: 0.9, deep: 6.2, roof: 3.7 },
  jungel: { file: 3, high: 15, deep: 20 },
  gladiator: { file: 2, high: 0.9, deep: 14 },
  duell: { file: 3, high: 0.9, deep: 10 },
  monsteret: { file: 3, high: 0.9, deep: 7, roof: 2.7 },
  kokos: { file: 1, high: 0.9, deep: 9 },
  ting: { file: 2, high: 0.9, deep: 8, roof: 2.7 },
  uendelig: { file: 1, high: 0.9, deep: 8, roof: 2.7 },
  overlev: { file: 1, high: 0.9, deep: 12 },
  bossjakt: { file: 2, high: 0.9, deep: 14 },
  sandbox: { file: 1, high: 0.9, deep: 10 },
  havet: { file: 1, high: 2, deep: 12 },
  bum: { file: 1, high: 0.9, deep: 14 },
  ruinbyen: { file: 1, high: 0.9, deep: 16 },
  kopiene: { file: 1, high: 0.9, deep: 8, roof: 4.1 },
  romskip: { file: 1, high: 0.9, deep: 9, roof: 4.1 },
  arena: { file: 2, high: 0.9, deep: 14 },
  tretopp: { file: 1, high: 0.9, deep: 12 },
  klosser: { file: 2, high: 0.9, deep: 14 },
  lava: { file: 1, high: 0.9, deep: 14 },
  kjokken: { file: 4, high: 0.9, deep: 12 },
  takene: { file: 2, high: 0.9, deep: 16 },
  maane: { file: 2, high: 0.9, deep: 16 },
};
export const nameOf = (key) => `portal-${key}-${PLACES[key].file}`;

// Hvor mye av stedet som er med: så langt ut til siden, ned og opp per meter innover.
export const VIEW = { side: 0.62, down: 0.42, up: 0.7 };
export const [WIDE, HIGH] = [704, 640]; // punkter
const FROM = [0.9, 2.5];     // bildet stemmer helt når øynene er så høyt over gulvet og så langt foran portalen
const [GAP, MOST] = [4, 24]; // punkter mellom bildene, og hvor mange steder ett sett kan ha

// Ett sett bilder til portalene på en bane. keys er stedene de leder til.
export class Pictures {
  constructor(keys) {
    this.keys = [...new Set(keys)].filter((key) => PLACES[key]).slice(0, MOST);
    const many = Math.max(1, this.keys.length);
    const across = Math.ceil(Math.sqrt(many));
    const down = Math.ceil(many / across);
    const canvas = Object.assign(document.createElement('canvas'), { width: across * WIDE, height: down * HIGH });
    this.map = new THREE.CanvasTexture(canvas);
    Object.assign(this.map, { colorSpace: THREE.SRGBColorSpace, anisotropy: 4, flipY: false });
    const spots = Array.from({ length: many }, (_, i) => new THREE.Vector4((i % across) / across, Math.floor(i / across) / down, 1 / across, 1 / down));
    const rooms = Array.from({ length: many }, (_, i) => { const { high = 1, deep = 9, roof = 99 } = PLACES[this.keys[i]] ?? {}; return new THREE.Vector3(high, deep, roof); });
    this.uniforms = { uPictures: { value: this.map }, uSpots: { value: spots }, uRooms: { value: rooms }, uShown: { value: 0 }, uEdge: { value: new THREE.Vector2(GAP / WIDE, GAP / HIGH) } };
    this.ready = this.keys.length ? this.load(canvas, across) : Promise.resolve();
  }

  // Bildene hentes sammen og sendes til skjermkortet én gang. Til da er det bare virvelen.
  async load(canvas, across) {
    const pen = canvas.getContext('2d');
    await Promise.all(this.keys.map(async (key, i) => {
      const image = new Image();
      image.src = here(`./bilder/${nameOf(key)}.webp`);
      await image.decode();
      pen.drawImage(image, (i % across) * WIDE, Math.floor(i / across) * HIGH, WIDE, HIGH);
    })).catch((error) => { console.warn('portalbilde', error); this.failed = true; });
    if (this.failed || this.gone) return;
    this.map.needsUpdate = true;
    card.renderer?.initTexture(this.map);
    this.uniforms.uShown.value = 1;
  }

  // Tallet som følger hver portal: hvilket bilde den har, og noe tilfeldig mellom 0 og 1. Uten bilde er det bare det tilfeldige.
  // Det må være litt over et helt tall. Skjermkortet runder av, og på et helt tall ble annenhver prikk tatt fra feil bilde, så portalen ble grynete.
  seed(key, chance) { return this.keys.indexOf(key) + 1 + Math.min(0.99, Math.max(0.01, chance)); }

  dispose() { this.gone = true; this.map.dispose(); }
}

// Regner ut hva du ser av stedet. p er der du ser på portalen, og eye er øyet, og stand der du har stått en stund. Alle er i meter fra midt under portalen: til høyre, opp og mot deg.
export const PICTURE = /* glsl */`
  uniform sampler2D uPictures; uniform vec4 uSpots[SPOTS]; uniform vec3 uRooms[SPOTS]; uniform vec2 uEdge; uniform float uShown;
  vec3 placeBehind(int i, vec3 p, vec3 eye, vec3 stand, vec2 stir) {
    vec4 spot = uSpots[i]; vec3 room = uRooms[i];
    const vec3 from = vec3(0.0, ${FROM[0].toFixed(2)}, ${FROM[1].toFixed(2)});
    // Der du står, flytter bare litt på bildet, ellers så du forbi kanten av det fra siden. Det du gjør med hodet, og avstanden mellom øynene, teller nesten fullt.
    vec3 calm = vec3(0.4 * stand.x / (1.0 + abs(stand.x)), mix(from.y, clamp(stand.y, 0.3, 1.8), 0.3), clamp(stand.z, 2.0, 3.2));
    eye = calm + clamp(eye - stand, -0.7, 0.7) * 0.8;
    vec3 way = p - eye;
    way.z = min(way.z, -0.05);
    float low = from.y - room.x;
    float far = (-room.y - p.z) / way.z;
    if (way.y < 0.0) far = min(far, max(0.0, (low - p.y) / way.y));
    else if (way.y > 0.0) far = min(far, max(0.0, (low + room.z - p.y) / way.y));
    vec3 q = p + way * far - from;
    vec2 at = q.xy / max(-q.z, 0.2) + stir;
    vec2 uv = vec2(at.x / ${(2 * VIEW.side).toFixed(3)} + 0.5, (${VIEW.up.toFixed(3)} - at.y) / ${(VIEW.up + VIEW.down).toFixed(3)});
    vec2 over = max(abs(uv - 0.5) - 0.5, 0.0);
    uv = clamp(uv, uEdge, 1.0 - uEdge);
    return texture2D(uPictures, spot.xy + uv * spot.zw).rgb * exp(-6.0 * (over.x + over.y));
  }`;
