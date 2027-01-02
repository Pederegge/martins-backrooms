// Neste bølge i arenaen: velg inntil tre monstre og én mutasjon. Delen tegner seg i den boksen den får, og kan settes inn hvor som helst, som minispillene.
// const next = nextWave(box, send); next.take(d) for hver melding om hvordan det står. send(slagene, mutasjonen) når valget er tatt.
import { CELL, COLUMNS, SHOWN } from '../verden/samlebok-bilder.js';
import { thing } from '../verden/tvting.js';

const NAMES = { vanlig: 'Thin one', liten: 'Creep', kryper: 'Crawler', stor: 'Big one', sag: 'Saw', spytter: 'Spitter', kriger: 'Warrior', hornet: 'Horned one', mutant: 'Mutant', sagmann: 'Sword-Saw', skjold: 'Shield', kjempe: 'Giant', vakt: 'Guard', bueskytter: 'Bone archer', pistolvakt: 'Plasma guard', rakettbamse: 'Rocket teddy', lavakaster: 'Lava thrower', ildmaker: 'Fire Maker' };
const BREEDS = [['rask', '#3f8fd0'], ['lyser', '#4aa329'], ['kjempe', '#7a4aa8'], ['gull', '#e0a010']];
const MOST = 3;
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

// Bildet av et monster, det samme som i samleboka.
export function portrait(kind) {
  const e = make('span', { className: 'face' });
  const i = SHOWN.indexOf(`monster-${kind}`);
  const rows = Math.ceil(SHOWN.length / COLUMNS);
  e.style.backgroundImage = `url(${new URL('../verden/bilder/bokbilder-22.webp', import.meta.url)})`;
  e.style.backgroundSize = `${COLUMNS * 100}% ${rows * 100}%`;
  e.style.backgroundPosition = `${(i % COLUMNS) / (COLUMNS - 1) * 100}% ${Math.floor(i / COLUMNS) / (rows - 1) * 100}%`;
  return e;
}
export const nameOf = (kind) => NAMES[kind] ?? kind;

export function nextWave(box, send, owns = () => true) {
  let [picked, breed, now, seen] = [[], null, null, ''];
  const title = make('h3');
  const about = make('p', { className: 'about' });
  about.setAttribute('role', 'status');
  const cards = make('div', { className: 'cards' });
  const breeds = make('div', { className: 'breeds' });
  const go = make('button', { type: 'button', className: 'key', onclick: () => { send(picked, breed); } });
  const beasts = Object.keys(NAMES).map((kind) => {
    const b = make('button', { type: 'button', onclick: () => { const at = picked.indexOf(kind); if (at >= 0) picked.splice(at, 1); else { if (picked.length === MOST) picked.shift(); picked.push(kind); } draw(); } }, portrait(kind), make('b', { textContent: NAMES[kind] }), make('em'));
    b.dataset.kind = kind;
    cards.append(b);
    return b;
  });
  const strains = BREEDS.map(([k, tone]) => {
    const b = make('button', { type: 'button', textContent: thing(`m_${k}`).name, onclick: () => { breed = breed === k ? null : k; draw(); } });
    b.style.setProperty('--tone', tone);
    b.dataset.strain = k;
    breeds.append(b);
    return b;
  });
  box.replaceChildren(make('div', { className: 'next' }, title, about, cards, breeds, go));

  const draw = () => {
    if (!now) return;
    const { x } = now;
    const wave = now.e + 1;
    const same = x.v && x.v.join() === picked.join() && (x.m || null) === breed;
    const late = x.s === 'pause' && !x.v;
    const look = JSON.stringify([wave, x.b, x.k, x.v, x.m, picked, breed, late && x.w, same, strains.map((b) => owns(`m_${b.dataset.strain}`))]);
    if (look === seen) return;
    seen = look;
    title.textContent = x.b ? `Wave ${wave}: boss` : `Wave ${wave}`;
    about.textContent = same ? 'They are ready behind the gate' : late ? `Choose now. ${x.w} seconds` : x.b ? 'Choose who helps the boss' : 'Choose up to three monsters';
    for (const b of beasts) {
      const lock = x.k[b.dataset.kind];
      b.disabled = lock !== 0;
      b.lastChild.textContent = lock === 1 ? `${thing(`a_${b.dataset.kind}`)?.price[0] ?? ''} stars` : lock > 1 ? `Wave ${lock}` : lock < 0 ? 'On the way' : '';
      b.setAttribute('aria-pressed', picked.includes(b.dataset.kind));
      b.style.setProperty('--tone', breed ? BREEDS.find(([k]) => k === breed)[1] : 'transparent');
    }
    for (const b of strains) { b.disabled = !owns(`m_${b.dataset.strain}`); b.setAttribute('aria-pressed', breed === b.dataset.strain); }
    go.textContent = same ? 'READY' : 'SEND THEM IN';
    go.disabled = Boolean(same) || !(picked.length || breed);
  };

  return {
    // Neste valg begynner blankt når bølgen er sluppet løs.
    take(d) { if (!d.x) return; if (now && d.e !== now.e) { picked = []; breed = null; } now = d; draw(); },
    draw() { seen = ''; draw(); },
  };
}
