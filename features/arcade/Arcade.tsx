import { useEffect, useRef, useState } from "react";
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { MAPPA, muro, nuovaPartita, passo, type Dir } from "./gioco";
import { registra, leggi } from "../trofei/trofei";
import Poker from "./Poker";

// shortcut: testi solo in italiano; spostarli in lingue/ se li si vuole tradotti.

const CELLA = 24;
const W = MAPPA[0].length * CELLA, H = MAPPA.length * CELLA;
const TASTI: Record<string, Dir> = { ArrowUp: "su", ArrowDown: "giu", ArrowLeft: "sx", ArrowRight: "dx", w: "su", s: "giu", a: "sx", d: "dx" };
const COLORI = ["#a3a3a3", "#c4a484", "#9d8fc7"];

function Calzino({ camera }: { camera: string | null }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const gioco = useRef(nuovaPartita());
  const tocco = useRef<{ x: number; y: number } | null>(null);
  const [vista, setVista] = useState({ punti: 0, vite: 3, livello: 1 });
  const [record, setRecord] = useState(() => leggi(camera).record);
  const [partita, setPartita] = useState(0);

  const vai = (d: Dir) => { gioco.current.calzino.voglio = d; };

  useEffect(() => {
    const onTasto = (e: KeyboardEvent) => {
      const d = TASTI[e.key];
      if (!d || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      vai(d);
    };
    window.addEventListener("keydown", onTasto);
    return () => window.removeEventListener("keydown", onTasto);
  }, []);

  useEffect(() => {
    const ctx = tela.current?.getContext("2d");
    if (!ctx) return;
    function disegna() {
      const s = gioco.current;
      const c = ctx!;
      const cerchio = (x: number, y: number, r: number, colore: string) => {
        c.fillStyle = colore; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      };
      const centro = (n: number) => n * CELLA + CELLA / 2;
      c.fillStyle = "#101828"; c.fillRect(0, 0, W, H);
      MAPPA.forEach((riga, y) => [...riga].forEach((_, x) => {
        if (!muro(x, y)) return;
        c.fillStyle = "#1f6f8b"; c.beginPath();
        // roundRect manca su Safari < 16 (iPhone 6s/7): li' gli angoli restano vivi.
        if (c.roundRect) c.roundRect(x * CELLA + 2, y * CELLA + 2, CELLA - 4, CELLA - 4, 6);
        else c.rect(x * CELLA + 2, y * CELLA + 2, CELLA - 4, CELLA - 4);
        c.fill();
      }));
      s.bolle.forEach((morbida, k) => {
        const [x, y] = k.split(",").map(Number);
        cerchio(centro(x), centro(y), morbida ? 7 : 3, morbida ? "#ff7ab6" : "#bfe9ff");
      });
      s.pelucchi.forEach((p, i) => {
        const x = centro(p.x), y = centro(p.y), colore = s.morbido > 0 ? "#ff7ab6" : COLORI[i];
        for (let a = 0; a < 7; a++) cerchio(x + Math.cos(a * 0.9) * 6, y + Math.sin(a * 0.9) * 6, 5, colore);
        cerchio(x, y, 7, colore);
        for (const dx of [-3, 3]) { cerchio(x + dx, y - 2, 2.5, "#fff"); cerchio(x + dx, y - 2, 1.2, "#000"); }
      });
      // Il calzino e' disegnato a mano: un'emoji dipende dai font del telefono.
      const x = centro(s.calzino.x), y = centro(s.calzino.y);
      const tratto = (colore: string, spessore: number, punti: [number, number][]) => {
        c.strokeStyle = colore; c.lineWidth = spessore; c.lineCap = "round"; c.lineJoin = "round";
        c.beginPath(); punti.forEach(([px, py], i) => (i ? c.lineTo(x + px, y + py) : c.moveTo(x + px, y + py))); c.stroke();
      };
      const verso = s.calzino.dir === "sx" ? -1 : 1;
      tratto("#ffd447", 9, [[-3 * verso, -6], [-3 * verso, 3], [5 * verso, 5]]);
      tratto("#e11d2a", 2, [[-7 * verso, -6], [verso, -6]]);
    }
    disegna();
    const timer = setInterval(() => {
      const s = gioco.current;
      if (document.hidden || s.vite <= 0) return;
      const prima = { pelucchi: s.pelucchiPresi, livello: s.livello, punti: s.punti };
      passo(s);
      disegna();
      setVista((v) => (v.punti === s.punti && v.vite === s.vite && v.livello === s.livello ? v : { punti: s.punti, vite: s.vite, livello: s.livello }));
      const pelucchi = s.pelucchiPresi - prima.pelucchi, livelli = s.livello - prima.livello;
      // Si scrive solo quando succede qualcosa da ricordare, non a ogni bolla.
      if (pelucchi || livelli || s.vite <= 0 || (prima.punti < 3000 && s.punti >= 3000)) {
        registra(camera, (st) => { st.pelucchi += pelucchi; st.livelli += livelli; st.record = Math.max(st.record, s.punti); });
        setRecord((r) => Math.max(r, s.punti));
      }
    }, Math.max(100, 190 - vista.livello * 15));
    return () => clearInterval(timer);
  }, [camera, partita, vista.livello]);

  // Uscendo a meta' partita il record non va perso.
  useEffect(() => () => {
    const punti = gioco.current.punti;
    if (punti) registra(camera, (st) => { st.record = Math.max(st.record, punti); });
  }, [camera]);

  function ricomincia() {
    gioco.current = nuovaPartita();
    setVista({ punti: 0, vite: 3, livello: 1 });
    setPartita((n) => n + 1);
  }

  const Tasto = ({ d, icona: Icona, nome, posto }: { d: Dir; icona: typeof ChevronUp; nome: string; posto: string }) => (
    <button onPointerDown={() => vai(d)} onClick={() => vai(d)} aria-label={nome}
      className={`size-14 rounded-2xl flex items-center justify-center active:scale-95 ${posto}`}
      style={{ background: "var(--secondary)", color: "var(--foreground)", touchAction: "none" }}>
      <Icona size={26}/>
    </button>
  );

  const fg = "var(--foreground)";
  return (
    <>
      <div className="w-full max-w-[360px]">
        <h2 className="text-base font-bold" style={{ color: fg }}>Calzino in fuga</h2>
        <p className="text-xs" style={{ color: "var(--gray-accessible-text)" }}>Raccogli le bolle, scappa dai pelucchi. L'ammorbidente rosa li rende innocui.</p>
        <p className="flex justify-between text-sm font-bold tabular-nums mt-2" style={{ color: fg }}>
          <span>Punti {vista.punti}</span><span>Livello {vista.livello}</span><span>Vite {Math.max(0, vista.vite)}</span><span>Record {Math.max(record, vista.punti)}</span>
        </p>
      </div>
      <div className="relative w-full max-w-[360px]">
        <canvas ref={tela} width={W} height={H} className="w-full rounded-2xl" style={{ touchAction: "none" }}
          role="img" aria-label="Campo di gioco: si muove con le frecce, i tasti WASD, uno scorrimento del dito o i pulsanti sotto"
          onPointerDown={(e) => { tocco.current = { x: e.clientX, y: e.clientY }; }}
          onPointerUp={(e) => {
            const da = tocco.current;
            if (!da) return;
            const dx = e.clientX - da.x, dy = e.clientY - da.y;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
            vai(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "dx" : "sx") : (dy > 0 ? "giu" : "su"));
          }}/>
        {vista.vite <= 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl" style={{ background: "rgba(0,0,0,.7)", color: "#fff" }}>
            <p className="text-lg font-bold">Calzino disperso</p>
            <button onClick={ricomincia} className="rounded-xl px-4 min-h-[44px] text-sm font-semibold" style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>Gioca ancora</button>
          </div>
        )}
      </div>
      <div className="grid grid-cols-3 gap-1">
        <Tasto d="su" icona={ChevronUp} nome="Su" posto="col-start-2"/>
        <Tasto d="sx" icona={ChevronLeft} nome="Sinistra" posto="col-start-1"/>
        <Tasto d="giu" icona={ChevronDown} nome="Giù" posto="col-start-2"/>
        <Tasto d="dx" icona={ChevronRight} nome="Destra" posto="col-start-3"/>
      </div>
    </>
  );
}

export default function Arcade({ camera }: { camera: string | null }) {
  const [gioco, setGioco] = useState<"calzino" | "poker">("calzino");
  return (
    <div className="h-full overflow-y-auto px-5 pt-4 pb-6 flex flex-col items-center gap-3">
      <div className="segmenti w-full max-w-[360px] shrink-0" role="group" aria-label="Gioco">
        <button aria-pressed={gioco === "calzino"} onClick={() => setGioco("calzino")}>Calzino in fuga</button>
        <button aria-pressed={gioco === "poker"} onClick={() => setGioco("poker")}>Poker del bucato</button>
      </div>
      {gioco === "calzino" ? <Calzino camera={camera}/> : <Poker/>}
    </div>
  );
}
