-- 067: nota anche sui turni della DIREZIONE + modifica della nota di una
-- prenotazione esistente. Idempotente.

-- Overload nuovo (p_note): la firma vecchia va tolta, con due firme
-- PostgREST non sa quale chiamare.
drop function if exists book_as_direzione(smallint, integer, integer, text);

create or replace function book_as_direzione(
  p_laundry_id smallint, p_day integer, p_slot integer, p_machine text,
  p_note text default null
) returns jsonb language plpgsql as $$
declare
  v_l  laundry%rowtype;
  v_ws date;
  v_id bigint;
  v_by text;
begin
  select * into v_l from laundry where id = p_laundry_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'lavanderia non valida');
  end if;

  if p_day not between 0 and 6 or p_slot not between 0 and v_l.n_slots - 1 then
    return jsonb_build_object('ok', false, 'error', 'parametri non validi');
  end if;

  if not exists (
    select 1 from machine
    where laundry_id = v_l.id and code = p_machine and bookable
  ) then
    return jsonb_build_object('ok', false, 'error', 'macchina non valida');
  end if;

  v_ws := laundry_week_start_for_day(v_l.id, p_day);

  insert into laundry_booking (laundry_id, week_start, day, slot, machine_code, room, created_by, note)
  values (v_l.id, v_ws, p_day, p_slot, p_machine, 'DIREZIONE', 'admin',
          nullif(left(btrim(coalesce(p_note, '')), 140), ''))
  on conflict (laundry_id, week_start, day, slot, machine_code) do nothing
  returning id into v_id;

  if v_id is null then
    select room into v_by from laundry_booking
    where laundry_id = v_l.id and week_start = v_ws
      and day = p_day and slot = p_slot and machine_code = p_machine;
    return jsonb_build_object('ok', false, 'error', 'occupata', 'by', v_by);
  end if;

  return jsonb_build_object(
    'ok', true,
    'week', week_snapshot_mixed(v_l.id),
    'status', status_snapshot(v_l.id)
  );
end;
$$;

-- Cambia (o toglie, con nota vuota) la nota di un turno gia' prenotato.
-- Stessa fiducia di clear_laundry: la camera e' autodichiarata, quindi i
-- turni della DIREZIONE li modifica solo chi passa dal percorso admin.
-- La lavanderia viene da p_laundry_id (admin) o dalla camera (pubblico).
create or replace function set_booking_note(
  p_day integer, p_slot integer, p_machine text, p_note text,
  p_room text default null, p_laundry_id smallint default null,
  p_as_admin boolean default false
) returns jsonb language plpgsql as $$
declare
  v_l  laundry%rowtype;
  v_ws date;
  v_di text;
begin
  select * into v_l from laundry
  where id = coalesce(p_laundry_id, laundry_for_room(p_room), (select id from laundry where slug = 'valentino'));
  if not found then
    return jsonb_build_object('ok', false, 'error', 'lavanderia non valida');
  end if;

  v_ws := laundry_week_start_for_day(v_l.id, p_day);

  select room into v_di from laundry_booking
  where laundry_id = v_l.id and week_start = v_ws
    and day = p_day and slot = p_slot and machine_code = p_machine;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'prenotazione non trovata');
  end if;
  if v_di = 'DIREZIONE' and not p_as_admin then
    return jsonb_build_object('ok', false, 'error', 'riservata alla direzione');
  end if;

  update laundry_booking
     set note = nullif(left(btrim(coalesce(p_note, '')), 140), '')
   where laundry_id = v_l.id and week_start = v_ws
     and day = p_day and slot = p_slot and machine_code = p_machine;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function book_as_direzione(smallint, integer, integer, text, text) from public, anon, authenticated;
grant execute on function book_as_direzione(smallint, integer, integer, text, text) to service_role;
revoke all on function set_booking_note(integer, integer, text, text, text, smallint, boolean) from public, anon, authenticated;
grant execute on function set_booking_note(integer, integer, text, text, text, smallint, boolean) to service_role;
