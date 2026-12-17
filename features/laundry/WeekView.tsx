import { memo, useState } from "react";
import { Printer } from "lucide-react";
import { usePairs, useMediaQuery } from "../../hooks";
import { useSlotActions } from "./hooks";
import { fasciaDi } from "./turni";
import { BookModal, type BookTarget } from "./BookModal";
import { ModifyModal, type ModifyTarget } from "./ModifyModal";
import { CasellaLavatrice } from "./CasellaLavatrice";
import { FoglioSettimana } from "./FoglioSettimana";
import { IntestazioneVista } from "./IntestazioneVista";
import { Toast } from "../../panels/Toast";
import { TIME_SLOTS, TODAY_DOW, CUR_SLOT, PREV_SLOT, DAYS_DATE, machinesFor, ORDINE_GIORNI, RANGO_GIORNI, ANTEPRIMA_LUNEDI, type WeekData, type StatusData } from "../../modello";
import { T, type Lang } from "../../i18n";
import { RED, RED_FG, ORANGE_T, type Theme } from "../../tema";

// ─── Week Overview ─────────────────────────────────────────────────────────────

export const WeekOverview = memo(function WeekOverview({ lang, week, status, roomNumber: sessionRoom, onBook, onClear, isAdmin, onScreen }: {
  theme: Theme; lang: Lang; week: WeekData; status: StatusData; roomNumber: string;
  onBook: (day:number, slot:number, machine:string, room:string, note?:string)=>Promise<void>;
  onClear: (day:number, slot:number, machine:string)=>Promise<void>;
  isAdmin: boolean;
  onScreen: (i: number) => void;
}) {
  const t = T[lang];
  const [target, setTarget]           = useState<BookTarget | null>(null);
  const [modTarget, setModTarget]     = useState<ModifyTarget | null>(null);
  const { toast, toastUndo, confirmBooking: bookSlot, deleteBooking: clearSlot, closeToast } = useSlotActions({ lang, week, onBook, onClear });
  const [stampaAperta, setStampaAperta] = useState(false);

  const fg  = "var(--foreground)";
  const sub = "var(--gray-accessible-text)";
  const div = "var(--border)";

  // Sette colonne che si dividono la larghezza, senza scorrimento orizzontale:
  // fuori schermo la domenica non la trovava nessuno.
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const dayCol = { flex: "1 1 0", minWidth: 0 } as const;

  // Una banda per giorno, dall'intestazione all'ultima fascia: rossa oggi,
  // grigia a giorni alterni, così le colonne non si confondono.
  const banda = (giorno: number) =>
    giorno===TODAY_DOW ? `color-mix(in srgb, ${RED} 12%, transparent)`
    : RANGO_GIORNI[giorno] % 2 ? "var(--secondary)" : "transparent";

  const washIds = machinesFor(usePairs()).washers;

  function confirmBooking(room: string, note?: string) {
    if (!target) return;
    const ti = target;
    setTarget(null);
    return bookSlot(ti.dayIdx ?? TODAY_DOW, ti.slotIdx, ti.machineId, room, note);
  }

  function deleteBooking() {
    if (!modTarget) return;
    const mt = modTarget;
    setModTarget(null);
    return clearSlot(mt.dayIdx, mt.slotIdx, mt.machineId, mt.currentRoom);
  }

  return (
    <div className="flex flex-col h-full w-full">
      {toast      && <Toast msg={toast} onClose={closeToast} undo={toastUndo ? { label: t.cancel, onUndo: toastUndo } : undefined}/>}
      {target     && <BookModal target={target} bookings={week} status={status} isDark={false} lang={lang} myRoom={sessionRoom} isAdmin={isAdmin} onConfirm={confirmBooking} onClose={()=>setTarget(null)}/>}
      {modTarget  && (
        <ModifyModal
          target={modTarget} isDark={false} lang={lang} isAdmin={isAdmin}
          onEdit={()=>{ setTarget({ slotIdx:modTarget.slotIdx, machineId:modTarget.machineId, dayIdx:modTarget.dayIdx, prefillRoom:modTarget.currentRoom }); setModTarget(null); }}
          onDelete={deleteBooking}
          onClose={()=>setModTarget(null)}
        />
      )}
      {stampaAperta && (
        <FoglioSettimana lang={lang} week={week} onClose={() => setStampaAperta(false)} />
      )}

      {/* Il foglio da appendere, per chi amministra — come quello della sala
          polivalente, e per lo stesso motivo: se l'app non risponde, in
          portineria la settimana deve esistere anche su carta. Non e' aperto
          a tutti perche' e' quello il caso d'uso; i dati sono gli stessi che
          la griglia qui sotto mostra gia' a chiunque. Vive nell'azione della
          nuova intestazione, accanto al "torna alla dashboard". */}
      <IntestazioneVista lang={lang} screen={2} onScreen={onScreen} titolo={t.overview}
        azione={isAdmin && (
          <button onClick={() => setStampaAperta(true)} aria-label="Stampa o esporta la settimana"
            className="p-2 rounded-xl shrink-0" style={{ background:"var(--secondary)", color:sub }}>
            <Printer size={16}/>
          </button>
        )}/>

      <div className="flex-1 overflow-y-auto px-4 pb-6">
        {/* Stesso aspetto della striscia dei giorni del Giornaliero (Giorni.tsx),
            ma non si sceglie niente: sono le intestazioni delle colonne. Il
            margine di 9px e' bordo + padding delle card sotto. */}
        <div className="flex gap-1 py-2 px-[9px]" style={{ position:"sticky", top:0, zIndex:3, background:"var(--background)", borderBottom:`1px solid ${div}` }}>
          {ORDINE_GIORNI.map((giorno) => {
            const isToday = giorno===TODAY_DOW;
            const isPast  = RANGO_GIORNI[giorno]<RANGO_GIORNI[TODAY_DOW];
            // Il lunedì spostato in fondo durante l'anteprima è l'unico
            // giorno la cui data non segue in ordine quella prima: lo dice
            // anche a parole, non solo con la posizione.
            const prossima = giorno===0 && ANTEPRIMA_LUNEDI;
            return (
              <div key={giorno} style={dayCol}>
                <div className="h-full flex flex-col items-center justify-start min-h-[56px] py-2 rounded-2xl"
                  style={{ background:isToday?RED:banda(giorno), color:isToday?RED_FG:prossima?ORANGE_T:fg, opacity:!isToday && isPast?0.4:1 }}>
                  <span className="text-[11px] font-medium leading-none mb-1" style={{ color:isToday||prossima?"inherit":sub }}>{t.days[giorno]}</span>
                  <span className="text-lg font-bold leading-none tabular-nums">{DAYS_DATE[giorno]}</span>
                  {prossima && <span className="text-[8px] font-bold uppercase leading-none mt-1 text-center">{t.prossimaSettimana}</span>}
                </div>
              </div>
            );
          })}
        </div>

        {/* La card del Giornaliero, con una colonna di lavatrici per giorno. */}
        {TIME_SLOTS.map((slot, si) => (
          <div key={slot.start}>
            {(si === 0 || fasciaDi(si) !== fasciaDi(si - 1)) && (
              <h3 className="text-sm font-bold mt-4 mb-2 px-1" style={{ color:fg }}>{t.fasce[fasciaDi(si)]}</h3>
            )}
            <div className="rounded-2xl border py-3 px-2 mb-2"
              style={{ background:"var(--card)", borderColor:si===CUR_SLOT ? RED : div }}>
              <p className="text-base font-bold tabular-nums mb-2 px-1" style={{ color:fg }}>
                {slot.start}<span className="font-medium" style={{ color:sub }}> – {slot.end}</span>
                {si===CUR_SLOT  && <span className="ml-2 text-xs font-bold" style={{ color:RED }}>{t.now}</span>}
                {si===PREV_SLOT && <span className="ml-2 text-xs font-bold" style={{ color:ORANGE_T }}>{t.prev}</span>}
              </p>
              <div className="flex gap-1">
                {ORDINE_GIORNI.map((dayIdx) => {
                  const isPast = RANGO_GIORNI[dayIdx]<RANGO_GIORNI[TODAY_DOW] || (dayIdx===TODAY_DOW && si<CUR_SLOT);
                  return (
                    <div key={dayIdx} className="flex flex-col gap-1 rounded-xl px-px py-1" style={{ ...dayCol, background:banda(dayIdx), opacity:isPast?0.65:1 }}>
                      <span aria-hidden className="text-[10px] font-bold leading-none text-center truncate"
                        style={{ color:dayIdx===TODAY_DOW ? RED : sub }}>{t.days[dayIdx]} {DAYS_DATE[dayIdx]}</span>
                      {washIds.map((mid) => {
                        const room = week[dayIdx]?.[si]?.[mid];
                        return (
                          <CasellaLavatrice key={mid} lang={lang} mid={mid} room={room} myRoom={sessionRoom} isPast={isPast} status={status}
                            quando={`${t.days[dayIdx]} ${DAYS_DATE[dayIdx]} ${slot.start}`} stretta={!isDesktop}
                            onClick={() => room
                              ? setModTarget({ dayIdx, slotIdx:si, machineId:mid, currentRoom:room })
                              : setTarget({ dayIdx, slotIdx:si, machineId:mid })}/>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});
