-- Topplista for hele verden. Ingen navn, e-post, IP-adresser eller bokstaver fra spillerne. a, b og n er tallene navnet lages av, se verden/satser.js.
CREATE TABLE IF NOT EXISTS spiller (
  id TEXT PRIMARY KEY, a INTEGER NOT NULL, b INTEGER NOT NULL, n INTEGER NOT NULL, ape TEXT NOT NULL,
  total INTEGER NOT NULL DEFAULT 0, seq INTEGER NOT NULL DEFAULT 0,
  rom REAL NOT NULL, sist INTEGER NOT NULL,          -- så mange poeng det er plass til nå, og når det sist ble regnet ut (ms)
  gruppe TEXT, forsok INTEGER NOT NULL DEFAULT 0, forsokdag INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS spiller_total ON spiller (total DESC);
CREATE INDEX IF NOT EXISTS spiller_gruppe ON spiller (gruppe) WHERE gruppe IS NOT NULL;

-- Uka. Man spiller mot høyst 30 som har omtrent like mange poeng fra før.
CREATE TABLE IF NOT EXISTS uke (uke INTEGER NOT NULL, id TEXT NOT NULL, poeng INTEGER NOT NULL, liga TEXT NOT NULL, PRIMARY KEY (uke, id)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS uke_liga ON uke (liga);
CREATE TABLE IF NOT EXISTS liga (navn TEXT PRIMARY KEY, uke INTEGER NOT NULL, trinn INTEGER NOT NULL, folk INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS liga_ledig ON liga (uke, trinn, folk);

-- Dagens utfordring. Den beste runden teller.
CREATE TABLE IF NOT EXISTS dag (dag INTEGER NOT NULL, id TEXT NOT NULL, poeng INTEGER NOT NULL, PRIMARY KEY (dag, id)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS dag_poeng ON dag (dag, poeng DESC);

CREATE TABLE IF NOT EXISTS gruppe (kode TEXT PRIMARY KEY, laget INTEGER NOT NULL) WITHOUT ROWID;
