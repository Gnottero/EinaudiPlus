-- Colori dei piani più accesi e distinguibili anche con daltonismo.
-- Aggiorna solo chi ha ancora il vecchio colore di default: le scelte degli admin restano.
-- Idempotente.
update section_range set color = case lower(color)
    when '#f97316' then '#e98103'
    when '#eab308' then '#ffee05'
    when '#22c55e' then '#82fec8'
    when '#ef4444' then '#e00e2e'
    when '#3b82f6' then '#82a4fe'
    when '#a855f7' then '#8e29f1'
    when '#14b8a6' then '#00dab6'
    when '#ec4899' then '#fe33a1'
  end
where lower(color) in ('#f97316', '#eab308', '#22c55e', '#ef4444', '#3b82f6', '#a855f7', '#14b8a6', '#ec4899');
