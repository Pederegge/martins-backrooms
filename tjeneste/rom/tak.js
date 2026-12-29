// Hvor mye en time i et rom med n spillere koster, regnet i timer i et rom med åtte. Rommet koster 0,0056 dollar i timen uansett, og hver spiller som rører seg og prater litt, 0,0004.
export const weightOf = (n) => 0.635 + 0.0457 * Math.max(1, n);

// Gratisutgaven av Cloudflare tar 13 000 GB-sekunder og 100 000 forespørsler i døgnet, for alle rommene til sammen (sjekket 29.12.2026). Er de brukt opp, stopper også rommene med kode til kl. 00 UTC.
// En time i et rom er 460,8 GB-sekunder. Forespørslene telles: 20 meldinger inn til et rom er én, og hvert spørsmål til et rom eller fordeleren er én. Svarer med hvor stor del av døgnet dette er.
export const dayShare = ({ rooms, asks = 0 }) => Math.max((rooms * 460.8) / 13000, asks / 100000);
export const PER = 20;     // meldinger i én forespørsel
export const TOLD = 1000;  // så ofte sier et rom hvor mange meldinger det har fått
export const LEFT = 0.6; // er så mye brukt, slipper ingen nye inn på de åpne stedene, så det er noe igjen til vennene
