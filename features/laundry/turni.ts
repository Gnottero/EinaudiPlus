// Funzioni pure sulle griglie della lavanderia (testate in tests/unit/turni.test.mjs).
// Solo import di tipo: il test le carica direttamente con Node.

/** In quale parte della giornata cade un turno: 0 mattina, 1 pomeriggio, 2 sera, 3 notte. */
export const fasciaDi = (slot: number): 0 | 1 | 2 | 3 => (slot < 4 ? 0 : slot < 9 ? 1 : slot < 14 ? 2 : 3);
