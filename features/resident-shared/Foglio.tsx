import { useEffect } from "react";
import { X } from "lucide-react";
import { SUB, FG, CHIP } from "../../tema";

// Il foglio dal basso di ogni prenotazione (lavanderia, sale, polivalente):
// testa e piede fissi, centro scorrevole (vedi .foglio-modale in style.css).
export function Foglio({ titolo, sopra, chiudi, onClose, children, piede }: {
  titolo: React.ReactNode; sopra?: React.ReactNode;
  /** Etichetta del pulsante di chiusura, per chi usa uno screen reader. */
  chiudi: string; onClose: () => void;
  children: React.ReactNode; piede?: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-40 flex items-end" style={{ background:"rgba(0,0,0,0.6)" }} onClick={onClose}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}
        className="foglio-modale w-full rounded-t-3xl md:max-w-lg md:mx-auto" style={{ background:"var(--background)" }}>
        <div className="foglio-modale__testa flex items-start justify-between gap-3 px-5 pt-3 pb-4">
          <div className="min-w-0">
            <h2 className="text-xl font-bold leading-tight" style={{ color:FG }}>{titolo}</h2>
            {sopra && <p className="text-sm mt-1" style={{ color:SUB }}>{sopra}</p>}
          </div>
          <button onClick={onClose} aria-label={chiudi} className="size-11 rounded-full flex items-center justify-center shrink-0"
            style={{ color:SUB, background:CHIP }}><X size={18}/></button>
        </div>
        <div className="foglio-modale__corpo px-5 pb-6">{children}</div>
        {piede && <div className="foglio-modale__piede px-5 pt-3 pb-6">{piede}</div>}
      </div>
    </div>
  );
}
