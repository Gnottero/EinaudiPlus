-- claim_machine_nudge (071): chi si avvisa, e una volta sola.
\set ON_ERROR_STOP on
delete from laundry_booking; delete from push_sub; delete from telegram_sub;
delete from rate_limit where bucket like 'nudge:%';

-- Il turno in corso adesso e i due precedenti, ricavati dall'orologio.
create temp table t as
  select l.id as lid, k, w.ws, d.day, s.slot
  from laundry l
  cross join generate_series(0, 2) as k
  cross join lateral (select current_week_start(l.tz) - 7 * n as ws from generate_series(0, 2) n) w
  cross join generate_series(0, 6) as d(day)
  cross join generate_series(0, l.n_slots - 1) as s(slot)
  where l.id = laundry_for_room('V112')
    and now() >= slot_start_at(l.id, w.ws, d.day, s.slot) + make_interval(mins => k * l.slot_len_min)
    and now() <  slot_start_at(l.id, w.ws, d.day, s.slot) + make_interval(mins => (k + 1) * l.slot_len_min);

-- Fra l'ultimo turno di un giorno e il primo del successivo non c'e' niente
-- da provare: in quei minuti le asserzioni si saltano.
select exists (select 1 from t where k = 0) as in_turno \gset
\if :in_turno
insert into laundry_booking (laundry_id, week_start, day, slot, machine_code, room, created_by)
  select lid, ws, day, slot, 'W-A', case k when 0 then 'V112' else 'V114' end, 'user' from t where k < 2;

select _ok('senza notifiche non si avvisa',
  claim_machine_nudge('V112', 'W-A')->>'error' = 'notifiche non attive');
insert into push_sub (laundry_id, room, endpoint, p256dh, auth)
  select lid, 'V114', 'https://example.test/x', 'p', 'a' from t where k = 1;
select _ok('avvisa il turno precedente', claim_machine_nudge('V112', 'W-A')->>'room' = 'V114');
select _ok('una volta sola', claim_machine_nudge('V112', 'W-A')->>'error' = 'già avvisata');
select _ok('chi non ha il turno non avvisa', claim_machine_nudge('V115', 'W-A')->>'error' = 'non è il tuo turno');
\else
\echo 'nessun turno in corso: asserzioni nudge saltate'
\endif
