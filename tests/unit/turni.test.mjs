import { fasciaDi, riassuntoTurno } from "../../features/laundry/turni.ts";

let falliti = 0;
function check(nome, condizione, dettaglio = "") {
  if (condizione) console.log("  ok   ", nome);
  else { falliti++; console.log("  FAIL ", nome, dettaglio); }
}

const fasce = Array.from({ length: 19 }, (_, i) => fasciaDi(i)).join("");
check("fasce: 07:00 mattina, 12:00 pomeriggio, 18:15 sera, 00:30 notte", fasce === "0000111112222233333", fasce);

const W = ["W-A", "W-B", "W-C"];
let r = riassuntoTurno(undefined, {}, W, "V112");
check("turno vuoto: tutte libere", r.libere === 3 && r.guaste === 0 && r.mie === 0);
r = riassuntoTurno({ "W-A": "V112", "W-B": "V5" }, { "D-C": "oos" }, W, "V112");
check("mia, altrui, asciugatrice guasta", r.libere === 0 && r.guaste === 1 && r.mie === 1, JSON.stringify(r));
r = riassuntoTurno({ "W-A": "V5" }, { "W-A": "oos" }, W, "");
check("occupata e guasta non conta due volte; senza camera nessuna e' mia", r.libere === 2 && r.guaste === 0 && r.mie === 0);

console.log(falliti ? `${falliti} falliti` : "tutto ok");
process.exit(falliti ? 1 : 0);
