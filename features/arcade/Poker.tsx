import { useState } from "react";
import { Droplet, Wind, Shirt, SprayCan } from "lucide-react";
import { mazzoMescolato, nomeMano, confronta, cambia, scartiBanco, type Carta } from "./poker";

// shortcut: testi solo in italiano, come il resto dell'arcade.

const Calzino = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path d="M8 2h8v11l-6 7a4 4 0 0 1-6-5l4-4z M8 6h8"/>
  </svg>
);

const Lavatrice = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <rect x="4" y="2" width="16" height="20" rx="2"/><circle cx="12" cy="14" r="5"/><path d="M8 6h.01M11 6h.01" strokeLinecap="round"/>
  </svg>
);

// Dal piu' debole al piu' forte. Ogni carta ha forma e nome, il colore e' solo un di piu'.
const FACCE = [
  { nome: "Bolla", icona: Droplet, colore: "#0369a1" },
  { nome: "Vento", icona: Wind, colore: "#4b5563" },
  { nome: "Calzino", icona: Calzino, colore: "#b45309" },
  { nome: "Maglia", icona: Shirt, colore: "#15803d" },
  { nome: "Spray", icona: SprayCan, colore: "#be185d" },
  { nome: "Lavatrice", icona: Lavatrice, colore: "#6d28d9" },
];

function distribuisci() {
  const mazzo = mazzoMescolato();
  return { mazzo, mia: mazzo.splice(0, 5), banco: mazzo.splice(0, 5), finita: false };
}

/** Il banco: una molletta da bucato con il papillon. */
const Molletta = () => (
  <svg viewBox="0 0 80 100" className="h-24" role="img" aria-label="Molletta, il banco">
    <path d="M26 6h11v88H24q-4 0-3-4z" fill="#d9a566"/>
    <path d="M43 6h11l5 84q1 4-3 4H43z" fill="#c48d4e"/>
    <rect x="18" y="46" width="44" height="7" rx="3.5" fill="#8b949e"/>
    {[31, 49].map((x) => <g key={x}><circle cx={x} cy="24" r="7" fill="#fff"/><circle cx={x} cy="25" r="3" fill="#111"/></g>)}
    <path d="M31 36q9 8 18 0" stroke="#111" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
    <path d="M40 66l-15-8v16zM40 66l15-8v16z" fill="#2f6fed"/>
    <circle cx="40" cy="66" r="4" fill="#1d4bb0"/>
  </svg>
);

const stileCarta = "w-[60px] h-[84px] rounded-lg border-2 flex flex-col items-center justify-center gap-1 text-[10px] font-bold";

const Faccia = ({ carta }: { carta?: Carta }) => {
  if (carta === undefined) return <span className="text-xl text-white" aria-label="Carta coperta">?</span>;
  const { nome, icona: Icona, colore } = FACCE[carta];
  return <span className="flex flex-col items-center gap-1" style={{ color: colore }}><Icona size={28}/>{nome}</span>;
};

export default function Poker() {
  const [mano, setMano] = useState(distribuisci);
  const [scelte, setScelte] = useState<number[]>([]);
  const [vinte, setVinte] = useState(0);
  const { mia, banco, finita } = mano;
  const diff = finita ? confronta(mia, banco) : 0;

  function gioca() {
    const mazzo = [...mano.mazzo];
    const nuovaMia = cambia(mia, scelte, mazzo);
    const nuovoBanco = cambia(banco, scartiBanco(banco), mazzo);
    if (confronta(nuovaMia, nuovoBanco) > 0) setVinte((n) => n + 1);
    setMano({ mazzo, mia: nuovaMia, banco: nuovoBanco, finita: true });
    setScelte([]);
  }

  const fg = "var(--foreground)";
  const sub = "var(--gray-accessible-text)";
  return (
    <div className="w-full max-w-[360px] flex flex-col items-center gap-3 text-center">
      <p className="text-xs" style={{ color: sub }}>
        Tocca le carte da buttare, poi cambiale: hai un solo cambio. Niente soldi, solo onore.
      </p>
      <Molletta/>
      <p className="text-sm font-bold" style={{ color: fg }}>Molletta{finita ? ` · ${nomeMano(banco)}` : ""}</p>
      <div className="flex justify-center gap-1.5">
        {banco.map((c, i) => (
          <span key={i} className={stileCarta} style={{ background: finita ? "#fff" : "#2f6fed", borderColor: "#d4d4d4" }}>
            <Faccia carta={finita ? c : undefined}/>
          </span>
        ))}
      </div>
      <p className="text-sm font-bold mt-2" style={{ color: fg }}>Tu · {nomeMano(mia)}</p>
      <div className="flex justify-center gap-1.5">
        {mia.map((c, i) => {
          const scelta = scelte.includes(i);
          return (
            <button key={i} disabled={finita} aria-pressed={scelta} className={`${stileCarta} ${scelta ? "-translate-y-2" : ""}`}
              style={{ background: "#fff", borderColor: scelta ? "var(--primary)" : "#d4d4d4", borderStyle: scelta ? "dashed" : "solid" }}
              onClick={() => setScelte(scelta ? scelte.filter((j) => j !== i) : [...scelte, i])}>
              <Faccia carta={c}/>
            </button>
          );
        })}
      </div>
      <p role="status" className="text-base font-bold min-h-[24px]" style={{ color: fg }}>
        {finita && (diff > 0 ? "Hai vinto. Stavolta." : diff < 0 ? "Vince il banco. Ti ho steso." : "Pari. Si rilava.")}
      </p>
      <button className="rounded-xl px-5 min-h-[44px] text-sm font-semibold" style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}
        onClick={finita ? () => setMano(distribuisci()) : gioca}>
        {finita ? "Altra mano" : scelte.length ? `Cambia ${scelte.length}` : "Tengo tutto"}
      </button>
      <p className="text-xs tabular-nums" style={{ color: sub }}>Mani vinte: {vinte}</p>
      <p className="text-[11px]" style={{ color: sub }}>
        Valore dei simboli, in salita: {FACCE.map((f) => f.nome).join(", ")}.
      </p>
    </div>
  );
}
