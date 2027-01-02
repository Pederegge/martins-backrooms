// Hva fiendene heter når spillet skal si hvem som tok deg. De samme navnene står i samleboka, se FOES i samlebok-liste.js. Bossene har title i bosser.js.
const NAMES = {
  vanlig: 'The thin one', liten: 'The creep', stor: 'The big one', sag: 'The saw', kriger: 'The warrior', skjold: 'The shield', kryper: 'The crawler', hornet: 'The horned one',
  spytter: 'The spitter', kjempe: 'The giant', vakt: 'The guard', bueskytter: 'The bone archer', pistolvakt: 'The plasma guard', rakettbamse: 'The rocket teddy', lavakaster: 'The lava thrower', ildmaker: 'The Fire Maker', mutant: 'The mutant', sagmann: 'Sword-Saw', miniboss: 'The gunner', aal: 'The eel', romvesen: 'An alien',
};
export const nameFor = (monster) => monster?.kind?.title ?? NAMES[monster?.name] ?? 'It';
