import { memo, useState } from "react";
import { Printer } from "lucide-react";
import { usePairs, useMediaQuery } from "../../hooks";
import { useSlotActions } from "./hooks";
import { fasciaDi } from "./turni";
import { BookModal, type BookTarget } from "./BookModal";
import { ModifyModal, type ModifyTarget } from "./ModifyModal";
import { SlotDetailSheet, type SlotDetailTarget } from "./SlotDetailSheet";
import { FoglioSettimana } from "./FoglioSettimana";
import { IntestazioneVista } from "./IntestazioneVista";
import { Toast } from "../../panels/Toast";
import { TIME_SLOTS, TODAY_DOW, CUR_SLOT, PREV_SLOT, DAYS_DATE, isPastBooking, machinesFor, ORDINE_GIORNI, RANGO_GIORNI, ANTEPRIMA_LUNEDI, type WeekData, type StatusData } from "../../modello";
import { T, type Lang } from "../../i18n";
import { pianoDi, colorePiano, numeroCamera } from "../../piani";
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
  const [slotDetail, setSlotDetail]   = useState<SlotDetailTarget | null>(null);
  const { toast, toastUndo, confirmBooking: bookSlot, deleteBooking: clearSlot, closeToast } = useSlotActions({ lang, week, onBook, onClear });
  const [stampaAperta, setStampaAperta] = useState(false);

  const fg  = "var(--foreground)";
  const sub = "var(--gray-accessible-text)";
  const div = "var(--border)";

  // Le colonne si dividono la larghezza disponibile, su qualunque schermo.
  //
  // Su mobile avevano larghezza fissa (68px) e la griglia scorreva in
  // orizzontale: sette giorni da 68 più la colonna delle ore fanno 524px, e su
  // un telefono da 375 restavano fuori sabato e DOMENICA. Fuori dallo schermo,
  // senza niente che lo dicesse: la settimana sembrava finire il venerdì, e la
  // domenica la trovava solo chi provava a trascinare per curiosità. È il
  // giorno in cui la lavanderia è più libera, per giunta.
  //
  // Adesso i sette giorni ci stanno sempre. Il prezzo è che su 375px ogni
  // colonna vale ~48px e le pastiglie con la camera sono piccole — ma una
  // pastiglia piccola si legge, un giorno fuori schermo no.
  const isDesktop = useMediaQuery("(min-width: 768px)");

  // La colonna delle ore si stringe su mobile: ogni pixel che le si toglie è
  // un pixel che va ai giorni, ed è la parte che si legge meno.
  const TIME_W = isDesktop ? 60 : 38;
  const ROW_H  = isDesktop ? 76 : 60;

  const dayCol = { flex: "1 1 0", minWidth: 0 } as const;

  const fsDay   = isDesktop ? "text-[11px]" : "text-[9px]";
  const fsSlot  = isDesktop ? "text-[11px]" : "text-[9px]";
  const fsChip  = isDesktop ? "text-[11px]" : "text-[8px]";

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

      <div className="flex-1 overflow-auto">
        <div style={{ width: "100%" }}>

          {/* Stesso aspetto della striscia dei giorni del Giornaliero (Giorni.tsx),
              ma non si sceglie niente: sono le intestazioni delle colonne. */}
          <div className="flex py-2 px-[5px]" style={{ position:"sticky", top:0, zIndex:3, background:"var(--background)", borderBottom:`1px solid ${div}` }}>
            <div style={{ width:TIME_W, flexShrink:0 }} className="flex items-end justify-center pb-2">
              <span className={`${fsDay} font-mono uppercase`} style={{ color:sub }}>{t.now}</span>
            </div>
            {ORDINE_GIORNI.map((giorno) => {
              const isToday = giorno===TODAY_DOW;
              const isPast  = RANGO_GIORNI[giorno]<RANGO_GIORNI[TODAY_DOW];
              // Il lunedì spostato in fondo durante l'anteprima è l'unico
              // giorno la cui data non segue in ordine quella prima: lo dice
              // anche a parole, non solo con la posizione.
              const prossima = giorno===0 && ANTEPRIMA_LUNEDI;
              return (
                <div key={giorno} className="px-0.5" style={dayCol}>
                  <div className="h-full flex flex-col items-center justify-start min-h-[56px] py-2 rounded-2xl"
                    style={{ background:isToday?RED:"transparent", color:isToday?RED_FG:prossima?ORANGE_T:fg, opacity:!isToday && isPast?0.4:1 }}>
                    <span className="text-[11px] font-medium leading-none mb-1" style={{ color:isToday||prossima?"inherit":sub }}>{t.days[giorno]}</span>
                    <span className="text-lg font-bold leading-none tabular-nums">{DAYS_DATE[giorno]}</span>
                    {prossima && <span className="text-[8px] font-bold uppercase leading-none mt-1 text-center">{t.prossimaSettimana}</span>}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Stessa suddivisione del Giornaliero: un titolo per fascia e una card per turno. */}
          {TIME_SLOTS.map((slot, si) => (
            <div key={slot.start} className="px-1">
              {(si === 0 || fasciaDi(si) !== fasciaDi(si - 1)) && (
                <h3 className="text-sm font-bold mt-4 mb-2 px-1" style={{ color:fg }}>{t.fasce[fasciaDi(si)]}</h3>
              )}
              <div className="flex rounded-2xl border mb-2 overflow-hidden"
                style={{ background:"var(--card)", borderColor:si===CUR_SLOT ? RED : div }}>
              <div style={{ width:TIME_W, flexShrink:0, minHeight:ROW_H }} className="flex flex-col items-center pt-1.5">
                <span className={`${fsSlot} font-bold tabular-nums`} style={{ color:fg }}>{slot.start}</span>
                <span className={`${fsSlot} tabular-nums`} style={{ color:sub }}>{slot.end}</span>
                {si===CUR_SLOT  && <span className={`${fsSlot} font-bold`} style={{ color:RED }}>{t.now}</span>}
                {si===PREV_SLOT && <span className={`${fsSlot} font-bold`} style={{ color:ORANGE_T }}>{t.prev}</span>}
              </div>

              {ORDINE_GIORNI.map((dayIdx) => {
                const dayData  = week[dayIdx] ?? {};
                const slotData = dayData[si] ?? {};
                // Nell'ordine delle lavatrici (A, B, C), non in quello delle chiavi.
                const rooms    = washIds.filter((mid) => slotData[mid]).map((mid) => [mid, slotData[mid]] as const);
                const isToday  = dayIdx===TODAY_DOW;
                const isPastDay= RANGO_GIORNI[dayIdx]<RANGO_GIORNI[TODAY_DOW];
                const isCur    = isToday && si===CUR_SLOT;
                const isPast   = isPastDay || (isToday && si<CUR_SLOT);
                // Un turno passato resta apribile solo se c'e' gia' qualcuno
                // dentro: e' l'unico modo di raggiungere "Elimina" da questa
                // vista per un turno che non c'e' piu' nell'elenco attivo
                // della Dashboard. Una cella passata e vuota invece non porta
                // a niente: non si puo' prenotare nel passato.
                const apribile = !isPast || rooms.length > 0;

                return (
                  <button key={dayIdx} disabled={!apribile}
                    aria-label={`${t.days[dayIdx]} ${DAYS_DATE[dayIdx]} ${slot.start}${rooms.map(([mid, room]) => `, ${mid[2]} ${numeroCamera(room)}`).join("")}`}
                    onClick={()=>setSlotDetail({ dayIdx, slotIdx:si })}
                    className={`relative flex flex-col justify-start pt-1 gap-0.5 text-left transition-colors border-l ${isDesktop ? "px-1.5 hover:brightness-95" : "px-1"}`}
                    style={{ ...dayCol, minHeight:ROW_H, background:isCur?`color-mix(in srgb, var(--primary) 8%, transparent)`:"transparent", borderColor:div, opacity:isPast?0.38:1, cursor:apribile?"pointer":"default" }}>
                    {rooms.map(([mid, room]) => {
                      const isMe = !!sessionRoom && room === sessionRoom;
                      // Vedi DaySchedule: anche sulla propria camera si vede
                      // il piano, molto piu' saturo, invece del rosso pieno
                      // che si confondeva col resto dell'app. Il rosso resta
                      // solo dove non c'e' un piano riconoscibile.
                      const piano = pianoDi(room);
                      return (
                        <div key={mid} className={`rounded-md flex items-center gap-1 w-full border ${isDesktop ? "px-1.5 py-1" : "px-1 py-0.5"}`}
                          style={{
                            // Mescolato col bianco (vedi DaySchedule): resta un
                            // pastello chiaro qualunque sia il colore del piano
                            // o il tema, cosi' il numero nero sotto si legge
                            // sempre — mescolato con var(--secondary) restava
                            // scuro in tema scuro, e il nero ci si perdeva.
                            background: piano ? `color-mix(in srgb, ${colorePiano(piano)} ${isMe?72:32}%, white)` : isMe ? RED : "var(--secondary)",
                            borderColor: piano ? colorePiano(piano) : isMe ? RED : "var(--border)",
                          }}>
                          <span className={`${fsChip} font-mono font-bold shrink-0`} style={{ color:piano?"#111":isMe?RED_FG:sub }}>{mid[2]}</span>
                          {/* Nero, non il colore del piano: colorato si leggeva
                              male sui piani chiari (il giallo su se stesso). */}
                          <span className={`${fsChip} font-mono truncate`} style={{ color:piano?"#111":isMe?RED_FG:fg }}>{numeroCamera(room)}</span>
                        </div>
                      );
                    })}
                  </button>
                );
              })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});
