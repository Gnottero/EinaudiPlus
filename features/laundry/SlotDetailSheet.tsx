import { Plus } from "lucide-react";
import { Foglio } from "../resident-shared/Foglio";
import { usePairs } from "../../hooks";
import { WashingMachine } from "../../icons";
import { TIME_SLOTS, DAYS_DATE, monShort, machinesFor, type WeekData } from "../../modello";
import { T, type Lang } from "../../i18n";
import { pianoDi, colorePiano, numeroCamera } from "../../piani";
import { RED, GREEN, GREEN_T, OOS_T } from "../../tema";

// ─── Slot detail sheet (vista settimanale) ────────────────────────────────────

export interface SlotDetailTarget { dayIdx: number; slotIdx: number; }

export function SlotDetailSheet({ target, bookings, lang, isPast, onBook, onModify, onDelete, onClose }: {
  target: SlotDetailTarget;
  bookings: WeekData;
  isDark: boolean;
  lang: Lang;
  // Un turno passato resta apribile per poter cancellare chi lo occupa (vedi
  // WeekOverview), ma le macchine ancora libere in quel turno non diventano
  // prenotabili solo perche' il foglio e' aperto: si potrebbe altrimenti
  // creare una prenotazione nel passato da qui, l'unico varco rimasto aperto.
  isPast?: boolean;
  onBook: (machineId: string) => void;
  onModify: (machineId: string, currentRoom: string) => void;
  onDelete: (machineId: string) => void;
  onClose: () => void;
}) {
  const t        = T[lang];
  const pairs    = usePairs();
  const slot     = TIME_SLOTS[target.slotIdx];
  const slotData = bookings[target.dayIdx]?.[target.slotIdx] ?? {};

  const fg       = "var(--foreground)";
  const sub      = "var(--gray-accessible-text)";
  const chip     = "var(--secondary)";
  const divC     = "var(--border)";

  const washIds = machinesFor(pairs).washers;

  return (
    <Foglio titolo={`${slot.start} – ${slot.end}`} chiudi={t.close} onClose={onClose}
      sopra={`${t.days[target.dayIdx]} ${DAYS_DATE[target.dayIdx]} ${monShort(target.dayIdx, t.mesiBrevi)}`}>
        <div className="flex flex-col gap-2.5">
          {washIds.map((mid) => {
            const room = slotData[mid];
            const lbl  = mid[2];
            return (
              <div key={mid} className="rounded-2xl px-4 py-3.5 border"
                style={{ background:chip, borderColor:divC }}>
                <div className="flex items-center gap-3">
                  <WashingMachine size={18} style={{ color:room?fg:sub, flexShrink:0 }}/>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold" style={{ color:fg }}>{t.washer} {lbl}</p>
                    <p className="text-xs font-mono flex items-center gap-1" style={{ color:room?sub:GREEN_T }}>
                      {room && pianoDi(room) && <span className="size-1.5 rounded-full shrink-0" style={{ background:colorePiano(pianoDi(room)!) }}/>}
                      {room ? `${t.room} ${numeroCamera(room)}` : t.free}
                    </p>
                  </div>
                  {!room && !isPast && (
                    <button
                      onClick={()=>onBook(mid)}
                      className="flex items-center gap-1.5 rounded-xl px-4 min-h-[44px] text-sm font-semibold transition-all active:scale-95 shrink-0"
                      style={{ background:`color-mix(in srgb, ${GREEN} 12%, transparent)`, color:GREEN_T }}>
                      <Plus size={11}/>{t.book}
                    </button>
                  )}
                </div>
                {room && (
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={()=>onModify(mid, room)}
                      className="flex-1 rounded-xl min-h-[44px] text-sm font-semibold transition-all active:scale-95"
                      style={{ background:`color-mix(in srgb, var(--primary) 15%, transparent)`, color:RED }}>
                      {t.modify}
                    </button>
                    <button
                      onClick={()=>onDelete(mid)}
                      className="flex-1 rounded-xl min-h-[44px] text-sm font-semibold transition-all active:scale-95 border"
                      style={{ background:"transparent", borderColor:"var(--border)", color:OOS_T }}>
                      {t.delete}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
    </Foglio>
  );
}
