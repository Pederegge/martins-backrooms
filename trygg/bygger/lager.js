// Husker rommene i nettleseren på denne maskinen.
import { Bane, example } from '../verden/bane.js';

const KEY = 'martins-backrooms.rom';
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.rooms?.length) return saved;
  } catch { /* begynn på nytt */ }
  const id = newId();
  return { current: id, rooms: [{ id, data: example().toJSON() }] };
}

const store = read();

// Gir false hvis nettleseren ikke får lagret.
function write() {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

export const list = () => store.rooms.map((r) => ({ id: r.id, name: r.data.name, current: r.id === store.current }));

export function open(id = store.current) {
  const room = store.rooms.find((r) => r.id === id) ?? store.rooms[0];
  store.current = room.id;
  write();
  return Bane.from(room.data);
}

export function save(bane) {
  store.rooms.find((r) => r.id === store.current).data = bane.toJSON();
  return write();
}

export function add(bane) {
  const id = newId();
  store.rooms.unshift({ id, data: bane.toJSON() });
  store.current = id;
  write();
  return open(id);
}

// Legger til et ferdig rom første gang siden åpnes etter at det kom. Sletter Martin det, kommer det ikke tilbake.
export function addOnce(key, bane) {
  if (store.given?.includes(key)) return null;
  store.given = [...(store.given ?? []), key];
  return add(bane);
}

export function remove(id) {
  store.rooms = store.rooms.filter((r) => r.id !== id);
  if (!store.rooms.length) add(new Bane());
  if (store.current === id) store.current = store.rooms[0].id;
  write();
}
