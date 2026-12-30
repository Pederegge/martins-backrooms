# Lager bilder/lett/ og halve.js: de største bildene i halv størrelse, til den lette utgaven (svake.js).
# python3 verden/verktoy/lettbilder.py   Kjør den på nytt når et av bildene i NAMES får et nytt navn.
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent.parent
# De som sendes til skjermkortet slik de er.  Ikke by-lys: den er høydene til skyggene i byen, og halvert blir skyggene feil. Bilder som males inn på et lerret, eller som man leser tekst på, skal ikke være med.
NAMES = '''cockpit-farge galakse gulerom-blink gulerom-lys gulerom-ting jungel-blader jungel-blader-2 kjeller-blink kjeller-lys
kjeller-ting kjeller-ting-blink kjeller-ting-lys kontroll-farge moderskip-farge ombord2-farge romskip-vegg skiprom-farge statuehall-blink
statuehall-lys stealthjet-farge stueting teknikk-farge tinghus-blink tinghus-lys tinghus-ting uteting'''.split()

out = HERE / 'bilder/lett'
out.mkdir(exist_ok=True)
for old in out.glob('*.webp'):
    if old.stem not in NAMES: old.unlink()
total = 0
for name in NAMES:
    picture = Image.open(HERE / f'bilder/{name}.webp')
    # Hver kanal for seg, slik skjermkortet selv gjør det, så fargene under det gjennomsiktige i bladene er der fortsatt.
    small = Image.merge(picture.mode, [c.resize((picture.width // 2, picture.height // 2), Image.BOX) for c in picture.split()])
    small.save(out / f'{name}.webp', quality=88, method=6, exact=True)
    total += (out / f'{name}.webp').stat().st_size
lines = [NAMES[i:i + 8] for i in range(0, len(NAMES), 8)]
body = '\n'.join('  ' + ' '.join(f"'{n}'," for n in line) for line in lines)
(HERE / 'halve.js').write_text(f'// Bildene som finnes i halv størrelse i bilder/lett/. Laget av verktoy/lettbilder.py.\nexport const HALVES = new Set([\n{body}\n]);\n')
print(len(NAMES), 'bilder', round(total / 1e6, 1), 'MB')
