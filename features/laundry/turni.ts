// Funzioni pure sulle griglie della lavanderia (testate in tests/unit/turni.test.mjs).
// Solo import di tipo: il test le carica direttamente con Node.

/** In quale parte della giornata cade un turno: 0 mattina, 1 pomeriggio, 2 sera, 3 notte. */
export const fasciaDi = (slot: number): 0 | 1 | 2 | 3 => (slot < 4 ? 0 : slot < 9 ? 1 : slot < 14 ? 2 : 3);

/**
 * Com'e' messo un turno: quante lavatrici sono libere e funzionanti, quante
 * libere ma segnalate guaste (prenotabili con avviso), quante sono di `camera`.
 */
export function riassuntoTurno(
  prenotate: Record<string, string> | undefined,
  stato: Record<string, string>,
  lavatrici: readonly string[],
  camera: string,
) {
  let libere = 0, guaste = 0, mie = 0;
  for (const id of lavatrici) {
    const chi = prenotate?.[id];
    if (chi) { if (camera && chi === camera) mie++; }
    // La lavatrice X porta con se' l'asciugatrice X: guasta una, il turno va segnalato.
    else if (stato[id] === "oos" || stato["D-" + id.slice(2)] === "oos") guaste++;
    else libere++;
  }
  return { libere, guaste, mie };
}
