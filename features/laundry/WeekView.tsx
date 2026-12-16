import { memo, useState, useEffect, useRef } from "react";
import { Printer, AlertTriangle } from "lucide-react";
import { usePairs } from "../../hooks";
import { fasciaDi, riassuntoTurno } from "./turni";
import { useSlotActions } from "./hooks";
import { BookModal, type BookTarget } from "./BookModal";
import { ModifyModal, type ModifyTarget } from "./ModifyModal";
import { SlotDetailSheet, type SlotDetailTarget } from "./SlotDetailSheet";
import { FoglioSettimana } from "./FoglioSettimana";
import { IntestazioneVista } from "./IntestazioneVista";
import { Toast } from "../../panels/Toast";
import { TIME_SLOTS, TODAY_DOW, CUR_SLOT, DAYS_DATE, isPastBooking, machinesFor, ORDINE_GIORNI, RANGO_GIORNI, ANTEPRIMA_LUNEDI, type WeekData, type StatusData } from "../../modello";
import { T, type Lang } from "../../i18n";
import { RED, RED_FG, ORANGE_T, OOS_C, OOS_T, GREEN, GREEN_T, type Theme } from "../../tema";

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
  const [slotDetail, setSlotDetail]   = useState<SlotDetailTarget | null>(null);
  const { toast, toastUndo, confirmBooking: bookSlot, deleteBooking: clearSlot, closeToast } = useSlotActions({ lang, week, onBook, onClear });
  const [stampaAperta, setStampaAperta] = useState(false);

  const fg  = "var(--foreground)";
  const sub = "var(--gray-accessible-text)";
  const colonne = `46px repeat(7, minmax(0, 1fr))`;

  // Sette colonne sempre tutte in vista, anche a 375px. Una cella dice una
  // cosa sola — quante lavatrici sono libere, o "tua" — e il dettaglio (chi,
  // quale macchina) si apre toccandola: coi numeri di camera dentro, a 8px,
  // la griglia non si leggeva.
  const washIds = machinesFor(usePairs()).washers;

  // Si apre sul turno di adesso, non sulle 07:00.
  const scorri = useRef<HTMLDivElement>(null);
  const rigaAdesso = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = scorri.current, riga = rigaAdesso.current;
    if (box && riga) box.scrollTop = Math.max(0, riga.offsetTop - box.clientHeight / 3);
  }, []);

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

  function deleteFromDetail(dayIdx: number, slotIdx: number, mid: string) {
    const room = week[dayIdx]?.[slotIdx]?.[mid];
    setSlotDetail(null);
    return clearSlot(dayIdx, slotIdx, mid, room);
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
      {slotDetail && (
        <SlotDetailSheet
          target={slotDetail}
          bookings={week}
          isDark={false}
          lang={lang}
          isPast={isPastBooking({ day: slotDetail.dayIdx, slot: slotDetail.slotIdx, mid: "" })}
          onBook={(mid)=>{ setTarget({ dayIdx:slotDetail.dayIdx, slotIdx:slotDetail.slotIdx, machineId:mid }); setSlotDetail(null); }}
          onModify={(mid, room)=>{ setModTarget({ dayIdx:slotDetail.dayIdx, slotIdx:slotDetail.slotIdx, machineId:mid, currentRoom:room }); setSlotDetail(null); }}
          onDelete={(mid)=>{ deleteFromDetail(slotDetail.dayIdx, slotDetail.slotIdx, mid); }}
          onClose={()=>setSlotDetail(null)}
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

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 pb-2 text-xs shrink-0" style={{ color:sub }}>
        <Voce colore={`color-mix(in srgb, ${GREEN} 35%, transparent)`} testo={t.libereBreve} numero={2}/>
        <Voce colore={RED} testo={t.legendaTua}/>
        <Voce colore="var(--secondary)" testo={t.legendaPiena} numero="–"/>
        <span className="w-full">{t.toccaTurno}</span>
      </div>

      <div ref={scorri} className="relative flex-1 overflow-y-auto px-2 pb-6">
        <div className="grid gap-1 sticky top-0 z-[2] py-1" style={{ gridTemplateColumns:colonne, background:"var(--background)" }}>
          <span/>
          {ORDINE_GIORNI.map((giorno) => {
            const isToday = giorno===TODAY_DOW;
            const isPast  = RANGO_GIORNI[giorno]<RANGO_GIORNI[TODAY_DOW];
            // Il lunedì spostato in fondo durante l'anteprima è l'unico giorno
            // la cui data non segue quella prima: lo dice anche a parole.
            const prossima = giorno===0 && ANTEPRIMA_LUNEDI;
            return (
              <div key={giorno} className="flex flex-col items-center py-1 rounded-xl"
                style={{ background:isToday?RED:"transparent", color:isToday?RED_FG:prossima?ORANGE_T:fg, opacity:isPast?0.45:1 }}>
                <span className="text-[11px] font-medium leading-tight">{t.days[giorno]}</span>
                <span className="text-base font-bold leading-tight tabular-nums">{DAYS_DATE[giorno]}</span>
                {prossima && <span className="text-[7px] font-bold uppercase text-center leading-none">{t.prossimaSettimana}</span>}
              </div>
            );
          })}
        </div>

        {TIME_SLOTS.map((slot, si) => (
          <div key={slot.start} ref={si===CUR_SLOT ? rigaAdesso : undefined}>
            {(si === 0 || fasciaDi(si) !== fasciaDi(si - 1)) && (
              <h3 className="text-sm font-bold mt-3 mb-1 px-1" style={{ color:fg }}>{t.fasce[fasciaDi(si)]}</h3>
            )}
            <div className="grid gap-1 mb-1" style={{ gridTemplateColumns:colonne }}>
              <span className="self-center text-right pr-1 text-xs tabular-nums"
                style={{ color:si===CUR_SLOT?RED:sub, fontWeight:si===CUR_SLOT?700:500 }}>{slot.start}</span>
              {ORDINE_GIORNI.map((dayIdx) => {
                const prenotate = week[dayIdx]?.[si];
                const { libere, guaste, mie } = riassuntoTurno(prenotate, status, washIds, sessionRoom);
                const isCur  = dayIdx===TODAY_DOW && si===CUR_SLOT;
                const isPast = RANGO_GIORNI[dayIdx]<RANGO_GIORNI[TODAY_DOW] || (dayIdx===TODAY_DOW && si<CUR_SLOT);
                const occupate = Object.keys(prenotate ?? {}).length;
                // Passato e vuoto: niente da fare. Passato e occupato si apre,
                // per poter cancellare.
                const apribile = !isPast || occupate > 0;
                const contenuto = mie ? t.tu : isPast ? (occupate ? "•" : "") : libere ? libere : guaste ? <AlertTriangle size={14}/> : "–";
                const aspetto =
                  mie ? { background:RED, color:RED_FG }
                  : isPast ? { background:occupate ? "var(--secondary)" : "transparent", color:sub }
                  // Piu' libere, verde piu' pieno: la settimana si legge a colpo d'occhio.
                  : libere ? { background:`color-mix(in srgb, ${GREEN} ${Math.round(10 + 28 * libere / washIds.length)}%, transparent)`, color:GREEN_T }
                  : guaste ? { background:`color-mix(in srgb, ${OOS_C} 12%, transparent)`, color:OOS_T }
                  : { background:"var(--secondary)", color:sub };
                return (
                  <button key={dayIdx} disabled={!apribile}
                    onClick={() => setSlotDetail({ dayIdx, slotIdx:si })}
                    aria-label={`${t.days[dayIdx]} ${DAYS_DATE[dayIdx]} ${slot.start}: ${mie ? t.legendaTua : libere ? `${libere} ${t.libereBreve}` : guaste ? t.guastaBreve : t.legendaPiena}`}
                    className="min-w-0 h-11 rounded-lg flex items-center justify-center text-base font-bold tabular-nums border-2 transition-all active:scale-95"
                    style={{ ...aspetto, borderColor:isCur ? RED : "transparent", opacity:isPast ? 0.5 : 1, cursor:apribile?"pointer":"default" }}>
                    {contenuto}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});

function Voce({ colore, testo, numero }: { colore: string; testo: string; numero?: number | string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden="true" className="size-4 rounded flex items-center justify-center text-[10px] font-bold" style={{ background:colore }}>{numero}</span>
      {testo}
    </span>
  );
}
