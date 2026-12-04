-- 065 — Durata del turno di lavanderia configurabile (per lavanderia, quindi per
-- sezione attraverso i suoi intervalli di camere).
--
-- laundry.slot_len_min esisteva gia' e i promemoria (reminders_for_booking,
-- slot_start_at) lo leggono gia' per lavanderia: cambiarlo cambia anche gli
-- orari di push/Telegram. Qui si rende modificabile e si fa seguire il resto:
--   - n_slots = quanti turni stanno in 24h dalle 07:00 (1440 / durata: 75 -> 19);
--   - i CHECK su slot passano da 0..18 a 0..47 (durata minima 30 min);
--   - lo snapshot e section_config() espongono la durata al client.
-- Cambiare la durata con prenotazioni o regole ricorrenti future e' rifiutato:
-- l'indice del turno cambierebbe significato e sposterebbe le prenotazioni.
-- Idempotente.

alter table laundry_booking drop constraint if exists laundry_booking_slot_check;
alter table laundry_booking add constraint laundry_booking_slot_check check (slot between 0 and 47);
alter table recurring_booking drop constraint if exists recurring_booking_slot_check;
alter table recurring_booking add constraint recurring_booking_slot_check check (slot between 0 and 47);

drop function if exists laundry_admin_update(smallint, text, smallint);
create or replace function laundry_admin_update(
  p_id smallint, p_name text default null, p_pairs smallint default null,
  p_slot_len smallint default null
) returns jsonb language plpgsql as $$
declare v_old smallint;
begin
  select slot_len_min into v_old from laundry where id = p_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'lavanderia non trovata');
  end if;
  if p_slot_len is not null and p_slot_len <> v_old then
    if p_slot_len not between 30 and 180 then
      return jsonb_build_object('ok', false, 'error', 'durata del turno: da 30 a 180 minuti');
    end if;
    if exists (select 1 from laundry_booking
               where laundry_id = p_id and week_start >= current_laundry_week_start(p_id))
       or exists (select 1 from recurring_booking
                  where kind = 'laundry' and laundry_id = p_id and active) then
      return jsonb_build_object('ok', false,
        'error', 'ci sono prenotazioni o regole ricorrenti: cancellale prima di cambiare la durata del turno');
    end if;
  end if;
  update laundry
  set name         = coalesce(nullif(btrim(p_name), ''), name),
      n_pairs      = coalesce(p_pairs, n_pairs),
      slot_len_min = coalesce(p_slot_len, slot_len_min),
      n_slots      = case when p_slot_len is null then n_slots else (1440 / p_slot_len)::smallint end
  where id = p_id;
  perform laundry_apply_pairs(p_id);
  return jsonb_build_object('ok', true);
exception
  when check_violation then
    return jsonb_build_object('ok', false, 'error', 'dati della lavanderia non validi');
end;
$$;
revoke all on function laundry_admin_update(smallint, text, smallint, smallint) from public, anon, authenticated;
grant execute on function laundry_admin_update(smallint, text, smallint, smallint) to service_role;

create or replace function section_config()
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'ok', true,
    'sections', coalesce((
      select jsonb_agg(section_public(s.id) order by s.number) from section s
    ), '[]'::jsonb),
    'laundries', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id, 'slug', l.slug, 'name', l.name, 'pairs', l.n_pairs,
        'slot_len', l.slot_len_min
      ) order by l.id) from laundry l
    ), '[]'::jsonb)
  );
$$;

create or replace function laundry_snapshot(p_room text default null)
returns jsonb language plpgsql stable as $$
declare
  v_id smallint;
  v_l  laundry%rowtype;
begin
  v_id := coalesce(laundry_for_room(p_room), (select id from laundry where slug = 'valentino'));
  select * into v_l from laundry where id = v_id;

  return jsonb_build_object(
    'ok',     true,
    'week',   week_snapshot_mixed(v_id),
    'status', status_snapshot(v_id),
    'slots',  v_l.n_slots,
    'slot_len', v_l.slot_len_min,
    'tema',   app_theme_get(resource_section(section_of_room(p_room), 'theme')),
    'cambio_biancheria', linen_change_current(resource_section(section_of_room(p_room), 'linen')),
    'grigliata_attiva', grigliata_attiva_bool(resource_section(section_of_room(p_room), 'grigliata')),
    'section', case when section_of_room(p_room) is null then null else section_public(section_of_room(p_room)) end,
    'pairs',   v_l.n_pairs,
    'laundry', jsonb_build_object('id', v_l.id, 'name', v_l.name)
  );
end;
$$;
revoke all on function section_config() from public, anon, authenticated;
revoke all on function laundry_snapshot(text) from public, anon, authenticated;
grant execute on function section_config() to service_role;
grant execute on function laundry_snapshot(text) to service_role;
