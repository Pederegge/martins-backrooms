// Når noen logger inn på nye briller, kommer det de har samlet, inn i nettleserens lager mens spillet står på.
// Den som holder på en kopi av noe derfra, sier fra med onFresh, og leser på nytt når freshen kalles.
const listeners = [];
export const onFresh = (f) => { listeners.push(f); };
export const freshen = () => { for (const f of listeners) f(); };
