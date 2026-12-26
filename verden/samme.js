// Hele turen med samme utgave av spillet. Legges det ut noe nytt mens noen spiller, skal det ikke blandes inn i det de er i gang med.
const texts = new Map();

// Innholdet i en fil slik den var første gang siden spurte etter den.
export function sameJson(url) {
  const { href } = new URL(url);
  if (!texts.has(href)) {
    const text = fetch(href).then((answer) => {
      if (!answer.ok) throw new Error(`Could not find ${href.split('/').pop()}.`);
      return answer.text();
    });
    texts.set(href, text);
    text.catch(() => texts.delete(href)); // prøves på nytt neste gang
  }
  return texts.get(href).then(JSON.parse);
}
