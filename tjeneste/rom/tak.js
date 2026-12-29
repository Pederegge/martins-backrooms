// Hvor mye en time i et rom med n spillere koster, regnet i timer i et rom med åtte. Rommet koster 0,0056 dollar i timen uansett, og hver spiller som rører seg og prater litt, 0,0004.
export const weightOf = (n) => 0.635 + 0.0457 * Math.max(1, n);
