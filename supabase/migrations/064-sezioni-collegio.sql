-- 064 — Le altre sezioni del Collegio Einaudi: Crocetta (C), San Paolo (S),
-- Po (P) e Mole (M), accanto a Valentino (V).
--
-- ⚠️ INTERVALLI DI CAMERE E NUMERO DI LAVATRICI SONO PROVVISORI: non sono dati
-- veri. Tre piani (101-150, 201-250, 301-350) e tre coppie per lavanderia, da
-- correggere dal pannello (scheda Sezioni, superadmin). Ogni sezione parte con
-- la propria lavanderia; la condivisione si imposta dagli intervalli.
--
-- Idempotente: una sezione con la stessa lettera o lo stesso nome non si tocca.

do $$
declare
  s record;
  v_lav smallint;
  v_r jsonb;
begin
  for s in
    select * from (values
      (1, 'C', 'Crocetta',  'crocetta',  'Lavanderia Crocetta',  array['#f97316','#eab308','#22c55e']),
      (2, 'S', 'San Paolo', 'san-paolo', 'Lavanderia San Paolo', array['#ef4444','#3b82f6','#a855f7']),
      (3, 'P', 'Po',        'po',        'Lavanderia Po', array['#14b8a6','#ec4899','#f97316']),
      (4, 'M', 'Mole',      'mole',      'Lavanderia Mole', array['#eab308','#22c55e','#3b82f6'])
    ) as t(ord, code, name, slug, lav_name, colori)
    order by ord
  loop
    continue when exists (select 1 from section where code = s.code or lower(name) = lower(s.name));

    select id into v_lav from laundry where slug = s.slug;
    if v_lav is null then
      v_r := laundry_admin_create(s.slug, s.lav_name, 3::smallint);
      if not (v_r->>'ok')::boolean then
        raise exception 'lavanderia %: %', s.slug, v_r->>'error';
      end if;
      v_lav := (v_r->>'id')::smallint;
    end if;

    v_r := section_admin_create(s.code, null::smallint, s.name, '{}'::jsonb, (
      select jsonb_agg(jsonb_build_object(
        'label', p || '° piano', 'from', p * 100 + 1, 'to', p * 100 + 50,
        'laundry_id', v_lav, 'color', s.colori[p]) order by p)
      from generate_series(1, 3) p));
    if not (v_r->>'ok')::boolean then
      raise exception 'sezione %: %', s.name, v_r->>'error';
    end if;
  end loop;
end $$;
