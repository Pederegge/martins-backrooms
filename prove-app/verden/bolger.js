// Bølgene og skummet, som biter flere materialer kan bruke. De samme bølgene regnes ut her og i skjermkortet, så det som flyter, ligger riktig.
// SWELL  er for vertex shaderen: swellAt() flytter et punkt på flaten, og sier hvor bratt det er og hvor mye bølgen folder seg.
// WATER  er for fragment shaderen, etter DUSTY: ripples() er krusningene, lace() er skumnettet, og seaColour() er ferdig vann.
import { picture } from './ruinlys.js';

// Retning (x, z), lengde i meter, høyde i full storm, og fart.
export const WAVES = [[0.12, 0.99, 130, 4, 9], [0.25, 0.97, 46, 2.3, 6.4], [-0.62, 0.78, 27, 1.25, 5.2], [0.86, 0.5, 15, 0.55, 4.0], [-0.95, 0.3, 8.3, 0.24, 3.0]];
const PINCH = 0.8;      // hvor mye vannet trekkes inn mot toppen (Gerstner). Over 1 går flaten gjennom seg selv
export const LONG = 100; // den lengste bølgen er selve havet som løfter seg. Den har sin egen demping rundt båten, for den går i den takten man blir sjøsyk av

const foam = { value: null };
export const FOAM = { uFoam: foam };
export async function loadFoam(renderer = null) { foam.value ??= await picture('skum', { colour: false, along: 6, renderer }); }

const out = { h: 0, x: 0, z: 0 };
// Punktet (x, z) på stille vann er her når bølgene er med. calm er dempingen av den lengste bølgen og av de andre. some er hvor mange av dem, regnet fra den lengste.
function move(x, z, time, [heave, calm], some) {
  out.h = out.x = out.z = 0;
  for (let i = 0; i < some; i++) {
    const [a, b, long, high, speed] = WAVES[i];
    const f = (a * x + b * z - speed * time) * (6.2832 / long);
    const s = 0.5 + 0.5 * Math.sin(f);
    const lift = high * (long > LONG ? heave : calm);
    out.h += lift * (2 * s * s - 0.75);
    out.x += lift * PINCH * a * Math.cos(f);
    out.z += lift * PINCH * b * Math.cos(f);
  }
  return out;
}

// Høyden på vannet rett over (x, z). Vannet er flyttet sidelengs, så vi leter oss fram til det punktet som havnet her.
export function swellHeight(x, z, time, calm, wild, some = WAVES.length) {
  let [px, pz] = [x, z];
  for (let i = 0; i < 2; i++) { const m = move(px, pz, time, calm, some); px = x - m.x * wild; pz = z - m.z * wild; }
  return move(px, pz, time, calm, some).h * wild;
}

export const SWELL = /* glsl */`
  struct Swell { vec3 move; vec2 slope; float fold, trail, crest; };
  // p er stedet på stille vann, calm er dempingen rundt båten av den lengste bølgen og av de andre, away er avstanden til deg, og wild er hvor vilt havet er.
  Swell swellAt(vec2 p, float time, vec2 calm, float away, float wild) {
    Swell o = Swell(vec3(0.0), vec2(0.0), 0.0, 0.0, 0.0);
    ${WAVES.map(([a, b, long, high, speed]) => {
    const k = 6.2832 / long;
    return `{
      const vec2 way = vec2(${a.toFixed(3)}, ${b.toFixed(3)});
      float f = (dot(way, p) - ${speed.toFixed(2)} * time) * ${k.toFixed(5)}, si = sin(f), co = cos(f), s = 0.5 + 0.5 * si;
      float fine = 1.0 - smoothstep(${(long * 2.6).toFixed(1)}, ${(long * 6).toFixed(1)}, away);
      float lift = ${high.toFixed(3)} * wild * fine * ${long > LONG ? 'calm.x' : 'calm.y'};
      o.move += vec3(way.x * ${PINCH.toFixed(2)} * co, 2.0 * s * s - 0.75, way.y * ${PINCH.toFixed(2)} * co) * lift;
      o.slope += way * lift * 2.0 * s * co * ${k.toFixed(5)};
      o.fold += lift * ${(PINCH * k).toFixed(5)} * si;
      o.trail += lift * ${(PINCH * k).toFixed(5)} * sin(f + 0.75);
      o.crest += ${high.toFixed(3)} * wild * fine * (2.0 * s * s - 0.75) * ${long > LONG ? '0.4' : '1.0'};
    }`; }).join('\n')}
    return o;
  }`;

export const WATER = /* glsl */`
  uniform sampler2D uFoam;
  // Hellingen på krusningene ved q (i meter). De små toner ut på avstand, så det ikke flimrer.
  vec2 ripples(vec2 q, float d) {
    vec2 a = texture2D(uFoam, q * 0.052 + uTime * vec2(0.006, -0.034)).gb - 0.5, b = texture2D(uFoam, q.yx * vec2(-0.19, 0.19) + uTime * vec2(0.05, 0.022)).gb - 0.5;
    return a * 1.5 / (1.0 + d * 0.006) + b.yx * vec2(-1.0, 1.0) * 0.8 / (1.0 + d * 0.05);
  }
  // Skumnettet. cover går fra 0 (ingenting) til 1 (tett).
  float lace(vec2 q, float cover) {
    float big = texture2D(uFoam, q * 0.047).r, small = texture2D(uFoam, q * 0.17 + 0.37).r;
    float net = big * 0.62 + small * 0.5;
    return smoothstep(1.02 - cover, 1.34 - cover * 1.05, net + 0.25 * cover);
  }
  // n er flaten, v er mot øyet, foam er skummet, og thin er hvor mye lys som går gjennom vannet (øverst i bølgene).
  vec3 seaColour(vec3 n, vec3 v, float foam, float thin) {
    float f = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
    vec3 r = reflect(-v, n); r.y = abs(r.y) + 0.02;
    vec3 light = uSoft + uSunny * 0.35 + uBolt * vec3(0.5, 0.6, 0.66);
    vec3 way = normalize(vec3(uWay.x, 0.15, uWay.z));
    float through = pow(max(dot(-v, way), 0.0), 2.0);
    vec3 c = light * vec3(0.022, 0.062, 0.07);
    c += (light * 0.55 + uSunny * through * 0.5 + uBolt * vec3(0.35, 0.5, 0.5)) * vec3(0.05, 0.34, 0.29) * thin;
    c = mix(c, airAt(normalize(r)), min(f, 0.9));
    float glint = max(dot(normalize(r), uWay), 0.0);
    c += uSunny * (pow(glint, 180.0) * 2.2 + pow(glint, 24.0) * 0.22);
    vec3 white = light * (0.72 + 0.3 * n.y) + uSunny * 0.4 * max(dot(n, uWay), 0.0);
    return mix(c, white * vec3(0.9, 1.0, 1.02), foam);
  }`;
