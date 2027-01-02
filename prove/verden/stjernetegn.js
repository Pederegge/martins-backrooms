// Stjernetegnene på himmelen mens navnene går. Det er figurene han som fant på spillet, tegnet på ark før noe var laget, tegnet på nytt som stjerner og streker.
// De ligger langt inne i galaksen og tåkene, over og ved siden av navnene, og himmelen fylles med dem etter hvert (Peder 31.12.2026).
import * as THREE from 'three';

// Hver figur er en liste med streker, og hver strek er x, y, x, y. Midten er 0, og den største siden er 100.
const FIGURES = [
  [ // apen
    [-12.8, 31.1, -14.2, 40.4, -11.5, 46.4, -4.9, 50, 1.8, 49.5, 7.1, 45.7, 9.4, 39.1, 7.8, 32.4, 1.1, 29.4, -6.8, 29.1, -12.8, 31.1],
    [-13.5, 47.1, -17.5, 45.1, -18.2, 39.1, -15.5, 34.4, -13.5, 35.1],
    [8.4, 45.1, 13.1, 46.8, 15.5, 43.1, 15.5, 35.1, 12.4, 30.9, 8, 32.2],
    [-6.8, 45.3, -4.9, 44.2, -4.4, 41.8, -5.8, 39.8, -7.9, 39.8, -9.3, 41.8, -8.8, 44.2, -6.8, 45.3],
    [0.9, 45.1, 2.5, 44.1, 2.9, 41.8, 1.8, 40, -0.1, 40, -1.2, 41.8, -0.8, 44.1, 0.9, 45.1],
    [-6.2, 33.4, -3.5, 32.4, -0.9, 33.4],
    [-13.5, 27.8, -16.2, 16.5, -18.2, 1.9, -18.2, -10.1, -13.5, -13.4, -4.9, -14.1, 3.1, -11.4, 6.4, -3.5, 8.4, 11.2, 8.4, 23.1, 7.1, 27.4, -2.9, 27.8, -13.5, 27.8],
    [-12.8, 25.1, -14.8, 12.5, -14.8, -8.8, -9.5, -11.4, -0.2, -10.8, 3.8, -3.5, 5.8, 11.2, 5.1, 25.1, -12.8, 25.1],
    [-15.5, 25.1, -25.5, 19.8, -34.8, 12.5, -37.7, 8.5, -35.4, 6.9, -32.8, 9.2, -24.1, 12.5, -16.8, 15.8],
    [9.1, 25.1, 17.1, 20.5, 26.4, 12.5, 34.4, 6.5, 37.7, 1.2, 35.7, 1.9, 30.4, 5.2, 22.4, 7.2, 9.1, 13.8],
    [6.4, -6.8, 11.1, -4.8, 17.1, 2.5, 23.7, 8.5, 27.1, 17.4, 19.7, 9.8, 13.1, 5.2, 8.4, -2.1],
    [-12.8, -18.1, -18.2, -27.4, -22.8, -39.4, -28.8, -50, -24.1, -48.7, -18.8, -39.4, -12.8, -26.1, -12.8, -18.1],
    [-0.9, -18.8, 2.5, -30.1, 5.1, -42, 8.8, -47.3, 7.1, -38, 4.5, -30.1, 0.5, -19.4, -0.9, -18.8],
  ],
  [ // monster 1, det med tennene
    [-19.8, 3.6, -24.2, 5.1, -30.4, 9.8, -32.3, 20.2, -31.3, 29.8, -28.7, 39.4, -22, 46, -13.9, 49.3, -5, 50, 3.1, 47.9, 9.7, 43.1, 14.2, 34.9, 15.1, 28.3, 14.9, 15.7, 12, 3.9],
    [-27.2, 32.7, -26, 39.4, -22, 44.1, -16.1, 45.6, -12.9, 43.1, -13.1, 36.4, -15.4, 32.7, -21.3, 31.7, -27.2, 32.7],
    [-4.7, 37.1, -4.6, 43.8, -2.1, 46.3, 3.1, 45.3, 6.1, 40.8, 6.1, 34.9, 0.9, 34.6, -4.7, 37.1],
    [-28.2, 28.3, -27.2, 23.4, -23.9, 23.7, -23.3, 29.8, -21.9, 24.3, -17.1, 24.6, -16.5, 30.8, -15.1, 24.9, -10.3, 25.2, -9.7, 31.2, -8.3, 25.2, -3.5, 25.2, -3, 30.9, -1.5, 24.3, 2.7, 23.7, 3.2, 30.2, 4.7, 22.8, 10.5, 21.6, 13, 27.8, 3.2, 30.2, -9.7, 31.2, -23.3, 29.8, -28.2, 28.3],
    [-23.9, 4.7, -24.2, 11, -19.8, 11, -18.9, 4.5, -18, 11.3, -13.1, 11.6, -12.4, 3.9, -11.2, 11.9, -6.2, 12.5, -5.3, 4.8, -4.4, 13.7, 0.3, 14.5, 1.5, 6.9, 2.4, 15.4, 6.8, 16, 7.7, 10.1, 8.9, 16.6, 11.8, 17.2, 11.8, 12.5, 1.5, 6.9, -12.4, 3.9, -23.9, 4.7],
    [-24.2, -0.5, -26, -15.3, -26.4, -31.5, -22, -44.8, -16.8, -49, -8.7, -50, 0.9, -45.6, 7.5, -33, 11.5, -18.2, 12.7, -2, 12, 3.9],
    [-29, 0.7, -33.8, -2, -37.5, -12.3, -40.5, -24.2, -43.4, -33.8, -45.2, -38.2, -43.4, -38.6, -39.7, -35.2, -37.8, -33.8, -39, -31.5, -37.5, -25.6, -31.6, -15.3, -29.4, -6.4, -29, 0.7],
    [24.1, 2, 23, -12.3, 27.5, -24.2, 33.4, -36, 37.8, -43.4, 41.5, -44.8, 44.5, -48.5, 45.2, -45.6, 43, -41.9, 37.8, -28.6, 33.4, -13.8, 28.2, -3.5, 24.1, 2],
  ],
  [ // monster 2, med tentakkel til hals og sag
    [-16.8, 30, -19, 23.2, -19.3, 15.7, -16.8, 12.7, -10, 12.7, -7, 17.2, -6.7, 23.2, -9.3, 30.8, -16.8, 30],
    [-16.8, 15.7, -16, 25.5, -13, 28.1, -9.7, 25.5, -8.8, 17.2],
    [-16.8, 30, -15.3, 38.3, -10, 45, -2.5, 48.8, 5.8, 50, 13.3, 47.3, 18.6, 40.5, 19.3, 35.3, 15.5, 26.3, 8, 17.2, 5.8, 9.7, 8, 3],
    [-9.3, 30.8, -5.5, 36.8, 0.5, 40.5, 5, 40.1, 1.3, 32.3, -5.5, 21, -9.3, 9.7, -9.7, 5.2],
    [-9.7, 5.2, -17.5, 5.2, -22.8, 0.7, -26.5, -9.8, -29.5, -21.9, -32.3, -33.9, -34.1, -39.1, -30.3, -37.6, -28.8, -30.9, -25.8, -21.9, -22, -12.8, -14.5, -6.1, -11.5, -18.8, -15.3, -33.9, -15.3, -41.4, -8.5, -43.2, 3.5, -43.2, 11, -40.6, 12.5, -32.4, 11, -18.8, 11.8, -9.8, 15.5, -17.3, 20.8, -24.9, 23.8, -33.9],
    [8, 3, 15.5, 3.7, 19.3, -0.8, 24.6, -11.3, 28.3, -20.3, 29.1, -30.9, 28.2, -36.3],
    [-9.7, 5.2, -7, -3.1, -2.5, 0.7, 2.8, -4.6, 8, 3],
    [32.2, -42.9, 34.1, -45.4, 31, -46, 30.9, -49.1, 28.1, -47.7, 26, -50, 24.8, -47.1, 21.7, -47.5, 22.7, -44.6, 20.1, -42.9, 22.7, -41.2, 21.7, -38.3, 24.8, -38.6, 26, -35.8, 28.1, -38.1, 30.9, -36.6, 31, -39.7, 34.1, -40.4, 32.2, -42.9],
  ],
  [ // monster 3
    [-10.6, 45, -5.3, 45.9, -0.3, 45, 0.7, 41, -4, 38.7, -8.6, 38.6, -10.9, 41, -10.6, 45],
    [-8.2, 44, -7.6, 42.3, -8.2, 40.2, -8.9, 42.3, -8.2, 44],
    [-3.9, 44.7, -3.1, 42.7, -3.9, 40.4, -4.6, 42.7, -3.9, 44.7],
    [-8.6, 38.6, -8.6, 31.7, -7.3, 27, -3.3, 25, 0.7, 27, 0.9, 34.3, 0.7, 41],
    [-8.6, 35.7, -6.9, 30.6, -5, 35.4, -3.3, 30.6, -1.3, 35.9, -0.3, 31.4, 0.9, 35],
    [1.3, 33, 4, 37.6, 10.6, 43.6, 21, 50, 19.3, 43.6, 13.3, 37, 7.3, 30.3, 4.2, 27, 1.3, 29.7],
    [4.2, 27, 9.3, 29.7, 17.3, 29.7, 26.6, 27, 33.2, 28, 36.5, 31.7, 38.8, 37.3, 38.2, 29, 34.5, 23, 29.2, 19.3, 21.2, 19.7, 13.3, 21.7, 6.9, 18.4],
    [6.1, 14.4, 9.3, 13.1, 15.9, 9.8, 21.2, 11.8, 27.9, 11.8, 26.6, 7.1, 18.6, 2.5, 13.3, 4.4, 11.3, 8.4, 6, 9.4],
    [1.3, 29.7, 5.3, 25, 6.9, 18.4, 5.6, 5.1, 4.6, -4.8, 3.3, -14.8, 5.3, -25.4, 8, -36.1, 7.7, -43.8, -1.3, -47.3, -11.3, -50, -22.6, -46, -19.9, -30.7, -13.3, -12.2, -9.3, 7.8, -7.3, 25.7],
    [-8.6, 7.1, -15.3, 2.7, -22.6, 5.8, -30.5, 13.1, -35.9, 22.4, -39.8, 24.4, -36.5, 18.4, -34.5, 5.1, -29.2, -3.5, -19.9, -9.2, -12, -8.8, -4.6, -3.5, 0, 5.1],
    [-8.6, 9.1, -12, 7.8, -13.9, 15.7, -12, 19.7, -8, 21.3, -8.6, 9.1],
    [-13.3, -9.2, -21.2, -10.8, -25.2, -20.1, -24.3, -27.8, -21.2, -20.8, -15.9, -16.1, -13.3, -9.2],
    [5.6, 4.4, 12, -1.5, 23.9, -3.5, 30.5, -14.8, 39.8, -27.4, 33.2, -26.8, 26.6, -22.1, 21.2, -15.5, 13.9, -14.5],
    [4.6, -5.5, 13.3, -13.5, 19.9, -21.4, 25.2, -36.1, 28.2, -46],
  ],
  [ // det med sverd til armer
    [-13, 35.3, -13.9, 35.3, -14.6, 43.2, -12.6, 47.8, -10, 50, -6.4, 49.1, -3.8, 44.5, -3.5, 39.9, -5.4, 35.3],
    [-11.5, 46.3, -9.8, 45.1, -9.4, 42.5, -10.6, 40.3, -12.5, 40.3, -13.7, 42.5, -13.3, 45.1, -11.5, 46.3],
    [-6.6, 46.9, -5, 45.7, -4.6, 43.2, -5.7, 41.1, -7.4, 41.1, -8.5, 43.2, -8.1, 45.7, -6.6, 46.9],
    [-13, 39, -12.1, 36.6, -11, 38.7, -10, 36.6, -8.9, 38.7, -8, 36.9, -7, 39],
    [-13, 35.3, -15.2, 28.1, -21.1, 18.2, -24.4, 9.1, -27, -0.1, -28.3, -4.7, -24.4, -5.6, -19.6, -7.3, -18.8, 1.2, -16.5, 11.7, -13.5, 20.2, -13.9, 9.1, -12.6, -4.1, -10, -13.5, -11.7, -25.1, -10.6, -40.2, -11.9, -44.1, -10, -46.1, -8.7, -50, -6.7, -46.7, -3.8, -48.7, -4.1, -44.8, -5.6, -41.5, -6.7, -27.7, -5.1, -11.9, -3.4, -10, 2.5, -19.8, 4.5, -31.6, 4.9, -40.8, 4.5, -44.1, 6.4, -43.2, 7.7, -46.1, 9.7, -43.2, 12.3, -44.1, 12.3, -41.5, 10.1, -39.5, 9.7, -27.7, 6.4, -14.6, 2.5, -4.1, 3.1, 6.4, 1.2, 14.3, -3.4, 24.1],
    [-5.4, 35.3, 1.2, 28.7, 9.7, 22.2, 16.9, 13, 20.9, 5.8],
    [-3.4, 24.1, 3.8, 18.2, 7.7, 10.4, 11.7, 1.2, 14.3, -0.8, 16.3, 2.5],
    [22.2, 6.2, 21.5, 3.1, 16.9, 0.5, 15, -4.1, 16.7, 1.4, 19.6, 4.9, 22.2, 6.2],
    [21.1, 2.8, 27.4, -4.1, 33.3, -10.6, 32.7, -15.2, 30.1, -14.6, 24.8, -8.7, 18, 0.1],
    [-31.6, -8, -27.7, -9.3, -22.4, -10, -18.2, -11, -23.1, -13.3, -28.3, -11.3, -31.6, -8],
    [-29, -11.9, -31, -19.8, -33.3, -29.7, -31.4, -36.6, -29, -31.6, -25.7, -22.4, -23.1, -13.3],
  ],
  [ // den muterte apen
    [-12.9, 23.9, -14.7, 32.2, -13.6, 40.9, -8.2, 46.3, 0.5, 47.8, 6, 43, 7.5, 34.3, 4.9, 28.9, 3.4, 27.4],
    [-13.6, 38.7, -19, 39.8, -20.5, 45.2, -16.8, 48.5, -12.5, 46.3, -11.8, 43],
    [2.1, 46.3, 3.8, 49.6, 8.2, 50, 11, 46.3, 9.2, 42, 6.4, 40.9],
    [-6.6, 43.5, -9.2, 39.1, -11.8, 34.8],
    [-1, 41.3, 0.9, 40.2, 0.9, 38, -1, 37, -2.9, 38, -2.9, 40.2, -1, 41.3],
    [-11, 32.6, -9.2, 29.6, -7.1, 32.2, -5.3, 30, -3.8, 34.3, -2.3, 30, -0.1, 32.2, 1.6, 30, 3.8, 33.9],
    [-12.9, 23.9, -21.2, 18, -27.7, 6.1, -32.1, -9.1, -34.2, -20, -31, -22.6, -26.6, -15.7, -22.7, 1.7, -20.1, 12.6, -15.8, 13.7, -13.2, 6.1, -14.7, -11.3, -17.9, -24.3, -21.2, -39.6, -19, -48.7, -13.6, -50, -10.3, -39.6, -9.2, -22.2, -3.8, -15.2, -0.1, -16.1, 0.5, -30.9, 1.6, -43.9, 6, -48.3, 12.5, -45, 15.8, -35.2, 15.1, -15.7, 12.5, -2.6, 9.2, 12.6, 11.4, 19.1, 14.7, 15.9, 17.9, 1.7, 24.5, -11.7, 28.8, -7, 27.7, 3.9, 23.4, 19.1, 15.8, 26.1, 3.4, 27.4],
    [-8.2, 17.4, 0.5, 16.5, 6.6, 6.1, 6, -4.8, 0.5, -10.2, -6, -9.1, -10.3, -0.4, -10.8, 9.3, -8.2, 17.4],
    [12.9, -5.9, 20.1, -4.8, 29.9, -0.9, 34.2, 8.3, 31, 12, 27.7, 8.3, 29.9, 5, 31.6, 7.8],
  ],
];
const FIRST = 2.2;        // sekunder etter at navnene begynner
const EVERY = 3.8;        // sekunder mellom dem
const [DRAWS, STAYS, FADES] = [2.4, 14, 2]; // sekunder den tegner seg på, sekunder den er framme i alt, og sekunder den blir borte på
const FAR = 820;          // meter. Det er så langt at de står stille på himmelen
// Faste steder på himmelen, sidelengs og oppover i radianer. De til venstre er inne i galaksen, de til høyre i den blå tåka.
const SPOTS = [[0.95, 0.1], [0.72, 0.2], [0.5, 0.07], [0.28, 0.21], [0.05, 0.25], [-0.18, 0.2], [-0.42, 0.12], [-0.64, 0.22], [-0.9, 0.12]];
const [CLOSE, WIDEST, EARTH] = [0.2, 0.62, 0.22]; // så langt fra kursen må de minst og kan de høyst være, og så langt fra jorda
const WIDE = 0.2;         // så stor er den største siden, i radianer
const MANY = 4;           // så mange lyser samtidig
const DIM = 0.62;         // de er en del av himmelen, og navnene skal synes best
const APART = 7;          // så langt er det minst mellom to stjerner i samme tegn

const material = () => new THREE.ShaderMaterial({
  uniforms: { uAge: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'attribute vec3 kind; uniform float uAge; varying vec2 vUv; varying vec3 vKind; void main() { vUv = uv; vKind = kind; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float uAge; varying vec2 vUv; varying vec3 vKind;
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      vec3 c;
      if (vKind.x < 0.5) { // en strek: vUv.x er når den er tegnet
        float on = smoothstep(0.0, 0.02, uAge / ${DRAWS.toFixed(1)} - vUv.x);
        c = vec3(0.36, 0.66, 1.0) * on * (0.85 * exp(-p.y * p.y * 14.0) + 0.16 * (1.0 - abs(p.y)));
      } else { // en stjerne med fire tagger. Den blinker til når streken når fram
        float t = uAge - vKind.y * ${DRAWS.toFixed(1)}, r = length(p);
        float on = smoothstep(0.0, 0.12, t) * (1.0 + 1.6 * exp(-max(t, 0.0) * 5.0)) * (0.86 + 0.14 * sin(uAge * 3.0 + vKind.z * 40.0));
        float tags = exp(-abs(p.x) * 22.0) * max(1.0 - abs(p.y), 0.0) + exp(-abs(p.y) * 22.0) * max(1.0 - abs(p.x), 0.0);
        c = on * (vec3(1.0, 0.94, 0.72) * (exp(-r * r * 60.0) * 1.6 + tags * tags * 0.8) + vec3(0.4, 0.66, 1.0) * 0.35 * pow(max(1.0 - r, 0.0), 2.5));
      }
      gl_FragColor = vec4(c * ${DIM} * (1.0 - smoothstep(${(STAYS - FADES).toFixed(1)}, ${STAYS.toFixed(1)}, uAge)), 1.0);
      #include <colorspace_fragment>
    }`,
});

// Alle strekene og stjernene i ett tegn, i samme tegnekall.
function figure(lines) {
  const [position, uv, kind, index] = [[], [], [], []];
  const quad = (corners, us, k) => {
    const n = position.length / 3;
    for (const [x, y] of corners) position.push(x, y, 0);
    uv.push(...us);
    for (let i = 0; i < 4; i++) kind.push(...k);
    index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  };
  const steps = lines.map((s) => { let long = 0; for (let i = 2; i < s.length; i += 2) long += Math.hypot(s[i] - s[i - 2], s[i + 1] - s[i - 1]); return long; });
  const all = steps.reduce((a, b) => a + b, 0);
  const lit = [];
  const star = (x, y, when) => {
    if (lit.some(([a, b]) => Math.hypot(a - x, b - y) < APART)) return;
    lit.push([x, y]);
    const seed = Math.abs(Math.sin(x * 12.99 + y * 78.23) * 437.58) % 1;
    const r = 2.6 + 2.2 * seed * seed;
    quad([[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]], [0, 0, 1, 0, 0, 1, 1, 1], [1, when, seed]);
  };
  let gone = 0;
  for (const s of lines) {
    star(s[0], s[1], gone / all);
    for (let i = 2; i < s.length; i += 2) {
      const [x, y, u, v] = s.slice(i - 2, i + 2);
      const long = Math.hypot(u - x, v - y);
      const [a, b] = [(v - y) / long * 0.55, (x - u) / long * 0.55];
      const [from, to] = [gone / all, (gone += long) / all];
      quad([[x - a, y - b], [x + a, y + b], [u - a, v - b], [u + a, v + b]], [from, 0, from, 1, to, 0, to, 1], [0, 0, 0]);
      star(u, v, to);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 3));
  return g.setIndex(index);
}

const [NONE, UP] = [new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];

export class Figures {
  constructor(flight) {
    Object.assign(this, { flight, time: 0, next: 0, up: [], idle: Array.from({ length: MANY }, material), taken: [] });
  }

  // earth er retningen til jorda, [sidelengs, oppover].
  update(delta, earth) {
    this.earth = earth;
    this.time += delta;
    if (this.next < FIGURES.length && this.time > FIRST + this.next * EVERY && this.idle.length && this.light(this.next)) this.next++;
    for (const mesh of [...this.up]) {
      const { uAge } = mesh.material.uniforms;
      uAge.value += delta;
      if (uAge.value > STAYS) this.away(mesh);
    }
  }

  // Den står der på himmelen etterpå, også når du svinger.
  light(i) {
    const { flight, earth } = this;
    // Det ledige stedet som er nærmest kursen, uten å være bak navnene eller jorda.
    const spot = SPOTS.filter((s) => { const off = Math.abs(s[0] - flight.yaw); return off > CLOSE && off < WIDEST && !this.up.some((m) => m.spot === s) && Math.hypot(s[0] - earth[0], s[1] - earth[1]) > EARTH; })
      .sort((a, b) => this.taken.indexOf(a) - this.taken.indexOf(b) || Math.abs(a[0] - flight.yaw) - Math.abs(b[0] - flight.yaw))[0];
    if (!spot) return false;
    this.taken = [...this.taken.filter((s) => s !== spot), spot];
    const mesh = new THREE.Mesh(figure(FIGURES[i]), this.idle.pop());
    mesh.material.uniforms.uAge.value = 0;
    mesh.spot = spot;
    flight.heading(...spot, mesh.position).multiplyScalar(FAR);
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(NONE, mesh.position, UP));
    mesh.scale.setScalar(FAR * WIDE / 100);
    mesh.renderOrder = -4;
    mesh.frustumCulled = false;
    flight.away.add(mesh);
    this.up.push(mesh);
    return true;
  }

  away(mesh) {
    this.up.splice(this.up.indexOf(mesh), 1);
    this.idle.push(mesh.material);
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }

  dispose() {
    for (const mesh of [...this.up]) this.away(mesh);
    for (const m of this.idle) m.dispose();
  }
}
