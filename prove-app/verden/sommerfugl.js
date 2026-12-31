// Den lyseblå sommerfuglen som viser vei i jungelen i starten, for da har du ikke møtt Mango ennå.
// Den flyr til game.beckon, akkurat som Mango gjør ellers, og er borte når det ikke er noe å vise. Den lyser i samme blå farge som merkene på veien.
import * as THREE from 'three';

const [BIG, FAST, SHOWS] = [0.17, 3.2, 2.5];  // meter ut på vingen, hvor fort den svinger seg bort til stedet, og hvor fort den vokser fram
const [TAIL, EVERY] = [14, 0.07];             // prikkene den drysser etter seg, og sekundene mellom dem
const { damp } = THREE.MathUtils;
const FROM = 1.1;                             // så langt foran deg dukker den opp

export class Butterfly {
  constructor(game) {
    Object.assign(this, { game, time: 0, much: 0, next: 0, dust: [], n: 0 });
    this.group = new THREE.Group();
    // To vinger, hver med en stor del foran og en mindre bak. uv.x er hvor langt ute du er.
    const [points, out] = [[], []];
    for (const s of [-1, 1]) for (const [x, z] of [[0, 0.1], [0.75, 0.85], [1, 0.3], [0, 0.1], [1, 0.3], [0, -0.1], [0, -0.05], [0.8, 0.05], [0.62, -0.7]]) { points.push(s * x, 0, z); out.push(x, 0); }
    const wings = new THREE.BufferGeometry();
    wings.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    wings.setAttribute('uv', new THREE.Float32BufferAttribute(out, 2));
    this.look = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } }, side: THREE.DoubleSide,
      vertexShader: `uniform float uTime; varying float vOut; void main() {
        vOut = uv.x; vec3 p = position; float flap = 0.25 + 0.95 * sin(uTime * 15.0);
        p.y = abs(p.x) * sin(flap); p.x *= cos(flap);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying float vOut; void main() {
        vec3 c = mix(vec3(0.75, 0.97, 1.0), vec3(0.07, 0.55, 1.0), smoothstep(0.0, 0.6, vOut));
        gl_FragColor = vec4(mix(c, vec3(0.0, 0.1, 0.4), smoothstep(0.82, 1.0, vOut)), 1.0);
        #include <colorspace_fragment>
      }`,
    });
    this.wings = new THREE.Mesh(wings, this.look);
    this.group.add(this.wings);
    this.trail = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.022, 0), new THREE.MeshBasicMaterial({ color: '#8fdcff', fog: false }), TAIL);
    this.trail.frustumCulled = this.wings.frustumCulled = false;
    this.group.visible = this.trail.visible = false;
    game.scene.add(this.group, this.trail);
  }

  update(delta) {
    const { game, group, trail, dust } = this;
    const to = game.mate?.caged && !game.trip ? game.beckon : null;
    this.time += delta;
    if (to && this.much === 0) { // den kommer fra der du ser, så du rekker å følge den med øynene
      const { head, forward } = game;
      const far = Math.hypot(forward.x, forward.z) || 1;
      group.position.set(head.x + (FROM * forward.x) / far, head.y - 0.1, head.z + (FROM * forward.z) / far);
    }
    this.much = Math.max(0, Math.min(1, this.much + (to ? delta : -delta) * SHOWS));
    group.visible = this.much > 0;
    if (to) {
      const { x, z } = group.position;
      group.position.set(damp(x, to.x, FAST, delta), damp(group.position.y, to.y + 0.09 * Math.sin(this.time * 5), FAST, delta), damp(z, to.z, FAST, delta));
      const [dx, dz] = [group.position.x - x, group.position.z - z];
      const way = Math.hypot(dx, dz) > 0.6 * delta ? Math.atan2(dx, dz) : group.rotation.y + 0.8 * delta; // framme svirrer den rundt seg selv
      const off = way - group.rotation.y;
      group.rotation.set(-0.5, group.rotation.y + Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, delta * 8), 0, 'YXZ');
    }
    group.scale.setScalar(Math.max(0.001, BIG * this.much));
    this.look.uniforms.uTime.value = this.time;
    if (to && this.time > this.next) { this.next = this.time + EVERY; dust[this.n++ % TAIL] = { at: group.position.clone(), born: this.time }; }
    const m = this.m ??= new THREE.Matrix4();
    let any = false;
    for (let i = 0; i < TAIL; i++) {
      const d = dust[i];
      const left = d ? Math.max(0, 1 - (this.time - d.born) / (TAIL * EVERY)) : 0;
      any ||= left > 0;
      m.makeScale(left, left, left);
      if (d) m.setPosition(d.at.x, d.at.y - 0.25 * (1 - left), d.at.z);
      trail.setMatrixAt(i, m);
    }
    trail.visible = any;
    trail.instanceMatrix.needsUpdate = true;
  }

  dispose() { for (const m of [this.wings, this.trail]) { m.geometry.dispose(); m.material.dispose(); } this.group.removeFromParent(); this.trail.removeFromParent(); }
}
