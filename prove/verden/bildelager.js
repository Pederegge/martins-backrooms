// Rydder bilder ut av skjermkortet når du går fra bane til bane. Uten dette ligger bildene fra alle banene du har vært på,
// der helt til du lukker spillet, og det blir over en gigabyte. Bildet selv er fortsatt hentet, så det sendes på nytt når det trengs.
import * as THREE from 'three';

// three.js lytter på hvert bilde som ligger i skjermkortet. Da vet vi hvilke det er.
const held = new Set();
const { addEventListener: listen, removeEventListener: leave } = THREE.Texture.prototype;
THREE.Texture.prototype.addEventListener = function (type, ...rest) { if (type === 'dispose') held.add(this); return listen.call(this, type, ...rest); };
THREE.Texture.prototype.removeEventListener = function (type, ...rest) { if (type === 'dispose') held.delete(this); return leave.call(this, type, ...rest); };

export class PictureStore {
  constructor(renderer) {
    this.renderer = renderer;
    this.old = new Set();
    // Det noen ber om å få klart til den nye banen, skal bli liggende.
    const { initTexture } = renderer;
    renderer.initTexture = (map) => { this.old.delete(map); initTexture.call(renderer, map); };
  }

  // Når en ny bane begynner å bygges: alt som ligger der nå, kan være gammelt.
  begin() { this.old = new Set(held); }

  // Når den nye banen er tegnet første gang: det gamle den ikke bruker, tas ut.
  tidy(scene, shared) {
    const { old } = this;
    this.old = new Set();
    const keep = (value) => { if (value?.isTexture) old.delete(value); else if (Array.isArray(value)) value.forEach(keep); };
    for (const { value } of Object.values(shared)) keep(value);
    keep([scene.background, scene.environment]);
    scene.traverse((o) => {
      for (const m of [o.material, o.customDepthMaterial, ...Object.values(o.userData)].flat()) {
        if (!m?.isMaterial) continue;
        for (const value of Object.values(m)) keep(value);
        // Uniformer lagt til i onBeforeCompile ligger bare hos tegneren.
        for (const u of Object.values({ ...this.renderer.properties.get(m).uniforms, ...m.uniforms })) keep(u?.value);
      }
    });
    for (const map of old) if (!map.isRenderTargetTexture && !map.isDepthTexture && !map.isFramebufferTexture && map.image) map.dispose();
  }
}
