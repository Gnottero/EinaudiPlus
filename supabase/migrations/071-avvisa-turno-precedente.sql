-- 071: "le tue cose sono ancora in macchina". Chi ha il turno in corso puo'
-- avvisare chi aveva la macchina nel turno precedente, UNA sola volta per
-- turno e macchina. Qui si decide chi avvisare; l'invio e' in Node.
-- Il contatore vive in rate_limit (rl_hit), legato a turno+macchina e non
-- all'id della prenotazione: cancellare e riprenotare non riarma l'avviso.
-- Idempotente.

create or replace function claim_machine_nudge(p_room text, p_machine text)
returns jsonb language plpgsql as $$
declare
  v_l     laundry%rowtype;
  -- L'asciugatrice e' il turno successivo a quello di lavatrice.
  v_off   int  := case when p_machine like 'D-%' then 1 else 0 end;
  v_wash  text := 'W-' || right(p_machine, 1);
  v_len   interval;
  v_ws    date;
  v_day   int;
  v_slot  int;
  v_start timestamptz;
  v_prev  text;
begin
  select * into v_l from laundry where id = laundry_for_room(p_room);
  if not found then
    return jsonb_build_object('ok', false, 'error', 'camera non valida');
  end if;
  v_len := make_interval(mins => v_l.slot_len_min);

  select week_start, day, slot, slot_start_at(v_l.id, week_start, day, slot)
    into v_ws, v_day, v_slot, v_start
  from laundry_booking
  where laundry_id = v_l.id and room = p_room and machine_code = v_wash
    and week_start >= current_week_start(v_l.tz) - 7
    and now() >= slot_start_at(v_l.id, week_start, day, slot) + v_off * v_len
    and now() <  slot_start_at(v_l.id, week_start, day, slot) + (v_off + 1) * v_len
  limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'non è il tuo turno');
  end if;

  -- Turno immediatamente precedente. Il margine copre il buco fra l'ultimo
  -- turno di un giorno e il primo del successivo.
  select room into v_prev
  from laundry_booking
  where laundry_id = v_l.id and machine_code = v_wash
    and week_start >= current_week_start(v_l.tz) - 14
    and slot_start_at(v_l.id, week_start, day, slot) < v_start
    and slot_start_at(v_l.id, week_start, day, slot)
        >= v_start - make_interval(mins => v_l.slot_len_min + 1440 % v_l.slot_len_min)
  order by slot_start_at(v_l.id, week_start, day, slot) desc
  limit 1;
  if v_prev is null or v_prev in (p_room, 'DIREZIONE') then
    return jsonb_build_object('ok', false, 'error', 'nessuno da avvisare');
  end if;

  -- Senza canali attivi non si consuma l'unico avviso, e lo si dice.
  if not exists (select 1 from push_sub where room = v_prev)
     and not exists (select 1 from telegram_sub where room = v_prev and verified_at is not null) then
    return jsonb_build_object('ok', false, 'error', 'notifiche non attive');
  end if;

  if not rl_hit(format('nudge:%s:%s:%s:%s:%s', v_l.id, v_ws, v_day, v_slot, p_machine), 1, 86400) then
    return jsonb_build_object('ok', false, 'error', 'già avvisata');
  end if;

  return jsonb_build_object('ok', true, 'room', v_prev);
end;
$$;

revoke all on function claim_machine_nudge(text, text) from public, anon, authenticated;
grant execute on function claim_machine_nudge(text, text) to service_role;
