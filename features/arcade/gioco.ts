// "Calzino in fuga": un calzino raccoglie bolle nella lavanderia, i pelucchi lo
// inseguono, l'ammorbidente li rende mangiabili. Solo regole, nessun import:
// il test le carica direttamente con Node.

export const MAPPA = [
  "###############",
  "#o...........o#",
  "#.##.#.#.#.##.#",
  "#....#...#....#",
  "##.#...#...#.##",
  "#..#.#.#.#.#..#",
  "#.##...#...##.#",
  "#....#GGG#....#",
  "#.##.## ##.##.#",
  "#..#.......#..#",
  "##...##.##...##",
  "#..#...P...#..#",
  "#.##.#.#.#.##.#",
  "#o...........o#",
  "###############",
];

export type Dir = "su" | "giu" | "sx" | "dx";
export const PASSO: Record<Dir, [number, number]> = { su: [0, -1], giu: [0, 1], sx: [-1, 0], dx: [1, 0] };
const INVERSA: Record<Dir, Dir> = { su: "giu", giu: "su", sx: "dx", dx: "sx" };
const DIREZIONI = Object.keys(PASSO) as Dir[];
const DURATA_AMMORBIDENTE = 40; // in passi

interface Punto { x: number; y: number }
export interface Pelucco extends Punto { casa: Punto; dir: Dir }
export interface Stato {
  calzino: Punto & { dir: Dir | null; voglio: Dir | null };
  pelucchi: Pelucco[];
  /** "x,y" -> true se e' un ammorbidente, false se e' una bolla. */
  bolle: Map<string, boolean>;
  morbido: number; passi: number; vite: number; punti: number; livello: number;
  pelucchiPresi: number;
}

export const muro = (x: number, y: number) => (MAPPA[y]?.[x] ?? "#") === "#";
const celle = (lettera: string) => MAPPA.flatMap((riga, y) => [...riga].flatMap((c, x) => (c === lettera ? [{ x, y }] : [])));

function posiziona(s: Stato) {
  s.calzino = { ...celle("P")[0], dir: null, voglio: null };
  s.pelucchi = celle("G").map((c) => ({ ...c, casa: c, dir: "su" as Dir }));
  s.morbido = 0;
}
const riempi = () => new Map<string, boolean>([
  ...celle(".").map((c) => [`${c.x},${c.y}`, false] as const),
  ...celle("o").map((c) => [`${c.x},${c.y}`, true] as const),
]);

export function nuovaPartita(): Stato {
  const s = { bolle: riempi(), passi: 0, vite: 3, punti: 0, livello: 1, pelucchiPresi: 0 } as Stato;
  posiziona(s);
  return s;
}

/** true se il calzino e' stato preso (e ha perso una vita). */
function scontro(s: Stato): boolean {
  for (const p of s.pelucchi) {
    if (p.x !== s.calzino.x || p.y !== s.calzino.y) continue;
    if (s.morbido > 0) {
      s.punti += 200; s.pelucchiPresi++;
      p.x = p.casa.x; p.y = p.casa.y;
    } else {
      s.vite--; posiziona(s);
      return true;
    }
  }
  return false;
}

/** Avanza di un passo (muta `s`). Fermo finche' non si sceglie una direzione. */
export function passo(s: Stato, caso: () => number = Math.random): void {
  const c = s.calzino;
  const libera = (p: Punto, d: Dir) => !muro(p.x + PASSO[d][0], p.y + PASSO[d][1]);
  if (s.vite <= 0 || (!c.dir && !c.voglio)) return;
  s.passi++;
  if (c.voglio && libera(c, c.voglio)) c.dir = c.voglio;
  if (c.dir && libera(c, c.dir)) { c.x += PASSO[c.dir][0]; c.y += PASSO[c.dir][1]; }
  if (scontro(s)) return;

  const qui = `${c.x},${c.y}`;
  const bolla = s.bolle.get(qui);
  if (bolla !== undefined) {
    s.bolle.delete(qui);
    s.punti += bolla ? 50 : 10;
    if (bolla) s.morbido = DURATA_AMMORBIDENTE;
  }
  if (s.bolle.size === 0) { s.livello++; s.bolle = riempi(); posiziona(s); return; }

  // Ammorbiditi vanno a meta' velocita'; all'inizio, a tre passi su quattro.
  const fermi = s.morbido > 0 ? s.passi % 2 === 0 : s.livello < 3 && s.passi % 4 === 0;
  if (!fermi) {
    s.pelucchi.forEach((p, i) => {
      let scelte = DIREZIONI.filter((d) => libera(p, d) && d !== INVERSA[p.dir]);
      if (!scelte.length) scelte = DIREZIONI.filter((d) => libera(p, d));
      const dist = (d: Dir) => Math.abs(p.x + PASSO[d][0] - c.x) + Math.abs(p.y + PASSO[d][1] - c.y);
      // Ognuno con un fiuto diverso: il primo insegue spesso, l'ultimo quasi mai.
      if (caso() < 0.7 - i * 0.25) scelte.sort((a, b) => (s.morbido > 0 ? dist(b) - dist(a) : dist(a) - dist(b)));
      else scelte = [scelte[Math.floor(caso() * scelte.length)]];
      p.dir = scelte[0];
      p.x += PASSO[p.dir][0]; p.y += PASSO[p.dir][1];
    });
  }
  if (s.morbido > 0) s.morbido--;
  scontro(s);
}
