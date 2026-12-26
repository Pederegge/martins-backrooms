// En film du er inne i: flukten til slutt og turen i skogen i starten. Den bygges rundt hodet ditt der du er, så ingen flyttes.
// Resten av verden er skjult så lenge den varer. game.trip har kind 'slutt' under begge.
import * as THREE from 'three';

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
