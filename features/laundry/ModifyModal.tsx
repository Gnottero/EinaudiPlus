import { useState, useEffect } from "react";
import * as api from "../../api";
import { currentRoom } from "../../sectionsApi";
import { Foglio } from "../resident-shared/Foglio";
import { TIME_SLOTS, DAYS_DATE, monShort } from "../../modello";
import { T, type Lang } from "../../i18n";
import { pianoDi, colorePiano, numeroCamera } from "../../piani";
import { RED, RED_FG, OOS_T } from "../../tema";

// ─── ModifyModal (modifica/elimina prenotazione esistente) ─────────────────────

export interface ModifyTarget { dayIdx: number; slotIdx: number; machineId: string; currentRoom: string; }

export function ModifyModal({ target, lang, isAdmin, onEdit, onDelete, onClose }: {
  target: ModifyTarget; isDark: boolean; lang: Lang; isAdmin: boolean;
  onEdit: () => void; onDelete: () => void; onClose: () => void;
}) {
  const t    = T[lang];
  const slot = TIME_SLOTS[target.slotIdx];
  const fg   = "var(--foreground)";
  const sub  = "var(--gray-accessible-text)";

  // La nota non è nello snapshot pubblico: si legge a parte (getBookingNote).
  // Vuoto + "Salva" la toglie. I turni della Direzione (e un admin senza
  // camera propria) passano dal percorso amministrativo, come la cancellazione.
  const viaAdmin = target.currentRoom === api.DIREZIONE || (isAdmin && !currentRoom());
  const puoNota = viaAdmin ? isAdmin : target.currentRoom === currentRoom();
  const [nota, setNota] = useState("");
  // Precompila con la nota già salvata (il server la dà solo a chi può leggerla).
  useEffect(() => {
    let vivo = true;
    api.getBookingNote(target.dayIdx, target.slotIdx, target.machineId, viaAdmin)
      .then((n) => { if (vivo) setNota(n); }).catch(() => {});
    return () => { vivo = false; };
  }, [target.dayIdx, target.slotIdx, target.machineId, viaAdmin]);
  const [esito, setEsito] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function salvaNota() {
    setBusy(true); setEsito(null);
    try {
      await api.setBookingNote(target.dayIdx, target.slotIdx, target.machineId, nota, viaAdmin);
      setEsito(t.noteSaved);
    } catch (e: any) { setEsito(e?.message || String(e)); }
    finally { setBusy(false); }
  }

  return (
    <Foglio titolo={`${slot.start} – ${slot.end}`} chiudi={t.close} onClose={onClose}
      sopra={`${t.days[target.dayIdx]} ${DAYS_DATE[target.dayIdx]} ${monShort(target.dayIdx, t.mesiBrevi)} · ${t.lavBreve} ${target.machineId[2]}`}>
        <p className="text-base mb-6 flex items-center gap-1.5 flex-wrap" style={{ color:sub }}>
          <span>{t.bookedBy(target.currentRoom).replace(target.currentRoom, "")}</span>
          {pianoDi(target.currentRoom) && <span className="size-2 rounded-full shrink-0" style={{ background:colorePiano(pianoDi(target.currentRoom)!), boxShadow: "inset 0 0 0 1px rgba(0,0,0,.45)" }}/>}
          <span style={{ color:fg, fontWeight:600 }}>{numeroCamera(target.currentRoom)}</span>
        </p>
        {puoNota && <>
          <label className="text-xs mb-1 block" style={{ color:sub }}>{t.editNoteLabel}</label>
          <div className="flex gap-2 mb-1">
            <input value={nota} onChange={(e)=>setNota(e.target.value)} maxLength={140} placeholder={t.notePlaceholder}
              aria-label={t.editNoteLabel} className="flex-1 min-w-0 rounded-2xl px-4 min-h-[44px] text-sm border"
              style={{ background:"var(--card)", color:fg, borderColor:"var(--border)" }}/>
            <button onClick={salvaNota} disabled={busy} className="px-4 min-h-[44px] rounded-2xl text-sm font-semibold border"
              style={{ borderColor:"var(--border)", color:fg }}>{t.saveNote}</button>
          </div>
          <p role="status" className="text-xs mb-4 min-h-[16px]" style={{ color:sub }}>{esito}</p>
        </>}
        <p className="text-xs mb-3" style={{ color:sub }}>{t.wantModify}</p>
        <div className="flex flex-col gap-2">
          <button onClick={onEdit} className="w-full min-h-[52px] rounded-2xl text-base font-bold" style={{ background:RED, color:RED_FG }}>
            {t.modify}
          </button>
          <button onClick={onDelete} className="w-full min-h-[52px] rounded-2xl text-base font-semibold" style={{ background: "color-mix(in srgb, var(--destructive) 10%, transparent)", color: OOS_T }}>
            {t.delete}
          </button>
        </div>
    </Foglio>
  );
}
