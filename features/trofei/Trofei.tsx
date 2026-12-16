import { useEffect, useState } from "react";
import { Trophy, Lock } from "lucide-react";
import { TROFEI, leggi, type Grado, type Trofeo } from "./trofei";

// shortcut: titoli e descrizioni solo in italiano; spostarli in lingue/ se li si vuole tradotti.

const COLORE: Record<Grado, string> = { bronzo: "#b0713a", argento: "#8e9aa6", oro: "#d4a017", platino: "#5aa9d6" };

export default function Trofei({ camera }: { camera: string | null }) {
  const stats = leggi(camera);
  const presi = TROFEI.filter((t) => stats.presi[t.id]).length;
  const sub = "var(--gray-accessible-text)";
  return (
    <div className="h-full overflow-y-auto px-5 pt-4 pb-6">
      <h2 className="text-base font-bold" style={{ color: "var(--foreground)" }}>Trofei</h2>
      <p className="text-sm mb-3" style={{ color: sub }}>{presi} di {TROFEI.length} sbloccati · contati su questo dispositivo</p>
      <ul className="flex flex-col gap-2">
        {TROFEI.map((t) => {
          const preso = !!stats.presi[t.id];
          const fatto = Math.min(t.meta, t.conta(stats));
          return (
            <li key={t.id} className="flex items-center gap-3 rounded-2xl border p-3" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
              <span className="size-11 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: `color-mix(in srgb, ${COLORE[t.grado]} 18%, transparent)`, color: preso ? COLORE[t.grado] : sub }}>
                {preso ? <Trophy size={22}/> : <Lock size={18}/>}
              </span>
              <div className="min-w-0 flex-1" style={{ opacity: preso ? 1 : 0.7 }}>
                <p className="text-sm font-bold" style={{ color: "var(--foreground)" }}>{t.titolo}</p>
                <p className="text-xs" style={{ color: sub }}>{t.descrizione}</p>
                {!preso && t.meta > 1 && <progress className="w-full h-1.5 mt-1" style={{ accentColor: "var(--primary)" }} max={t.meta} value={fatto} aria-label={`${fatto} di ${t.meta}`}/>}
              </div>
              <span className="text-[10px] font-bold uppercase shrink-0" style={{ color: COLORE[t.grado] }}>{t.grado}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** La notifica "Trofeo sbloccato": una alla volta, in alto, quattro secondi l'una. */
export function PopupTrofeo() {
  const [coda, setCoda] = useState<Trofeo[]>([]);
  useEffect(() => {
    const arrivo = (e: Event) => setCoda((c) => [...c, ...(e as CustomEvent<Trofeo[]>).detail]);
    window.addEventListener("trofeo", arrivo);
    return () => window.removeEventListener("trofeo", arrivo);
  }, []);
  const t = coda[0];
  useEffect(() => {
    if (!t) return;
    const timer = setTimeout(() => setCoda((c) => c.slice(1)), 4000);
    return () => clearTimeout(timer);
  }, [t]);
  return (
    <div role="status" className="fixed top-3 right-3 z-[70] pointer-events-none max-w-[calc(100vw-1.5rem)]">
      {t && (
        <div key={t.id} className="trofeo-popup flex items-center gap-3 rounded-full pl-2 pr-5 py-2 shadow-2xl" style={{ background: "#1c1c22", color: "#fff" }}>
          <span className="size-10 rounded-full flex items-center justify-center shrink-0" style={{ background: COLORE[t.grado] }}><Trophy size={20}/></span>
          <div className="min-w-0">
            <p className="text-[11px] opacity-70">Trofeo sbloccato!</p>
            <p className="text-sm font-bold">{t.titolo}</p>
          </div>
        </div>
      )}
    </div>
  );
}
