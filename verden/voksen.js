// Spørsmålet som skal holde små barn unna det en voksen må si ja til: et gangestykke med tre svar.
export function grownUpSum() {
  const [a, b] = [6 + Math.floor(Math.random() * 4), 6 + Math.floor(Math.random() * 4)];
  const wrong = [a * b - a, a * b + b + 1];
  const answers = [a * b, ...wrong].map((n) => [Math.random(), n]).sort((p, q) => p[0] - q[0]).map(([, n]) => n);
  return { a, b, right: a * b, answers };
}
