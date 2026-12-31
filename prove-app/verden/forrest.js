// På skjerm ligger hendene, våpnene og måleren foran alt annet i bildet. Ellers skjærer veggen dem av når du står inntil den.
// De tegnes i den fremste delen av dybden, så de skjuler hverandre som før. I brillene er dybden ekte, og der gjøres ingenting.
const FRONT = 0.12;

// Pakker inn tegningen av alt under root, én gang per del. on sier om det gjelder akkurat nå.
export function inFront(root, game, on = () => true) {
  root.traverse((o) => {
    if (!o.isMesh || o.userData.forrest) return;
    o.userData.forrest = true;
    const { onBeforeRender: before, onAfterRender: after } = o;
    o.onBeforeRender = function (r, scene, camera, ...rest) {
      before.call(this, r, scene, camera, ...rest);
      if (!game.inVR && camera === game.camera && !game.trip && on()) r.getContext().depthRange(0, FRONT); // ikke i speil og kart
    };
    o.onAfterRender = function (r, ...rest) {
      r.getContext().depthRange(0, 1);
      after.call(this, r, ...rest);
    };
  });
}
