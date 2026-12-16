-- 068: lettura della nota di UN turno, per precompilare il modale di modifica.
-- La nota resta fuori dagli snapshot pubblici: qui la legge solo chi dichiara
-- la camera intestataria (stessa fiducia autodichiarata di clear_laundry) o
-- l'admin (p_as_admin, scritto solo da /api/admin/data). Idempotente.
create or replace function get_booking_note(
  p_day integer, p_slot integer, p_machine text,
  p_room text default null, p_laundry_id smallint default null,
  p_as_admin boolean default false
) returns jsonb language plpgsql as $$
declare
  v_l laundry%rowtype;
  v_b laundry_booking%rowtype;
begin
  select * into v_l from laundry
  where id = coalesce(p_laundry_id, laundry_for_room(p_room), (select id from laundry where slug = 'valentino'));
  if not found then
    return jsonb_build_object('ok', false, 'error', 'lavanderia non valida');
  end if;

  select * into v_b from laundry_booking
  where laundry_id = v_l.id and week_start = laundry_week_start_for_day(v_l.id, p_day)
    and day = p_day and slot = p_slot and machine_code = p_machine;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'prenotazione non trovata');
  end if;

  if not p_as_admin and v_b.room is distinct from nullif(btrim(p_room), '') then
    return jsonb_build_object('ok', true, 'note', null);
  end if;
  return jsonb_build_object('ok', true, 'note', v_b.note);
end;
$$;

revoke all on function get_booking_note(integer, integer, text, text, smallint, boolean) from public, anon, authenticated;
grant execute on function get_booking_note(integer, integer, text, text, smallint, boolean) to service_role;
