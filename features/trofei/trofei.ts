// Trofei goliardici. Funzioni pure piu' un salvataggio su questo dispositivo;
// nessun import: il test carica il file direttamente con Node.
//
// shortcut: conteggi in localStorage, per camera e per dispositivo (le
// prenotazioni sul server vengono cancellate dopo due settimane); serve una
// tabella sul server se i trofei devono seguire la persona.

export type Grado = "bronzo" | "argento" | "oro" | "platino";

export interface Stats {
  /** Un turno prenotato = "AAAA-MM-GG/HH:MM/W-A": riprenotarlo non conta due volte. */
  turni: string[];
  /** Arcade: miglior punteggio, pelucchi mangiati, livelli finiti. */
  record: number; pelucchi: number; livelli: number;
  /** id del trofeo -> data ISO di sblocco. Un trofeo preso resta preso. */
  presi: Record<string, string>;
}

export interface Trofeo { id: string; grado: Grado; titolo: string; descrizione: string; meta: number; conta: (s: Stats) => number }

const domeniche = (s: Stats) => s.turni.filter((k) => new Date(`${k.slice(0, 10)}T12:00:00`).getDay() === 0).length;
const alle = (s: Stats, test: (ora: string) => boolean) => s.turni.filter((k) => test(k.slice(11, 16))).length;
const maxNelloStessoGiorno = (s: Stats) => {
  const per: Record<string, number> = {};
  for (const k of s.turni) per[k.slice(0, 10)] = (per[k.slice(0, 10)] ?? 0) + 1;
  return Math.max(0, ...Object.values(per));
};

const BASE: Trofeo[] = [
  { id: "battesimo", grado: "bronzo",  titolo: "Battesimo del cestello", descrizione: "Prenota la tua prima lavatrice. Tua madre è fiera di te.", meta: 1, conta: (s) => s.turni.length },
  { id: "dieci",     grado: "bronzo",  titolo: "Ci hai preso gusto", descrizione: "Prenota 10 lavatrici.", meta: 10, conta: (s) => s.turni.length },
  { id: "cinquanta", grado: "argento", titolo: "Candeggina nelle vene", descrizione: "Prenota 50 lavatrici.", meta: 50, conta: (s) => s.turni.length },
  { id: "cento",     grado: "oro",     titolo: "Prenota 100 lavatrici", descrizione: "Cento. Lavatrici. Ma quanti vestiti hai?", meta: 100, conta: (s) => s.turni.length },
  { id: "gufo",      grado: "argento", titolo: "Gufo in ammollo", descrizione: "Prenota un turno fra mezzanotte e le 7. Domani hai lezione, vero?", meta: 1, conta: (s) => alle(s, (o) => o < "07:00") },
  { id: "alba",      grado: "argento", titolo: "L'alba delle mutande", descrizione: "Prenota 5 volte il turno delle 07:00.", meta: 5, conta: (s) => alle(s, (o) => o === "07:00") },
  { id: "domenica",  grado: "bronzo",  titolo: "Domenica bestiale", descrizione: "Prenota 5 turni di domenica invece di riposare.", meta: 5, conta: domeniche },
  { id: "doppietta", grado: "bronzo",  titolo: "Operazione armadio vuoto", descrizione: "Due turni nello stesso giorno: non ti restava niente di pulito.", meta: 2, conta: maxNelloStessoGiorno },
  { id: "pelucco",   grado: "bronzo",  titolo: "Filtro pulito", descrizione: "Arcade: mangia il tuo primo pelucco.", meta: 1, conta: (s) => s.pelucchi },
  { id: "bucato",    grado: "argento", titolo: "Bucato splendente", descrizione: "Arcade: finisci un livello.", meta: 1, conta: (s) => s.livelli },
  { id: "leggenda",  grado: "oro",     titolo: "Calzino leggendario", descrizione: "Arcade: fai 3000 punti in una partita.", meta: 3000, conta: (s) => s.record },
];

export const TROFEI: Trofeo[] = [
  ...BASE,
  { id: "platino", grado: "platino", titolo: "Lavandaio Supremo", descrizione: "Sblocca tutti gli altri trofei. Ora esci, c'è il sole.", meta: BASE.length,
    conta: (s) => BASE.filter((t) => s.presi[t.id]).length },
];

export const vuote = (): Stats => ({ turni: [], record: 0, pelucchi: 0, livelli: 0, presi: {} });

/** Segna i trofei appena raggiunti e li restituisce (muta `s`). Il platino sta per ultimo apposta. */
export function sblocca(s: Stats, adesso = new Date().toISOString()): Trofeo[] {
  const nuovi: Trofeo[] = [];
  for (const t of TROFEI) {
    if (s.presi[t.id] || t.conta(s) < t.meta) continue;
    s.presi[t.id] = adesso;
    nuovi.push(t);
  }
  return nuovi;
}

const chiave = (camera: string | null) => `laundryhub.trofei.${camera || "_"}`;

export function leggi(camera: string | null): Stats {
  try { return { ...vuote(), ...JSON.parse(localStorage.getItem(chiave(camera)) || "{}") }; } catch { return vuote(); }
}

/** Applica una modifica, salva, e annuncia i trofei sbloccati al popup. */
export function registra(camera: string | null, modifica: (s: Stats) => void): void {
  const s = leggi(camera);
  modifica(s);
  const nuovi = sblocca(s);
  try { localStorage.setItem(chiave(camera), JSON.stringify(s)); } catch { return; }
  if (nuovi.length) window.dispatchEvent(new CustomEvent<Trofeo[]>("trofeo", { detail: nuovi }));
}
