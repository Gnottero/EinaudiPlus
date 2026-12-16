-- 066: nota facoltativa su una prenotazione lavatrice (es. "metti lo
-- sciogli-macchia"), mostrata nel promemoria 'pre' prima del turno.
-- La nota NON entra negli snapshot pubblici: la legge solo il promemoria.
-- Idempotente.

alter table laundry_booking add column if not exists note text;
alter table laundry_booking drop constraint if exists laundry_booking_note_len;
alter table laundry_booking add constraint laundry_booking_note_len
  check (note is null or char_length(note) <= 140);

-- Overload nuovo (p_note): la firma vecchia va tolta, con due firme
-- PostgREST non sa quale chiamare.
drop function if exists book_laundry(text, integer, integer, text, boolean, text);

create or replace function book_laundry(
  p_room       text,
  p_day        integer,
  p_slot       integer,
  p_machine    text,
  p_as_admin   boolean default false,
  p_actor_room text default null,
  p_note       text default null
) returns jsonb language plpgsql as $$
declare
  v_l     laundry%rowtype;
  v_m     machine%rowtype;
  v_ws    date;
  v_id    bigint;
  v_by    text;
  v_actor smallint;
begin
  if p_room is null or not is_valid_room(p_room) then
    return jsonb_build_object('ok', false, 'error', 'camera mancante');
  end if;

  select * into v_l from laundry where id = laundry_for_room(p_room);
  if not found then
    return jsonb_build_object('ok', false, 'error', 'camera non valida');
  end if;

  -- Il controllo nuovo. Si applica solo se l'app ha detto da dove sta agendo.
  -- DIREZIONE non passa di qui: la portineria usa book_as_direzione().
  if p_actor_room is not null and p_actor_room <> '' and p_actor_room <> 'DIREZIONE' then
    v_actor := laundry_for_room(p_actor_room);
    if v_actor is not null and v_actor <> v_l.id then
      return jsonb_build_object(
        'ok', false,
        'error', 'altra lavanderia',
        'lavanderia', v_l.name
      );
    end if;
  end if;

  if p_day not between 0 and 6 or p_slot not between 0 and v_l.n_slots - 1 then
    return jsonb_build_object('ok', false, 'error', 'parametri non validi');
  end if;

  -- `bookable = false` e `is_oos = true` sono due cose diverse:
  --  - bookable=false: la macchina non esiste fisicamente (es. W-B alla Manica).
  --    Prenotarla non ha senso, si rifiuta.
  --  - is_oos=true: la macchina c'è ma è guasta. Si può prenotare lo stesso,
  --    il client mostra un avviso.
  select * into v_m from machine where laundry_id = v_l.id and code = p_machine;
  if not found or not v_m.bookable then
    return jsonb_build_object('ok', false, 'error', 'macchina non valida');
  end if;

  -- Per i giorni 1-6 e' sempre la settimana corrente; per il giorno 0,
  -- durante la finestra di anteprima (vedi laundry_preview_active), e' gia'
  -- la settimana dopo.
  v_ws := laundry_week_start_for_day(v_l.id, p_day);

  -- La quota settimanale NON viene applicata qui: senza autenticazione la
  -- camera è auto-dichiarata, quindi il blocco fermava solo chi la rispettava
  -- già. Resta un'indicazione lato client.

  insert into laundry_booking (laundry_id, week_start, day, slot, machine_code, room, created_by, note)
  values (v_l.id, v_ws, p_day, p_slot, p_machine, p_room,
          case when p_as_admin then 'admin' else 'user' end,
          nullif(left(btrim(coalesce(p_note, '')), 140), ''))
  on conflict (laundry_id, week_start, day, slot, machine_code) do nothing
  returning id into v_id;

  if v_id is null then
    select room into v_by
    from laundry_booking
    where laundry_id = v_l.id and week_start = v_ws
      and day = p_day and slot = p_slot and machine_code = p_machine;

    -- La stringa 'occupata' è matchata da errMsg() nel client: non cambiarla.
    return jsonb_build_object('ok', false, 'error', 'occupata', 'by', v_by);
  end if;

  return jsonb_build_object(
    'ok', true,
    'week', week_snapshot_mixed(v_l.id),
    'status', status_snapshot(v_l.id)
  ) || case when v_m.is_oos
            then jsonb_build_object('warning', 'oos')
            else '{}'::jsonb
       end;
end;
$$;

create or replace function claim_due_reminders(p_grace_min int default 10)
returns table (
  booking_id bigint,
  kind       text,
  room       text,
  title      text,
  body       text,
  tag        text,
  endpoint   text,
  p256dh     text,
  auth       text,
  chat_id    text
)
-- `language sql` e non plpgsql: con RETURNS TABLE i nomi delle colonne di
-- ritorno farebbero ombra ai riferimenti dentro la query ("booking_id is
-- ambiguous"). In SQL puro il problema non esiste.
language sql as $$
  with due as (
    select b.id as booking_id, r.kind, r.fire_at, r.trigger_at,
           r.title, r.body, r.tag, b.room, b.laundry_id
    from laundry_booking b
    join laundry l on l.id = b.laundry_id
    cross join lateral reminders_for_booking(b.id) r
    -- Anche la settimana precedente, e non e' una rete di sicurezza: gli slot
    -- dal 14 in poi iniziano DOPO la mezzanotte del loro giorno. Il turno 15
    -- di domenica si svolge lunedi' dall'01:45 alle 03:00, quindi appartiene
    -- alla settimana appena finita ma i suoi promemoria vanno mandati nella
    -- nuova. Filtrando sulla sola settimana corrente, chi lava di notte fra
    -- domenica e lunedi' non riceveva "lavatrice terminata" ne' "ritira il
    -- bucato".
    --
    -- Allargare non fa danni: e' trigger_at a decidere cosa e' dovuto, e
    -- reminder_log a garantire che parta una volta sola.
    where b.week_start >= current_week_start(l.tz) - 7
      and now() >= r.trigger_at
      and now() <  r.trigger_at + make_interval(mins => p_grace_min)
  ),
  claimed as (
    insert into reminder_log (booking_id, kind, fire_at)
    select d.booking_id, d.kind, d.fire_at from due d
    on conflict (booking_id, kind) do nothing
    returning reminder_log.booking_id as bid, reminder_log.kind as k
  )
  select d.booking_id, d.kind, d.room, d.title,
         case when d.kind = 'pre' and bk.note is not null
              then d.body || E'\nNota: ' || bk.note else d.body end,
         d.tag,
         s.endpoint, s.p256dh, s.auth, tg.chat_id
  from claimed c
  join due d on d.booking_id = c.bid and d.kind = c.k
  join laundry_booking bk on bk.id = d.booking_id
  -- Un residente puo' avere piu' dispositivi: una riga per ciascuno.
  left join push_sub s on s.laundry_id = d.laundry_id and s.room = d.room
  left join telegram_sub tg on tg.laundry_id = d.laundry_id
                           and tg.room = d.room
                           and tg.verified_at is not null;
$$;

revoke all on function book_laundry(text, integer, integer, text, boolean, text, text) from public, anon, authenticated;
grant execute on function book_laundry(text, integer, integer, text, boolean, text, text) to service_role;
revoke all on function claim_due_reminders(int) from public, anon, authenticated;
grant execute on function claim_due_reminders(int) to service_role;
