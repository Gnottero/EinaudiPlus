import { memo, useState } from "react";
import { usePairs } from "../../hooks";
import { useSlotActions } from "./hooks";
import { Star } from "lucide-react";
import { Giorni } from "../resident-shared/Giorni";
import { fasciaDi } from "./turni";
import { CasellaLavatrice } from "./CasellaLavatrice";
import { BookModal, type BookTarget } from "./BookModal";
import { ModifyModal, type ModifyTarget } from "./ModifyModal";
import { IntestazioneVista } from "./IntestazioneVista";
import { Toast } from "../../panels/Toast";
import { TIME_SLOTS, TODAY_DOW, CUR_SLOT, PREV_SLOT, DAYS_DATE, machinesFor, ORDINE_GIORNI, RANGO_GIORNI, ANTEPRIMA_LUNEDI, type WeekData, type StatusData, type Fav } from "../../modello";
import { T, type Lang } from "../../i18n";
import { RED, ORANGE, ORANGE_T, type Theme } from "../../tema";

// ─── Day Schedule ──────────────────────────────────────────────────────────────

export const DaySchedule = memo(function DaySchedule({ lang, week, status, roomNumber: sessionRoom, favs, onToggleFav, onBook, onClear, isAdmin, onScreen }: {
  theme: Theme; lang: Lang; week: WeekData; status: StatusData; roomNumber: string;
  favs: Fav[]; onToggleFav: (day:number, slot:number)=>void;
  onBook: (day:number, slot:number, machine:string, room:string, note?:string)=>Promise<void>;
  onClear: (day:number, slot:number, machine:string)=>Promise<void>;
  isAdmin: boolean;
  onScreen: (i: number) => void;
}) {
  const t = T[lang];
  const pairs = usePairs();
  const [selDay, setSelDay]       = useState(TODAY_DOW);
  const [target, setTarget]       = useState<BookTarget | null>(null);
  const [modTarget, setModTarget] = useState<ModifyTarget | null>(null);
  const { toast, toastUndo, confirmBooking: bookSlot, deleteBooking: clearSlot, closeToast } = useSlotActions({ lang, week, onBook, onClear });

  // Oggi i turni gia' finiti stanno dietro un pulsante (resta il precedente,
  // per vedere chi aveva le macchine): si apre su cio' che si puo' prenotare.
  const [tutti, setTutti] = useState(false);
  const nascosti = selDay === TODAY_DOW && !tutti ? Math.max(0, CUR_SLOT - 1) : 0;

  const sub = "var(--gray-accessible-text)";
  const div = "var(--border)";
  const dayData = week[selDay] ?? {};

  const washIds = machinesFor(pairs).washers;

  function confirmBooking(room: string, note?: string) {
    if (!target) return;
    const ti = target;
    setTarget(null);
    return bookSlot(selDay, ti.slotIdx, ti.machineId, room, note);
  }

  function deleteBooking() {
    if (!modTarget) return;
    const mt = modTarget;
    setModTarget(null);
    return clearSlot(mt.dayIdx, mt.slotIdx, mt.machineId, mt.currentRoom);
  }

  // Nessun tetto di larghezza, come la Settimana (vedi WeekView.tsx): un
  // limite qui lasciava vuoto ai lati esattamente come lo lasciava lì prima
  // di toglierlo. Le colonne sono solo le lavatrici (2-3), non sette giorni,
  // ma è la stessa scelta: più spazio hanno, più sono leggibili, e il
  // contenitore esterno non deve restare vuoto ai lati di un contenuto più
  // stretto.
  return (
    <div className="flex flex-col h-full w-full">
      {toast     && <Toast msg={toast} onClose={closeToast} undo={toastUndo ? { label: t.cancel, onUndo: toastUndo } : undefined}/>}
      {target    && <BookModal target={{...target,dayIdx:selDay}} bookings={week} status={status} isDark={false} lang={lang} myRoom={sessionRoom} isAdmin={isAdmin} onConfirm={confirmBooking} onClose={()=>setTarget(null)}/>}
      {modTarget && (
        <ModifyModal
          target={modTarget} isDark={false} lang={lang} isAdmin={isAdmin}
          onEdit={()=>{ setTarget({ slotIdx:modTarget.slotIdx, machineId:modTarget.machineId, dayIdx:modTarget.dayIdx, prefillRoom:modTarget.currentRoom }); setModTarget(null); }}
          onDelete={deleteBooking}
          onClose={()=>setModTarget(null)}
        />
      )}

      <IntestazioneVista lang={lang} screen={1} onScreen={onScreen} titolo={t.daily}/>

      <div className="px-5 pb-3 shrink-0 border-b" style={{ borderColor:div }}>
        <Giorni ordine={ORDINE_GIORNI} scelto={selDay} oggi={TODAY_DOW} nomi={t.days} date={DAYS_DATE}
          passato={(g) => RANGO_GIORNI[g] < RANGO_GIORNI[TODAY_DOW]}
          nota={(g) => (g === 0 && ANTEPRIMA_LUNEDI ? t.prossimaSettimana : undefined)}
          onScegli={setSelDay}/>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-6">
        {nascosti > 0 && (
          <button onClick={() => setTutti(true)} className="w-full mt-3 min-h-[44px] rounded-2xl text-sm font-semibold"
            style={{ background:"var(--secondary)", color:sub }}>
            {t.turniPrecedenti} ({nascosti})
          </button>
        )}
        {TIME_SLOTS.map((slot, si) => {
          if (si < nascosti) return null;
          const isCur  = si===CUR_SLOT  && selDay===TODAY_DOW;
          const isPrev = si===PREV_SLOT && selDay===TODAY_DOW;
          const isPast = RANGO_GIORNI[selDay]<RANGO_GIORNI[TODAY_DOW] || (selDay===TODAY_DOW && si<CUR_SLOT);
          const isFav  = favs.some((f) => f.day === selDay && f.slot === si);
          const apreFascia = si === nascosti || fasciaDi(si) !== fasciaDi(si - 1);
          return (
            <div key={slot.start}>
              {apreFascia && <h3 className="text-sm font-bold mt-4 mb-2 px-1" style={{ color:"var(--foreground)" }}>{t.fasce[fasciaDi(si)]}</h3>}
              <div className="rounded-2xl border p-3 mb-2"
                style={{ background:"var(--card)", borderColor:isCur ? RED : div, opacity:isPast ? 0.65 : 1 }}>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="text-base font-bold tabular-nums" style={{ color:"var(--foreground)" }}>
                    {slot.start}<span className="font-medium" style={{ color:sub }}> – {slot.end}</span>
                    {isCur  && <span className="ml-2 text-xs font-bold" style={{ color:RED }}>{t.now}</span>}
                    {isPrev && <span className="ml-2 text-xs font-bold" style={{ color:ORANGE_T }}>{t.prev}</span>}
                  </p>
                  <button onClick={()=>onToggleFav(selDay, si)} aria-pressed={isFav} aria-label={`${t.favorites}: ${slot.start}`}
                    className="size-10 -my-2 -mr-1.5 flex items-center justify-center shrink-0">
                    <Star size={18} style={{ color:isFav?ORANGE:sub, fill:isFav?ORANGE:"none", opacity:isFav?1:0.45 }}/>
                  </button>
                </div>
                <div className="grid gap-2" style={{ gridTemplateColumns:`repeat(${Math.min(washIds.length, 4)}, minmax(0, 1fr))` }}>
                  {washIds.map((mid) => {
                    const room = dayData[si]?.[mid];
                    return (
                      <CasellaLavatrice key={mid} lang={lang} mid={mid} room={room} myRoom={sessionRoom} isPast={isPast} status={status}
                        quando={slot.start}
                        onClick={() => room
                          ? setModTarget({ dayIdx:selDay, slotIdx:si, machineId:mid, currentRoom:room })
                          : setTarget({ slotIdx:si, machineId:mid })}/>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
