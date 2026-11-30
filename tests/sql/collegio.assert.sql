-- Le cinque sezioni del collegio (migrazione 064): ognuna deve poter usare
-- lavanderia, sale e vedere la propria configurazione. Solo Postgres locale.
\set ON_ERROR_STOP on

create or replace function _ok(p_name text, p_cond boolean) returns void language plpgsql as $$
begin
  if p_cond is not true then raise exception 'FAIL: %', p_name; end if;
  raise notice 'ok    %', p_name;
end $$;

select _ok('cinque sezioni', (select string_agg(code, ',' order by number) from section) = 'V,C,S,P,M');

do $$
declare c text; r text; v jsonb;
begin
  foreach c in array array['V','C','S','P','M'] loop
    r := c || '101';
    perform _ok(r || ' valida', is_valid_room(r));
    v := laundry_snapshot(r);
    perform _ok(c || ': snapshot con la sua sezione e 3 coppie',
      v->'section'->>'code' = c and (v->>'pairs')::int = 3);
    -- Po e Mole condividono la lavanderia: ognuna prenota un turno diverso.
    perform _ok(c || ': prenota la lavanderia',
      (book_laundry(r, 2, case c when 'P' then 5 when 'M' then 6 else 4 end, 'W-A')->>'ok')::boolean);
    perform _ok(c || ': prenota la sala cinema',
      (book_space('cinema', 2, 600, 660, r, 'private', section_of_room(r))->>'ok')::boolean);
    perform _ok(c || ': prenota la sala musica',
      (book_space('music', 2, 600, 660, r, null, section_of_room(r))->>'ok')::boolean);
    perform _ok(c || ': agenda polivalente', conference_agenda(30, section_of_room(r)) is not null);
  end loop;
end $$;

select _ok('Po e Mole: stessa lavanderia', laundry_for_room('P101') = laundry_for_room('M101'));
select _ok('le altre separate', (select count(distinct laundry_for_room(x || '101')) from unnest(array['V','C','S','P']) x) = 4);
select _ok('Mole vede occupato il turno di Po', book_laundry('M101', 2, 5, 'W-A')->>'error' = 'occupata');
