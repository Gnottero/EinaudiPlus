// Poker del bucato: cinque carte, un solo cambio, contro Molletta. Solo regole,
// nessun import: il test le carica direttamente con Node.

/** Una carta e' il suo simbolo, da 0 (il piu' debole) a 5. */
export type Carta = number;
export const SIMBOLI = 6;
const COPIE = 6;

export function mazzoMescolato(caso: () => number = Math.random): Carta[] {
  const m = Array.from({ length: SIMBOLI * COPIE }, (_, i) => i % SIMBOLI);
  for (let i = m.length - 1; i > 0; i--) {
    const j = Math.floor(caso() * (i + 1));
    [m[i], m[j]] = [m[j], m[i]];
  }
  return m;
}

/** Gruppi di simboli uguali, dal piu' numeroso e poi dal piu' forte: [quante, simbolo]. */
function gruppi(mano: Carta[]): [number, Carta][] {
  const g = new Map<Carta, number>();
  for (const c of mano) g.set(c, (g.get(c) ?? 0) + 1);
  return [...g].map(([c, n]): [number, Carta] => [n, c]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
}

export function nomeMano(mano: Carta[]): string {
  const [a, b] = gruppi(mano);
  if (a[0] === 5) return "Cinquina";
  if (a[0] === 4) return "Poker";
  if (a[0] === 3) return b[0] === 2 ? "Full" : "Tris";
  if (a[0] === 2) return b[0] === 2 ? "Doppia coppia" : "Coppia";
  return "Carta alta";
}

/** >0 vince `a`, <0 vince `b`, 0 pari. Contano le quantita', poi i simboli. */
export function confronta(a: Carta[], b: Carta[]): number {
  const x = gruppi(a), y = gruppi(b);
  for (let i = 0; i < x.length && i < y.length; i++) if (x[i][0] !== y[i][0]) return x[i][0] - y[i][0];
  for (let i = 0; i < x.length && i < y.length; i++) if (x[i][1] !== y[i][1]) return x[i][1] - y[i][1];
  return 0;
}

/** Cambia le carte agli indici dati, pescando dal mazzo (muta il mazzo). */
export const cambia = (mano: Carta[], indici: number[], mazzo: Carta[]): Carta[] =>
  mano.map((c, i) => (indici.includes(i) ? mazzo.pop()! : c));

/** Il banco tiene le carte accoppiate; se non ne ha, solo la piu' forte. */
export function scartiBanco(mano: Carta[]): number[] {
  const alta = Math.max(...mano);
  const accoppiate = new Set(gruppi(mano).filter(([n]) => n > 1).map(([, c]) => c));
  return mano.flatMap((c, i) => ((accoppiate.size ? accoppiate.has(c) : c === alta) ? [] : [i]));
}
