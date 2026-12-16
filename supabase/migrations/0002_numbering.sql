-- Fase 1: numerazione atomica, cancellazione "morbida" per il sync e bucket allegati.
--
-- Da eseguire DOPO 0001_auth_rls.sql, incollando tutto nel SQL editor di Supabase.
-- E' idempotente: si puo' rieseguire senza danni.
--
--  1. deleted_at su tutte le tabelle  -> il sync propaga le cancellazioni
--  2. indice su (owner_id, updated_at) -> pull incrementale veloce
--  3. doc_counters + next_doc_number() -> numero progressivo atomico
--  4. indice unico sul numero documento (solo se non ci sono doppioni gia' presenti)
--  5. bucket privato "allegati" con policy per proprietario

do $$
declare
  t text;
  num_col text;
  dup int;
  tables text[] := array[
    'quotes', 'dico_documents', 'libretti_impianto', 'rcee_tipo1', 'rcee_tipo2',
    'contratti_manutenzione', 'rapporti_intervento', 'schede_fgas', 'verbali_tecnici',
    'pratiche_raee', 'notes', 'calendar_events'
  ];
begin
  foreach t in array tables loop
    if to_regclass('public.' || t) is null then
      raise notice 'Tabella public.% non esiste: saltata.', t;
      continue;
    end if;

    -- 1. cancellazione morbida
    execute format('alter table public.%I add column if not exists deleted_at timestamptz', t);

    -- 2. pull incrementale
    execute format(
      'create index if not exists %I on public.%I (owner_id, updated_at)',
      t || '_owner_updated_idx', t
    );

    -- 4. indice unico sul numero documento
    num_col := case t
      when 'quotes' then 'quote_number'
      when 'dico_documents' then 'dico_number'
      when 'libretti_impianto' then 'libretto_number'
      when 'rcee_tipo1' then 'rcee_number'
      when 'rcee_tipo2' then 'rcee_number'
      when 'contratti_manutenzione' then 'contratto_number'
      when 'rapporti_intervento' then 'rapporto_number'
      when 'schede_fgas' then 'scheda_number'
      when 'verbali_tecnici' then 'verbale_number'
      when 'pratiche_raee' then 'ddt_number'
      else null
    end;

    if num_col is not null then
      execute format(
        'select count(*) from (select 1 from public.%I where deleted_at is null and coalesce(%I, '''') <> '''' group by owner_id, %I having count(*) > 1) d',
        t, num_col, num_col
      ) into dup;

      if dup > 0 then
        raise notice 'public.%: % numeri duplicati su "%": indice unico NON creato. Correggili e riesegui.', t, dup, num_col;
      else
        execute format(
          'create unique index if not exists %I on public.%I (owner_id, %I) where deleted_at is null and coalesce(%I, '''') <> ''''',
          t || '_owner_number_uq', t, num_col, num_col
        );
      end if;
    end if;
  end loop;
end
$$;

-- 3. contatori numerazione ---------------------------------------------------

create table if not exists public.doc_counters (
  owner_id   uuid not null default auth.uid(),
  series     text not null,
  year       int  not null default 0,   -- 0 = contatore senza anno
  last_value int  not null default 0,
  primary key (owner_id, series, year)
);

alter table public.doc_counters enable row level security;
alter table public.doc_counters force row level security;

drop policy if exists owner_all on public.doc_counters;
create policy owner_all on public.doc_counters
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

revoke all on public.doc_counters from anon;
grant select, insert, update on public.doc_counters to authenticated;

-- Restituisce il prossimo numero della serie. `p_floor` e' il massimo gia' presente
-- sul dispositivo: il contatore non scende mai sotto di esso (serve al primo uso
-- e dopo numeri assegnati offline). L'upsert blocca la riga: due chiamate
-- simultanee non possono avere lo stesso numero.
create or replace function public.next_doc_number(
  p_series text,
  p_year   int default 0,
  p_floor  int default 0
) returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_owner uuid := auth.uid();
  v_floor int  := greatest(coalesce(p_floor, 0), 0);
  v_next  int;
begin
  if v_owner is null then
    raise exception 'Utente non autenticato';
  end if;

  insert into public.doc_counters (owner_id, series, year, last_value)
  values (v_owner, p_series, coalesce(p_year, 0), v_floor + 1)
  on conflict (owner_id, series, year)
  do update set last_value = greatest(public.doc_counters.last_value, v_floor) + 1
  returning last_value into v_next;

  return v_next;
end
$$;

revoke all on function public.next_doc_number(text, int, int) from public, anon;
grant execute on function public.next_doc_number(text, int, int) to authenticated;

-- 5. bucket allegati ---------------------------------------------------------
-- Percorso dei file: <user_id>/<id>.<ext>  (la prima cartella e' l'utente)

insert into storage.buckets (id, name, public, file_size_limit)
values ('allegati', 'allegati', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = 10485760;

drop policy if exists allegati_select on storage.objects;
drop policy if exists allegati_insert on storage.objects;
drop policy if exists allegati_update on storage.objects;
drop policy if exists allegati_delete on storage.objects;

create policy allegati_select on storage.objects for select to authenticated
  using (bucket_id = 'allegati' and (storage.foldername(name))[1] = auth.uid()::text);

create policy allegati_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'allegati' and (storage.foldername(name))[1] = auth.uid()::text);

create policy allegati_update on storage.objects for update to authenticated
  using (bucket_id = 'allegati' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'allegati' and (storage.foldername(name))[1] = auth.uid()::text);

create policy allegati_delete on storage.objects for delete to authenticated
  using (bucket_id = 'allegati' and (storage.foldername(name))[1] = auth.uid()::text);

-- Verifica:
-- select column_name from information_schema.columns where table_name = 'quotes' and column_name = 'deleted_at';
-- select public.next_doc_number('quotes', 0, 0);   -- da utente loggato
-- select id, public from storage.buckets where id = 'allegati';   -- public = false
