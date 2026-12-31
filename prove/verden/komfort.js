// Når du flyttes uten å dra deg fram selv, blir det mørkt helt ytterst i synsfeltet. Da blir man mindre kvalm i brillene.
// Drar du deg fram med armene, skjer det ingenting, for da kjenner kroppen at den beveger seg. Står COMFORT på det høyeste, kommer det litt da også.
// Farten måles på stuegulvet, så alt som flytter deg er med av seg selv: stråler, strømmer, plater, båter og fall.
import * as THREE from 'three';

const [INNER, OUTER] = [0.4, 1.75]; // hvor langt ut ringen begynner og slutter, i radianer fra midten av bildet
const MOST = 0.8;
const FELT = [0.8, 8, 0.9]; // farten, i meter i sekundet, der det begynner og der det er sterkest, og hvor sterkt det blir
const SEAT = 0.5;            // så mye av det når du sitter i en båt eller et skip. Den står stille rundt deg, og det hjelper mer enn mørke kanter
const ARMS = [1.2, 4, 0.6]; // det samme når det er armene dine som drar, med mest komfort
const TURNS = [0.3, 2, 0.8]; // og når noe annet enn hodet snur deg, i radianer i sekundet
const EXTRA = 1.3;           // så mye mer med mest komfort
const [LEAP, SNAP] = [0.7, 0.2]; // flyttes eller snus du mer enn dette i ett bilde, er det et klipp og ikke fart

const smooth = THREE.MathUtils.smoothstep;
const [now, before] = [new THREE.Vector3(), new THREE.Vector3()];

export class Comfort {
  constructor(camera) {
    // En krage rundt øynene. Midten er åpen, så brillene slipper å tegne noe over det du ser på.
    const g = new THREE.BufferGeometry();
    const [round, rings] = [40, 7];
    const at = [];
    const out = [];
    const index = [];
    for (let r = 0; r <= rings; r++) {
      for (let i = 0; i <= round; i++) {
        const [a, w] = [INNER + ((OUTER - INNER) * r) / rings, (i / round) * Math.PI * 2];
        at.push(Math.sin(a) * Math.cos(w), Math.sin(a) * Math.sin(w), -Math.cos(a));
        out.push(a);
        if (r < rings && i < round) { const k = r * (round + 1) + i; index.push(k, k + 1, k + round + 1, k + 1, k + round + 2, k + round + 1); }
      }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('away', new THREE.Float32BufferAttribute(out, 1));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uMuch: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'attribute float away; varying float vAway; void main() { vAway = away; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uMuch; varying float vAway; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, min(0.95, ${MOST} * uMuch) * smoothstep(1.0 - 0.55 * uMuch, 1.25 - 0.5 * uMuch, vAway)); }`,
    }));
    this.mesh.renderOrder = 890;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    camera.add(this.mesh);
  }

  // Hvor fort spillet flytter og snur deg, uten det du gjør med hodet selv. Svarer med hvor mørkt det skal bli.
  feel(delta, { body, camera, arms, slings, trip, stuck, byStick, rushing, heave }, extra) {
    body.updateMatrixWorld();
    const { matrixWorld: here } = body;
    const turn = body.rotation.y;
    const was = this.was;
    this.was = { matrix: (was?.matrix ?? new THREE.Matrix4()), turn };
    let much = 0;
    if (was && delta > 0) {
      const far = now.copy(camera.position).applyMatrix4(here).distanceTo(before.copy(camera.position).applyMatrix4(was.matrix));
      const spun = Math.abs(Math.atan2(Math.sin(turn - was.turn), Math.cos(turn - was.turn)));
      const mine = !trip && !stuck && !byStick && !slings?.held && !arms.flung && !rushing && !heave?.on;
      const [from, to, most] = mine ? ARMS : FELT;
      if (far < LEAP && (!mine || extra)) much = most * (trip?.kind === 'slutt' ? SEAT : 1) * smooth(far / delta, from, to);
      if (spun < SNAP) much = Math.max(much, TURNS[2] * smooth(spun / delta, TURNS[0], TURNS[1]));
    }
    this.was.matrix.copy(here);
    return much;
  }

  // told er hvor mørkt spillet selv ber om, fra 0 til 1. level er 0 for av, 1 for vanlig og 2 for mest.
  update(delta, game, told, level) {
    if (!level) this.was = null;
    const much = level ? Math.min(level > 1 ? 1.15 : 1, Math.max(told, this.feel(delta, game, level > 1)) * (level > 1 ? EXTRA : 1)) : 0;
    const { uMuch } = this.mesh.material.uniforms;
    uMuch.value += (much - uMuch.value) * Math.min(1, delta * (much > uMuch.value ? 7 : 3));
    this.mesh.visible = uMuch.value > 0.03;
  }
}
