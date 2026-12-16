-- 069: la nota di un turno la cambia solo la camera che l'ha prenotato
-- (o l'admin, p_as_admin). Come get_booking_note (068). Idempotente.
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
  -- Solo l'intestatario del turno (la camera resta autodichiarata).
  if not p_as_admin and v_di is distinct from nullif(btrim(p_room), '') then
    return jsonb_build_object('ok', false, 'error', 'non e'' la tua prenotazione');
  end if;

  update laundry_booking
     set note = nullif(left(btrim(coalesce(p_note, '')), 140), '')
   where laundry_id = v_l.id and week_start = v_ws
     and day = p_day and slot = p_slot and machine_code = p_machine;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function set_booking_note(integer, integer, text, text, text, smallint, boolean) from public, anon, authenticated;
grant execute on function set_booking_note(integer, integer, text, text, text, smallint, boolean) to service_role;
