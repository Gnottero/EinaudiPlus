import { RED, RED_FG, ORANGE_T, SUB, FG, CHIP } from "../../tema";

// La striscia dei sette giorni, uguale in ogni pagina di prenotazione.
export function Giorni({ ordine, scelto, oggi, nomi, date, passato, nota, onScegli }: {
  /** Indici dei giorni (0 = lunedi') nell'ordine in cui mostrarli. */
  ordine: readonly number[]; scelto: number; oggi: number;
  nomi: readonly string[]; date: readonly number[];
  passato: (giorno: number) => boolean;
  /** Etichetta sotto un giorno particolare (es. "settimana prossima"). */
  nota?: (giorno: number) => string | undefined;
  onScegli: (giorno: number) => void;
}) {
  return (
    <div className="grid grid-cols-7 gap-1">
      {ordine.map((g) => {
        const attivo = g === scelto;
        const extra = nota?.(g);
        return (
          <button key={g} onClick={() => onScegli(g)} aria-pressed={attivo}
            aria-label={`${nomi[g]} ${date[g]}${extra ? `, ${extra}` : ""}`}
            className="flex flex-col items-center justify-start min-h-[56px] py-2 rounded-2xl transition-colors"
            style={{
              background: attivo ? RED : g === oggi ? CHIP : "transparent",
              color: attivo ? RED_FG : extra ? ORANGE_T : FG,
              opacity: !attivo && passato(g) ? 0.4 : 1,
            }}>
            <span className="text-[11px] font-medium leading-none mb-1" style={{ color: attivo || extra ? "inherit" : SUB }}>{nomi[g]}</span>
            <span className="text-lg font-bold leading-none tabular-nums">{date[g]}</span>
            {extra && <span className="text-[8px] font-bold uppercase leading-none mt-1 text-center">{extra}</span>}
          </button>
        );
      })}
    </div>
  );
}
