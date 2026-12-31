// Noe spilleren gjorde som kan telles, se teller.js. Koden som sier fra her, trenger ikke vite om noen teller. Uten et ja er det ingen som hører etter.
let hears = null;
export const listenTo = (f) => { hears = f; };
export function happened(kind, what) {
  try { hears?.(kind, what); } catch (error) { console.warn(error); } // tellingen skal aldri stoppe spillet
}
