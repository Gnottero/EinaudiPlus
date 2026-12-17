// api.ts — client per la lavanderia.
//
// Parla solo con /api/laundry (Postgres). Il percorso di rollback verso i
// vecchi Apps Script è stato rimosso: la migrazione è chiusa e tenere in piedi
// due backend voleva dire tenere in piedi due comportamenti diversi, ognuno da
// spiegare a chi legge.

import { currentRoom, getCachedConfig, resolveRoom, setAccountSection, type Section } from "./sectionsApi";
import { configureSlots } from "./modello";

const TOKEN = import.meta.env.VITE_SECRET_TOKEN;

export type WeekData = Record<string, Record<string, Record<string, string>>>;
export type StatusData = Record<string, string>;

/** Tema decorativo stagionale, acceso/spento dal sistemista dal pannello
 *  (vedi AdminPanel → Tema). Una sola scelta per tutta l'app, non una
 *  preferenza per residente. */
export type TemaStagionale = "nessuno" | "halloween" | "natale";

/** Il cambio biancheria della settimana corrente (martedì), impostato da FDO
 *  e sistemista (vedi AdminPanel → Cambio biancheria). `"nessuno"` quando un
 *  amministratore ha saltato di proposito quel martedì (distinto da `null`,
 *  che vuol dire "non ancora configurato affatto"). */
export type CambioBiancheria = "grande" | "piccolo" | "nessuno" | null;

// Un endpoint solo: quale delle due lavanderie sia lo decide il server con
// laundry_for_room(). Prima lo sceglieva il client leggendo localStorage a ogni
// chiamata, quindi cambiando camera senza ricaricare si poteva leggere una
// lavanderia e scrivere sull'altra.
const ENDPOINT = "/api/laundry";

// Il corpo viaggia come text/plain: era il modo di evitare il preflight CORS di
// Apps Script. Ora sarebbe superfluo, ma /api lo accetta già (readBody fa il
// parse anche da stringa) e cambiarlo romperebbe le app ancora aperte sui
// telefoni col bundle precedente. Si toglie quando non ne resta nessuna.
async function postAction(action: string, payload: Record<string, unknown>) {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ token: TOKEN, action, ...payload }),
  });

  const data = await res.json();
  if (!data.ok) {
    const err = new Error(data.error || "Errore durante l'operazione") as Error & {
      by?: string; rifiutato?: boolean;
    };
    // Il chiamante puo' leggere `by` per dire CHI ha occupato lo slot.
    err.by = data.by;
    // Il server ha risposto, e ha detto di no. Distingue questo caso dalla rete
    // caduta, che arriva qui come TypeError di fetch: chi chiama deve poter
    // reagire in modo diverso — un rifiuto e' definitivo, una rete caduta si
    // ritenta da sola al prossimo avvio.
    err.rifiutato = true;
    throw err;
  }
  return data;
}

export async function getSnapshot(): Promise<{
  week: WeekData; status: StatusData; tema: TemaStagionale; cambioBiancheria: CambioBiancheria;
  grigliataAttiva: boolean;
  /** Coppie lavatrice/asciugatrice della lavanderia di questa camera (1–3). */
  pairs: number;
  /** La sezione di questa camera, o null (Direzione, nessuna camera, server vecchio). */
  section: Section | null;
}> {
  const qs = `?token=${TOKEN}&room=${encodeURIComponent(currentRoom())}`;
  const res = await fetch(`${ENDPOINT}${qs}`);
  if (!res.ok) throw new Error("Errore di rete durante il caricamento");

  const data = await res.json();
  if (!data.ok) throw new Error(data.error || "Errore restituito dal server.");

  snapshotLaundryId = Number.isInteger(data.laundry?.id) ? data.laundry.id : null;
  // Durata del turno della lavanderia di questa camera (server vecchio: resta 75).
  configureSlots(Number(data.slot_len));

  return {
    week: data.week || {}, status: data.status || {}, tema: (data.tema as TemaStagionale) || "nessuno",
    // Il campo arriva già in snake_case dalla funzione SQL (stesso stile di
    // deve_cambiare_password): niente da rimappare, solo il fallback per un
    // campo assente (backend non ancora aggiornato) o non configurato.
    cambioBiancheria: (data.cambio_biancheria as CambioBiancheria) ?? null,
    // Solo il booleano: decide se la scheda Grigliata compare in
    // navigazione. Il contenuto vero lo legge getGrigliataStato() quando la
    // scheda si apre — vedi grigliata_attiva_bool() in SQL.
    grigliataAttiva: Boolean(data.grigliata_attiva),
    // Server non ancora aggiornato: `pairs` assente -> 3, la sezione non si sa.
    pairs: Number(data.pairs) >= 1 && Number(data.pairs) <= 8 ? Number(data.pairs) : 3,
    section: (data.section as Section | null) ?? null,
  };
}

export async function book(day: number, slot: number, machine: string, room: string, note?: string) {
  // `room` è l'intestatario, `actor_room` è chi sta prenotando: coincidono
  // tranne quando si prenota per qualcun altro. Il server usa la differenza per
  // impedire prenotazioni fra le due lavanderie — vedi 003-lavanderia-coerente.
  return postAction("book", { day, slot, machine, room, actor_room: currentRoom(), ...(note?.trim() ? { note: note.trim() } : {}) });
}

/**
 * Le due camere usano la stessa lavanderia? Lo dice la configurazione delle
 * sezioni (ogni intervallo punta a una lavanderia; due sezioni possono
 * condividerla). Senza configurazione, o con una camera che non si riesce a
 * collocare (DIREZIONE, vuoto), non si giudica: il server decide comunque.
 */
export function sameLaundry(a: string, b: string): boolean {
  const config = getCachedConfig();
  const x = resolveRoom(config, a), y = resolveRoom(config, b);
  if (!x || !y) return true;
  return x.range.laundry_id === y.range.laundry_id;
}

// La camera va inclusa: serve al server per sapere di quale lavanderia si parla.
// Prima non veniva mandata perche' la lavanderia era implicita nell'URL.
export async function clearBooking(day: number, slot: number, machine: string) {
  return postAction("clear", { day, slot, machine, room: currentRoom() });
}

/** Avvisa (una volta sola) chi ha lasciato le proprie cose in macchina. */
export async function nudgePrevious(machine: string) {
  return postAction("nudge", { machine, room: currentRoom() });
}

/**
 * Segnala un guasto.
 *
 * Sostituisce setStatus(): marcare una macchina fuori servizio e' passato agli
 * amministratori. Il residente che nota il guasto scrive qui, l'admin lo vede
 * nella sua lista e decide se metterla fuori servizio.
 *
 * Il canale di segnalazione resta aperto apposta: e' cosi' che i guasti si
 * scoprono davvero, di solito la sera tardi da chi sta facendo il bucato.
 */
export async function reportBroken(machine: string, note?: string) {
  const label = machine.toUpperCase().startsWith("D") ? "Asciugatrice" : "Lavatrice";
  const text =
    `[GUASTO ${machine}] ${label} ${machine.slice(-1)} segnalata non funzionante` +
    (note ? ` — ${note}` : "");
  return postAction("feedback", { room: currentRoom(), text });
}

export async function subscribePush(room: string, sub: PushSubscriptionJSON) {
  return postAction("subscribe", { room, sub });
}

export async function unsubscribePush(endpointUrl: string) {
  return postAction("unsubscribe", { endpoint: endpointUrl });
}

export async function sendFeedback(room: string | null, text: string) {
  return postAction("feedback", { room: room || "", text });
}

/** Chi ha dichiarato la bici: la camera stessa, o la reception per suo conto. */
export type BikeSource = "residente" | "sistemista";

/** Se questa camera ha dichiarato una bici, e chi l'ha fatto. */
export async function getBike(room: string): Promise<{ hasBike: boolean; creatoDa: BikeSource | null }> {
  const res = await postAction("bikeGet", { room });
  return { hasBike: Boolean(res.has_bike), creatoDa: (res.creato_da as BikeSource | undefined) ?? null };
}

/** Dichiara (o ritira la dichiarazione) che questa camera ha una bici. */
export async function setBike(room: string, hasBike: boolean): Promise<boolean> {
  const res = await postAction("bikeSet", { room, has_bike: hasBike });
  return Boolean(res.has_bike);
}

/** La preferenza di notifica del cambio biancheria di questa camera. */
export interface LinenNotifyPref { enabled: boolean; notifyTime: string }

/** Letta dalle Impostazioni dell'app — un default (attiva, 08:00) per una
 *  camera che non ha ancora scelto nulla. */
export async function getLinenNotifyPref(room: string): Promise<LinenNotifyPref> {
  const res = await postAction("linenNotifyGet", { room });
  return { enabled: Boolean(res.enabled), notifyTime: String(res.notify_time ?? "08:00:00").slice(0, 5) };
}

/** Scritta dalle Impostazioni dell'app — `notifyTime` nel formato "HH:MM"
 *  che un `<input type="time">` produce. */
export async function setLinenNotifyPref(room: string, enabled: boolean, notifyTime: string): Promise<void> {
  await postAction("linenNotifySet", { room, enabled, notify_time: notifyTime });
}

/**
 * Codice usa-e-getta da incollare al bot Telegram per collegare la chat a
 * questa camera. Serve un codice perché senza, chiunque potrebbe scrivere al
 * bot "sono la 112" e ricevere i promemoria di un altro.
 */
export async function telegramCode(): Promise<string> {
  const res = await postAction("telegramCode", { room: currentRoom() });
  return res.code as string;
}

// ─── Modalità direzione ──────────────────────────────────────────────────────
//
// Se il dispositivo ha una sessione amministrativa valida, l'app principale
// offre qualche potere in più: prenotare a nome della DIREZIONE e cancellare
// qualunque turno. Il pannello /admin resta per le cose che qui non esistono
// (stato macchine, segnalazioni), non per duplicare queste schermate.
//
// Il controllo vero è sul cookie, lato server: qui si decide solo cosa mostrare.

export const DIREZIONE = "DIREZIONE";

/**
 * Traccia locale del fatto che su questo dispositivo si è fatto un accesso
 * amministrativo.
 *
 * NON è un'autorizzazione e non viene mai spedita: il cookie di sessione è
 * httpOnly, sta sul server ed è l'unica cosa di cui il server si fidi.
 * Scriverci `true` a mano dalla console non dà alcun potere — si otterrebbe
 * solo una chiamata di rete in più, che è esattamente ciò che questo evita.
 *
 * Serve a togliere una richiesta a ogni avvio per il 99% di chi apre l'app.
 * `adminSession()` girava sempre, e per ogni residente la risposta era "no":
 * una invocazione serverless per persona per apertura, tutti i giorni, per
 * niente.
 */
const ADMIN_HINT = "laundryhub.adminSeen";

export function markAdminSeen(seen: boolean) {
  try {
    if (seen) localStorage.setItem(ADMIN_HINT, "1");
    else localStorage.removeItem(ADMIN_HINT);
  } catch { /* modalità privata: si torna a chiedere sempre, funziona lo stesso */ }
}

/**
 * La sessione admin su questo dispositivo: il ruolo, e se il titolare deve
 * ancora scegliere una password sua.
 *
 * Il secondo dato viaggia insieme al primo perché arriva dalla stessa
 * risposta e serve nello stesso momento: chi entra con la password
 * provvisoria deve trovarsi davanti il cambio password subito, non scoprirlo
 * quando prova a fare qualcosa (vedi il gate in App.tsx).
 */
export async function adminSession(): Promise<{ role: string | null; deveCambiarePassword: boolean; camera: string | null }> {
  const nessuna = { role: null, deveCambiarePassword: false, camera: null };

  // Chi non ha mai fatto accesso qui non ha una sessione da verificare. Se la
  // traccia si perde (cache pulita, altro browser) non si rompe niente: si
  // rientra da 1935, e il login riscrive la traccia.
  try {
    if (localStorage.getItem(ADMIN_HINT) === null) return nessuna;
  } catch { /* localStorage inaccessibile: si chiede al server, come prima */ }

  try {
    const res = await fetch("/api/admin/auth");
    if (!res.ok) return nessuna;
    const data = await res.json();
    const role = data.logged ? (data.role as string) : null;
    if (!role) {
      markAdminSeen(false);   // sessione scaduta o revocata: non richiederla a ogni avvio
      return nessuna;
    }
    // v1.10: la camera associata all'account (delegato/sistemista), se c'è.
    setAccountSection(data.section_id ?? null);
    return { role, deveCambiarePassword: Boolean(data.deve_cambiare_password), camera: data.camera || null };
  } catch {
    return nessuna;
  }
}

async function adminAction(action: string, payload: Record<string, unknown>) {
  const res = await fetch("/api/admin/data", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-requested-with": "admin" },
    body: JSON.stringify({ action, ...payload }),
  });
  // Stesso segnale usato da AdminPanel.tsx (vedi `call()`): un 401 qui vuol
  // dire che il cookie e' scaduto o assente. Senza questo, un tentativo di
  // prenotare o liberare un turno come DIREZIONE con la sessione scaduta
  // falliva con un errore generico, senza mai far scattare il downgrade a
  // camera vuota che App.tsx fa in risposta a "SESSIONE_SCADUTA" — chi aveva
  // la sessione appena scaduta restava con l'identita' DIREZIONE agganciata a
  // un ruolo admin ormai nullo, e ci riprovava.
  if (res.status === 401) throw new Error("SESSIONE_SCADUTA");
  const data = await res.json();
  if (!data.ok) {
    const err = new Error(data.error || "Errore durante l'operazione") as Error & { by?: string };
    err.by = data.by;
    throw err;
  }
  return data;
}

/**
 * La lavanderia della camera corrente, come la calcola il server: l'ultimo
 * snapshot la dichiara (`laundry.id`), altrimenti la si ricava dalla
 * configurazione delle sezioni (intervallo -> lavanderia), altrimenti 1.
 * Prima era "camere 1–99 = lavanderia 2": una regola che non regge piu' con
 * sezioni e lavanderie configurabili.
 */
let snapshotLaundryId: number | null = null;

function laundryIdFor(room: string): number {
  if (snapshotLaundryId !== null) return snapshotLaundryId;
  return resolveRoom(getCachedConfig(), room)?.range.laundry_id ?? 1;
}

export async function bookAsDirezione(day: number, slot: number, machine: string, note?: string) {
  return adminAction("bookDirezione", {
    laundry_id: laundryIdFor(currentRoom()), day, slot, machine,
    ...(note?.trim() ? { note: note.trim() } : {}),
  });
}

/** La nota di un turno prenotato (il residente legge solo quelle della propria camera). */
export async function getBookingNote(day: number, slot: number, machine: string, viaAdmin: boolean): Promise<string> {
  const r = viaAdmin
    ? await adminAction("getBookingNote", { laundry_id: laundryIdFor(currentRoom()), day, slot, machine })
    : await postAction("noteGet", { day, slot, machine, room: currentRoom() });
  return r?.note ?? "";
}

/** Cambia la nota di un turno già prenotato (stringa vuota = la toglie). Percorso pubblico, o admin per i turni DIREZIONE / senza camera. */
export async function setBookingNote(day: number, slot: number, machine: string, note: string, viaAdmin: boolean) {
  return viaAdmin
    ? adminAction("setBookingNote", { laundry_id: laundryIdFor(currentRoom()), day, slot, machine, note })
    : postAction("note", { day, slot, machine, note, room: currentRoom() });
}

/**
 * Libera un turno passando dal percorso amministrativo.
 *
 * Serve per i turni della DIREZIONE, che `clear_laundry` protegge quando la
 * chiamata arriva dal percorso pubblico. Per tutti gli altri turni il
 * risultato è identico a `clearBooking`: la permissività di sempre.
 *
 * È il server a decidere, non questa funzione — `p_as_admin` lo scrive
 * /api/admin/data dopo aver verificato il cookie. Da qui si sceglie solo quale
 * porta bussare.
 */
export async function clearAsDirezione(day: number, slot: number, machine: string) {
  return adminAction("clearDirezione", { room: currentRoom(), laundry_id: laundryIdFor(currentRoom()), day, slot, machine });
}

// ─── Grigliata ───────────────────────────────────────────────────────────────
//
// Percorso pubblico, endpoint a sé (/api/grigliata): stesso modello di
// fiducia di /api/laundry (camera autodichiarata), ma un dominio diverso —
// non ha senso farlo transitare dall'endpoint della lavanderia solo perché
// esiste già. Nessun vincolo di compatibilità con un client precedente,
// quindi qui il corpo viaggia come JSON vero, non il text/plain storico di
// postAction() sopra.

/** Un menu fra cui scegliere — li decide il delegato per ogni grigliata. */
interface GrigliataMenu { id: number; nome: string }

interface GrigliataEvento {
  id: number; titolo: string;
  /** Quando si fermano le iscrizioni — può essere già passata. */
  scadenza: string;
  /** false dopo la scadenza: la scheda resta visibile (fino al giorno dopo
   *  la grigliata) ma non ci si può più iscrivere né cambiare scelta. */
  iscrizioniAperte: boolean;
  /** Il giorno VERO in cui si mangia — distinto dalla scadenza delle
   *  adesioni/pagamenti, che può cadere prima (vedi GrigliataView). */
  giornoEvento: string;
  /** v1.4: il delegato può spegnere i pagamenti — niente sezione "Invia la
   *  tua quota" per il residente. */
  pagamentiAttivi: boolean;
  /** v1.4.1: quota a persona in euro, null se il delegato non l'ha indicata. */
  quota: number | null;
  paypalLink: string | null; satispayLink: string | null;
  /** Nell'ordine deciso dal delegato: il primo è quello "di base". */
  menu: GrigliataMenu[];
  /** "grigliata" (menu e ticket) o "tombolata" (solo iscrizione e quota). Assente = grigliata. */
  tipo: "grigliata" | "tombolata";
}

/** Indipendente dal menu scelto — si può scegliere "Carne" e dichiararsi
 *  comunque vegani, il delegato prepara un piatto a parte. */
export type GrigliataDieta = "classico" | "vegetariano" | "vegano";

/** Una voce-ticket del menu scelto (es. "Salsiccia") — esiste solo se
 *  pagamentoConfermato è vero (vedi GrigliataView); `numero` resta null
 *  finché non si usa quel ticket. `emoji` la sceglie il delegato (facoltativa). */
export interface GrigliataTicket { id: number; nome: string; emoji: string | null; usato: boolean; numero: number | null }

interface GrigliataMiaAdesione {
  menuId: number;
  dieta: GrigliataDieta;
  senzaGlutine: boolean;
  note: string | null;
  pagamentoDichiarato: boolean; pagamentoConfermato: boolean;
  ticket: GrigliataTicket[];
}

export interface GrigliataStato {
  attiva: boolean; evento: GrigliataEvento | null; miaAdesione: GrigliataMiaAdesione | null;
}

const GRIGLIATA_ENDPOINT = "/api/grigliata";

async function postGrigliataAction(action: string, payload: Record<string, unknown>) {
  const res = await fetch(GRIGLIATA_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: TOKEN, action, room: currentRoom(), ...payload }),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || "Errore durante l'operazione");
  return data;
}

export async function getGrigliataStato(): Promise<GrigliataStato> {
  const qs = `?token=${TOKEN}&room=${encodeURIComponent(currentRoom())}`;
  const res = await fetch(`${GRIGLIATA_ENDPOINT}${qs}`);
  if (!res.ok) throw new Error("Errore di rete durante il caricamento");

  const data = await res.json();
  if (!data.ok) throw new Error(data.error || "Errore restituito dal server.");

  if (!data.attiva) return { attiva: false, evento: null, miaAdesione: null };

  return {
    attiva: true,
    evento: {
      id: data.evento.id, titolo: data.evento.titolo, scadenza: data.evento.scadenza,
      // Assente (server non ancora migrato) = aperte, come prima.
      iscrizioniAperte: data.evento.iscrizioni_aperte !== false,
      giornoEvento: data.evento.giorno_evento,
      // Assente (server non ancora migrato) = attivi, come prima.
      pagamentiAttivi: data.evento.pagamenti_attivi !== false,
      quota: data.evento.quota == null ? null : Number(data.evento.quota),
      paypalLink: data.evento.paypal_link ?? null, satispayLink: data.evento.satispay_link ?? null,
      menu: Array.isArray(data.evento.menu) ? data.evento.menu : [],
      tipo: data.evento.tipo === "tombolata" ? "tombolata" : "grigliata",
    },
    miaAdesione: data.mia_adesione ? {
      menuId: Number(data.mia_adesione.menu_id),
      dieta: (data.mia_adesione.dieta === "vegetariano" || data.mia_adesione.dieta === "vegano")
        ? data.mia_adesione.dieta : "classico",
      senzaGlutine: Boolean(data.mia_adesione.senza_glutine),
      note: data.mia_adesione.note ?? null,
      pagamentoDichiarato: Boolean(data.mia_adesione.pagamento_dichiarato),
      pagamentoConfermato: Boolean(data.mia_adesione.pagamento_confermato),
      ticket: Array.isArray(data.mia_adesione.ticket)
        ? data.mia_adesione.ticket.map((t: any) => ({
            id: t.id, nome: t.nome, emoji: t.emoji || null, usato: Boolean(t.usato), numero: t.numero ?? null,
          }))
        : [],
    } : null,
  };
}

/** Aderisce (o cambia scelta se aveva già aderito) — non c'è più un modo di declinare. */
export async function grigliataIscriviti(menuId: number, dieta: GrigliataDieta, senzaGlutine: boolean, note: string) {
  return postGrigliataAction("iscrivi", { menu_id: menuId, dieta, senza_glutine: senzaGlutine, note });
}

export async function grigliataDichiaraPagamento() {
  return postGrigliataAction("dichiaraPagamento", {});
}

/** "Usa" UNA voce-ticket (es. "Salsiccia") — va fatto davanti a chi serve
 *  il cibo, non prima: il numero progressivo (unico per tutta la grigliata)
 *  esiste solo a partire da questo momento (vedi grigliata_usa_ticket in SQL). */
export async function grigliataUsaTicket(ticketId: number): Promise<{
  ticket_numero: number; ticket_nome: string | null; ticket_emoji?: string | null;
}> {
  return postGrigliataAction("usaTicket", { ticket_id: ticketId });
}
