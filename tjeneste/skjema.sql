-- Kontoene og topplista for hele verden. Ingen navn, e-post, IP-adresser, alder eller bokstaver fra spillerne. a, b og n er tallene navnet lages av, se verden/satser.js.
CREATE TABLE IF NOT EXISTS spiller (
  id TEXT PRIMARY KEY, a INTEGER NOT NULL, b INTEGER NOT NULL, n INTEGER NOT NULL, ape TEXT NOT NULL,
  total INTEGER NOT NULL DEFAULT 0,
  rom REAL NOT NULL, sist INTEGER NOT NULL,          -- så mange poeng det er plass til nå, og når det sist ble regnet ut (ms)
  gruppe TEXT, forsok INTEGER NOT NULL DEFAULT 0, forsokdag INTEGER NOT NULL DEFAULT 0,
  kode TEXT NOT NULL UNIQUE, utgave INTEGER NOT NULL DEFAULT 1, -- koden for å logge inn, forseglet, og hvor mange koder spilleren har hatt
  samtykke TEXT NOT NULL DEFAULT 'regnestykke', alder TEXT, -- hvordan en voksen sa ja, og aldersgruppen. Den siste er tom til vi spør, se LESMEG.md
  tale INTEGER NOT NULL DEFAULT 0,                   -- 1 når en voksen har sagt ja til tale i rommene, se rom/
  meta TEXT UNIQUE                                   -- kontoen hos Meta, forseglet. Tom til spillet er i butikken der
);
CREATE INDEX IF NOT EXISTS spiller_total ON spiller (total DESC);
CREATE INDEX IF NOT EXISTS spiller_gruppe ON spiller (gruppe) WHERE gruppe IS NOT NULL;

-- Brillene som er logget inn. Hver teller pakkene sine for seg.
CREATE TABLE IF NOT EXISTS enhet (id TEXT PRIMARY KEY, spiller TEXT NOT NULL, seq INTEGER NOT NULL DEFAULT 0, sist INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS enhet_spiller ON enhet (spiller, sist);

-- Det spilleren har samlet, så det kan hentes på nye briller. Innholdet lages av verden/flytting.js.
CREATE TABLE IF NOT EXISTS lagring (id TEXT PRIMARY KEY, rev INTEGER NOT NULL, data TEXT NOT NULL);

-- Uka. Man spiller mot høyst 30 som har omtrent like mange poeng fra før.
CREATE TABLE IF NOT EXISTS uke (uke INTEGER NOT NULL, id TEXT NOT NULL, poeng INTEGER NOT NULL, liga TEXT NOT NULL, PRIMARY KEY (uke, id)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS uke_liga ON uke (liga);
CREATE INDEX IF NOT EXISTS uke_spiller ON uke (id);
CREATE TABLE IF NOT EXISTS liga (navn TEXT PRIMARY KEY, uke INTEGER NOT NULL, trinn INTEGER NOT NULL, folk INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS liga_ledig ON liga (uke, trinn, folk);

-- Dagens utfordring. Den beste runden teller.
CREATE TABLE IF NOT EXISTS dag (dag INTEGER NOT NULL, id TEXT NOT NULL, poeng INTEGER NOT NULL, PRIMARY KEY (dag, id)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS dag_poeng ON dag (dag, poeng DESC);

-- Meldinger fra rommene om en spiller. fra og mot er who i beviset, ikke kontoen. grunn er nummeret i WHY i verden/romtavle.js. Slettes etter 90 dager.
CREATE TABLE IF NOT EXISTS melding (tid INTEGER NOT NULL, rom TEXT NOT NULL, fra TEXT, mot TEXT NOT NULL, a INTEGER NOT NULL, b INTEGER NOT NULL, n INTEGER NOT NULL, grunn INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS melding_tid ON melding (tid);

-- Feil i spillet, og hva spillerne synes om stedene, meldt av dem selv. Ingenting om hvem. Like meldinger samme dag er én rad. Slettes etter 90 dager.
CREATE TABLE IF NOT EXISTS feil (dag INTEGER NOT NULL, utgave TEXT NOT NULL, sted TEXT NOT NULL, maskin TEXT NOT NULL, vr INTEGER NOT NULL, hva TEXT NOT NULL, tekst TEXT NOT NULL, antall INTEGER NOT NULL, PRIMARY KEY (dag, utgave, sted, maskin, vr, hva, tekst)) WITHOUT ROWID;

-- Tellingen fra spillet: summene for hver dag, én rad for briller (vr) og én for skjerm. pakker er hvor mange som er lagt til. Hva som telles, står i verden/tellinger.js. Ingenting om hvem. Slettes etter ett år.
CREATE TABLE IF NOT EXISTS telling (dag INTEGER NOT NULL, slag TEXT NOT NULL, summer TEXT NOT NULL, pakker INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (dag, slag)) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS gruppe (kode TEXT PRIMARY KEY, laget INTEGER NOT NULL) WITHOUT ROWID;
