import { fasciaDi } from "../../features/laundry/turni.ts";

let falliti = 0;
function check(nome, condizione, dettaglio = "") {
  if (condizione) console.log("  ok   ", nome);
  else { falliti++; console.log("  FAIL ", nome, dettaglio); }
}

const fasce = Array.from({ length: 19 }, (_, i) => fasciaDi(i)).join("");
check("fasce: 07:00 mattina, 12:00 pomeriggio, 18:15 sera, 00:30 notte", fasce === "0000111112222233333", fasce);

console.log(falliti ? `${falliti} falliti` : "tutto ok");
process.exit(falliti ? 1 : 0);
