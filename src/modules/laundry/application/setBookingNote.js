// Use-case: cambiare (o togliere, con nota vuota) la nota di un turno già
// prenotato. Con `laundryId` + `asAdmin` è il percorso amministrativo (turni
// della DIREZIONE inclusi); senza, quello pubblico, che ricava la lavanderia
// dalla camera — stessa fiducia di clearSlot.

import { ValidationError } from "../../../shared/errors/AppError.js";
import { parseIntInRange } from "../../../shared/validation/number.js";
import { parseRoomNumber } from "../../../shared/validation/room.js";
import { LAUNDRY_ID_MIN, LAUNDRY_ID_MAX, DAY_MIN, DAY_MAX, SLOT_MIN, SLOT_MAX } from "../domain/slots.js";

export async function setBookingNote({ room, laundryId, day, slot, machine, note, asAdmin = false }, { laundryRepository }) {
  const d = parseIntInRange(day, DAY_MIN, DAY_MAX);
  const s = parseIntInRange(slot, SLOT_MIN, SLOT_MAX);
  if (d === null || s === null) throw new ValidationError("giorno o turno non valido");
  const base = { day: d, slot: s, machine: String(machine || ""), note: note == null ? null : String(note).slice(0, 140) };

  if (asAdmin) {
    const lid = parseIntInRange(laundryId, LAUNDRY_ID_MIN, LAUNDRY_ID_MAX);
    if (lid === null) throw new ValidationError('campo "laundry_id" non valido');
    return laundryRepository.setNoteAsAdmin({ ...base, laundryId: lid });
  }
  return laundryRepository.setNote({ ...base, room: parseRoomNumber(room) });
}

/** Legge la nota di un turno (per precompilare la modifica). Stessi percorsi di setBookingNote. */
export async function getBookingNote({ room, laundryId, day, slot, machine, asAdmin = false }, { laundryRepository }) {
  const d = parseIntInRange(day, DAY_MIN, DAY_MAX);
  const s = parseIntInRange(slot, SLOT_MIN, SLOT_MAX);
  if (d === null || s === null) throw new ValidationError("giorno o turno non valido");
  const base = { day: d, slot: s, machine: String(machine || "") };
  if (asAdmin) {
    const lid = parseIntInRange(laundryId, LAUNDRY_ID_MIN, LAUNDRY_ID_MAX);
    if (lid === null) throw new ValidationError('campo "laundry_id" non valido');
    return laundryRepository.getNoteAsAdmin({ ...base, laundryId: lid });
  }
  return laundryRepository.getNote({ ...base, room: parseRoomNumber(room) });
}
