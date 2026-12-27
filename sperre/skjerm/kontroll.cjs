// En håndkontroll som ikke finnes: siden tror det er en Xbox-kontroller, og prøven styrer den med PAD.axes og PAD.down. PAD.on kobler den til.
exports.fakePad = () => {
  window.PAD = { axes: [0, 0, 0, 0], down: {} };
  const real = navigator.getGamepads.bind(navigator);
  navigator.getGamepads = () => {
    if (!PAD.on) return real();
    const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: Boolean(PAD.down[i]), touched: Boolean(PAD.down[i]), value: PAD.down[i] ? 1 : 0 }));
    return [{ id: 'Xbox Wireless Controller (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: performance.now(), axes: PAD.axes, buttons, vibrationActuator: { playEffect: async () => 'complete' } }];
  };
};
