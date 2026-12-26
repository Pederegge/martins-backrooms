// En film du er inne i: flukten til slutt og turen i skogen i starten. Den bygges rundt hodet ditt der du er, så ingen flyttes.
// Resten av verden er skjult så lenge den varer. game.trip har kind 'slutt' under begge.
import * as THREE from 'three';

const HOLD = 1.5; // så lenge må A, X eller Enter holdes inne for å hoppe over. Et trykk mens man leker, skal ikke gjøre det

// A eller X i brillene, Enter på skjermen. Avtrekkerne og grepet brukes til å klatre, så de teller ikke.
export function padsDown(game) {
  const pads = game.inVR ? [...(game.renderer.xr.getSession()?.inputSources ?? [])].map((s) => s.gamepad).filter(Boolean) : [];
  return pads.some((p) => p.buttons[4]?.pressed) || game.keys.has('Enter');
}

// Holdes knappen inne lenge nok?
// who har game, og husker i held hvor lenge knappen har vært nede.
export function heldSkip(who, delta) {
  const down = padsDown(who.game);
  if (who.held < HOLD) who.held = down ? who.held + delta : 0;
  return who.held >= HOLD;
}

export class Film {
  constructor(game, far) {
    this.game = game;
    this.hidden = game.scene.children.filter((c) => c !== game.body && c.visible);
    for (const c of this.hidden) c.visible = false;
    this.group = new THREE.Group();
    this.group.position.copy(game.head);
    this.group.rotation.y = Math.atan2(-game.forward.x, -game.forward.z);
    game.scene.add(this.group);
    this.far = game.camera.far;
    this.sight(far);
  }

  sight(far) {
    this.game.camera.far = far;
    this.game.camera.updateProjectionMatrix();
  }

  dispose() {
    this.sight(this.far);
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.game.scene.remove(this.group);
    for (const c of this.hidden) c.visible = true;
  }
}
