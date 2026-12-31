// Håndmerker på gulvet fra vennene som ble dratt gjennom her før deg. De peker alltid dit veien går videre.
// Bo har store hender og setter oransje merker, Kiki setter rosa, og Pip er liten og setter gule. Det er langt mellom dem, så de er spor og ikke skilt.
import * as THREE from 'three';
import { CELL, cellIndex } from './bane.js';
import * as look from './flater.js';
import { picture } from './gjormehender.js';

const HANDS = {
  bo: { size: 0.4, colour: [0.95, 0.5, 0.16] },
  kiki: { size: 0.28, colour: [1, 0.36, 0.62] },
  pip: { size: 0.2, colour: [0.95, 0.85, 0.3] },
};
const APART = 7;       // ruter mellom hvert sted langs en lang vei
const LONG = 1.5;      // så langt er sporet på hvert sted, i meter
const [NEAR, SEEN] = [2.8, 0.55]; // så nær, og så rett på, må du se på dem før apen sier noe

// Et spor bortover gulvet. Fra og til er [x, z] i meter, og who er hvem som satte merkene, etter tur.
export function trail(from, to, who = ['bo', 'bo', 'bo', 'bo']) {
  const turn = Math.atan2(to[0] - from[0], from[1] - to[1]);
  return who.map((name, i) => {
    const [k, aside] = [i / (who.length - 1), i % 2 ? 0.17 : -0.17];
    return { who: name, right: aside > 0, turn: turn + (aside > 0 ? 0.25 : -0.25), at: new THREE.Vector3(from[0] + (to[0] - from[0]) * k + aside * Math.cos(turn), 0.014, from[1] + (to[1] - from[1]) * k + aside * Math.sin(turn)) };
  });
}

// Små spor langs hele veien. way er rutene, i rekkefølge.
export function along(bane, way, who = ['bo', 'kiki', 'pip'], apart = APART) {
  const marks = [];
  const base = bane.baseCells(); // ikke inne i lobbyen
  for (let i = 1; i < way.length - 2; i++) {
    const [[x, y], next] = [way[i], way[i + 1]];
    if ([way[i], next].some(([a, b]) => base.has(cellIndex(a, b)) || bane.waterAt(a, b) || bane.holeAt(a, b) || bane.cornerAt(a, b) || bane.furniture?.crowded(0.6).has(cellIndex(a, b)))) continue;
    const [a, b] = [(x + 0.5) * CELL, (y + 0.5) * CELL];
    marks.push(...trail([a, b], [a + (next[0] - x) * LONG, b + (next[1] - y) * LONG], who));
    i += apart - 1;
  }
  return marks;
}

const paint = () => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, uMap: { value: picture() } },
  vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  vertexShader: 'varying vec2 vUv; varying vec3 vC, vW; void main() { vUv = uv; vC = color; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform sampler2D uMap; varying vec2 vUv; varying vec3 vC, vW;
    ${look.FINISH}
    void main() {
      gl_FragColor = vec4(finish(vC * 0.4), 0.9 * texture2D(uMap, vUv).a * (1.0 - 0.9 * fogAmount(distance(vW, cameraPosition))));
      #include <colorspace_fragment>
    }`,
});

export class HandMarks {
  constructor(game, group, marks = []) {
    Object.assign(this, { game, said: false });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), paint());
    group.add(this.mesh);
    this.show(marks);
  }

  // Flytter merkene.
  show(marks) {
    this.marks = marks;
    this.mesh.visible = marks.length > 0;
    if (!marks.length) return;
    const [place, uv, colour, index] = [[], [], [], []];
    for (const { who, right, turn, at } of marks) {
      const { size, colour: c } = HANDS[who];
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const first = place.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const [a, b] = [(u * size) / 2, v * size * 0.55];
        place.push(at.x + a * cos + b * sin, at.y, at.z + a * sin - b * cos);
        uv.push(((right ? u : -u) + 1) / 4, (v + 1) / 2); // venstre og høyre hånd
        colour.push(...c);
      }
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
    g.setIndex(index);
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
  }

  // Den første gangen du ser dem, skjønner apen hva de er.
  update() {
    const { game } = this;
    if (this.said || !this.mesh.visible || game.trip || game.note.visible) return;
    if (!this.marks.some(({ at }) => at.distanceTo(game.head) < NEAR && at.clone().sub(game.head).normalize().dot(game.forward) > SEEN)) return;
    this.said = true;
    game.say('Their hands!\nThey went this way!', 3.5);
  }

  dispose() { this.mesh.material.uniforms.uMap.value.dispose(); this.mesh.material.dispose(); this.mesh.geometry.dispose(); this.mesh.removeFromParent(); }
}
