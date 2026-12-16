import { TROFEI, sblocca, vuote } from "../../features/trofei/trofei.ts";
import { MAPPA, muro, nuovaPartita, passo } from "../../features/arcade/gioco.ts";
import { mazzoMescolato, nomeMano, confronta, cambia, scartiBanco } from "../../features/arcade/poker.ts";

let falliti = 0;
function check(nome, condizione, dettaglio = "") {
  if (condizione) console.log("  ok   ", nome);
  else { falliti++; console.log("  FAIL ", nome, dettaglio); }
}

let s = vuote();
check("senza niente non si sblocca niente", sblocca(s).length === 0);
s.turni = ["2026-12-20/00:30/W-A"]; // domenica notte
check("primo turno di notte: battesimo e gufo", sblocca(s).map((t) => t.id).join() === "battesimo,gufo");
check("un trofeo preso non torna", sblocca(s).length === 0);
s.turni = Array.from({ length: 100 }, (_, i) => `2026-12-20/07:00/W-${i}`);
s.record = 3000; s.pelucchi = 1; s.livelli = 1;
const ids = sblocca(s).map((t) => t.id);
check("con tutto arriva il platino, per ultimo", ids.at(-1) === "platino" && Object.keys(s.presi).length === TROFEI.length, ids.join());

check("mappa rettangolare", MAPPA.every((r) => r.length === MAPPA[0].length));
const g = nuovaPartita();
const viste = new Set(), coda = [g.calzino];
while (coda.length) {
  const { x, y } = coda.pop();
  if (muro(x, y) || viste.has(`${x},${y}`)) continue;
  viste.add(`${x},${y}`);
  coda.push({ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 });
}
check("ogni bolla si raggiunge", [...g.bolle.keys()].every((k) => viste.has(k)));
check("ogni pelucco puo' uscire", g.pelucchi.every((p) => viste.has(`${p.x},${p.y}`)));
passo(g);
check("fermo finche' non si sceglie una direzione", g.passi === 0);
g.calzino.voglio = "sx"; passo(g, () => 0.5);
check("un passo: si muove e raccoglie", g.punti === 10);
g.pelucchi[0].x = g.calzino.x - 1; g.pelucchi[0].y = g.calzino.y; g.pelucchi[0].dir = "dx"; g.morbido = 5;
passo(g, () => 0.5);
check("ammorbidito si mangia", g.pelucchiPresi === 1 && g.vite === 3);
g.morbido = 0; g.pelucchi[0].x = g.calzino.x - 1; g.pelucchi[0].y = g.calzino.y;
passo(g, () => 0.5);
check("altrimenti costa una vita", g.vite === 2);
g.bolle = new Map([[`${g.calzino.x - 1},${g.calzino.y}`, false]]); g.calzino.voglio = "sx"; passo(g);
check("ultima bolla: livello successivo", g.livello === 2 && g.bolle.size > 100);

check("mazzo: 36 carte, 6 per simbolo", mazzoMescolato().length === 36 && mazzoMescolato().filter((k) => k === 5).length === 6);
check("nomi delle mani", [[0,0,0,0,0],[1,1,1,1,0],[2,2,2,3,3],[2,2,2,3,4],[1,1,2,2,3],[1,1,2,3,4],[0,1,2,3,4]].map(nomeMano).join() === "Cinquina,Poker,Full,Tris,Doppia coppia,Coppia,Carta alta");
check("contano prima le quantita'", confronta([0,0,0,1,2], [5,5,4,4,3]) > 0);
check("a parita' decide il simbolo, poi il resto", confronta([5,5,0,1,2], [4,4,3,2,1]) > 0 && confronta([5,5,3,1,0], [5,5,2,1,0]) > 0 && confronta([0,1,2,3,4], [4,3,2,1,0]) === 0);
check("si cambiano solo le scelte", cambia([0,1,2,3,4], [0,4], [5,5]).join() === "5,1,2,3,5");
check("il banco tiene le coppie, o la piu' alta", scartiBanco([1,3,1,0,5]).join() === "1,3,4" && scartiBanco([0,4,2,1,3]).join() === "0,2,3,4");

console.log(falliti ? `${falliti} falliti` : "tutto ok");
process.exit(falliti ? 1 : 0);
