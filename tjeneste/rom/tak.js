// Hvor mye en time i et rom med n spillere koster, regnet i timer i et rom med åtte. Rommet koster 0,0056 dollar i timen uansett, og hver spiller som rører seg og prater litt, 0,0004.
export const weightOf = (n) => 0.635 + 0.0457 * Math.max(1, n);

// Gratisutgaven av Cloudflare tar 13 000 GB-sekunder og 100 000 forespørsler i døgnet, for alle rommene til sammen (sjekket 29.12.2026). Er de brukt opp, stopper også rommene med kode til kl. 00 UTC.
// En time i et rom er 460,8 GB-sekunder, og en som rører seg hele tiden, er høyst 1800 forespørsler. Den som prater hele tiden, er 3000 til, så vi regner med 2700 for hver. Svarer med hvor stor del av døgnet dette er.
export const dayShare = ({ rooms, players }) => Math.max((rooms * 460.8) / 13000, (players * 2700) / 100000);
export const LEFT = 0.6; // er så mye brukt, slipper ingen nye inn på de åpne stedene, så det er noe igjen til vennene
