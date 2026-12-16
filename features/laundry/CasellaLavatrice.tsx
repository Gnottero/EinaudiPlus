import { Plus, AlertTriangle } from "lucide-react";
import { type StatusData } from "../../modello";
import { T, type Lang } from "../../i18n";
import { pianoDi, colorePiano, numeroCamera } from "../../piani";
import { RED, RED_FG, OOS_C, OOS_T, GREEN } from "../../tema";

// La casella di una lavatrice in un turno, la stessa nel Giornaliero e nella
// Settimana. `stretta` e' per la Settimana su telefono: sette giorni in 375px
// non lasciano posto a "Lav A" e "Libera", restano lettera e "+".
export function CasellaLavatrice({ lang, mid, room, myRoom, isPast, status, quando, stretta, onClick }: {
  lang: Lang; mid: string; room?: string; myRoom: string; isPast: boolean; status: StatusData;
  quando: string; stretta?: boolean; onClick: () => void;
}) {
  const t    = T[lang];
  const sub  = "var(--gray-accessible-text)";
  const isMe = !!myRoom && room === myRoom;
  const rotta = !room && !isPast && (status[mid] === "oos" || status["D-" + mid[2]] === "oos");
  // Il colore del piano dice chi e'; la propria prenotazione e'
  // l'unica piena, cosi' si trova senza leggere i numeri.
  const piano = room ? pianoDi(room) : null;
  // Un turno passato resta apribile solo se occupato: e' il
  // modo di cancellarlo da qui.
  const spento = !room && isPast;
  return (
    <button disabled={spento} onClick={onClick}
      aria-label={`${quando}, ${t.washerLabel} ${mid[2]}: ${room ? (isMe ? `${t.tu}, ${numeroCamera(room)}` : numeroCamera(room)) : rotta ? t.guastaBreve : spento ? "–" : t.free}`}
      className={`min-w-0 min-h-[56px] rounded-xl flex flex-col items-center justify-center gap-0.5 border-2 transition-all active:scale-95 ${stretta ? "px-0" : "px-1"}`}
      style={
        isMe ? { background:RED, borderColor:RED, color:RED_FG }
        : room ? {
            // Mescolato col bianco: pastello chiaro in ogni tema, testo scuro leggibile.
            background: piano ? `color-mix(in srgb, ${colorePiano(piano)} 60%, white)` : "var(--secondary)",
            borderColor: "transparent", color: piano ? "#111" : sub,
          }
        : rotta ? { background:`color-mix(in srgb, ${OOS_C} 8%, transparent)`, borderColor:OOS_C, color:OOS_T }
        : spento ? { background:"transparent", borderColor:"var(--border)", color:sub, cursor:"default" }
        : // Bianco in ogni tema, cosi' non si confonde col verde di un piano; testo verde scuro fisso.
          { background:"#fff", borderColor:GREEN, color:"#14672f" }
      }>
      <span className="text-[11px] font-medium leading-none opacity-80">{stretta ? mid[2] : `${t.lavBreve} ${mid[2]}`}</span>
      <span className={`${stretta ? "text-[11px]" : "text-sm"} font-bold leading-tight truncate max-w-full flex items-center gap-1`}>
        {room ? (isMe ? t.tu : numeroCamera(room))
          : rotta ? <><AlertTriangle size={13}/>{!stretta && t.guastaBreve}</>
          : spento ? "–"
          : <><Plus size={14}/>{!stretta && t.free}</>}
      </span>
    </button>
  );
}
