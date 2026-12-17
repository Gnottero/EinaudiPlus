// Use-case: chi ha il turno in corso avvisa chi ha lasciato le proprie cose in
// macchina. Chi avvisare, e che lo si faccia una volta sola, lo decide
// claim_machine_nudge() in SQL.

import { ValidationError } from "../../../shared/errors/AppError.js";
import { parseRoomNumber } from "../../../shared/validation/room.js";

export async function nudgePrevious({ room, machine }, { laundryRepository, notifyRoom }) {
  const r = parseRoomNumber(room);
  const m = String(machine || "");
  if (!r || !/^[WD]-[A-H]$/.test(m)) throw new ValidationError("camera o macchina non valida");

  const claim = await laundryRepository.claimNudge({ room: r, machine: m });
  if (!claim?.ok) return claim;

  const asciuga = m.startsWith("D");
  await notifyRoom(
    claim.room,
    "Il tuo bucato ti aspetta 🙂",
    `Ciao! La camera ${r} ha ora il turno ${asciuga ? "sull'asciugatrice" : "sulla lavatrice"} ${m.slice(-1)} ` +
      `e ci sono ancora le tue cose: quando puoi, passeresti a ${asciuga ? "ritirarle" : "spostarle"}? Grazie mille!`,
    `nudge-${m}`,
  );
  return { ok: true };
}
