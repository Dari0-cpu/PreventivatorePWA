-- 0001_auth_rls.sql
-- Protegge tutte le tabelle: owner_id + RLS + accesso solo a utenti autenticati.
--
-- PRIMA di eseguirla:
--   1. Supabase > Authentication > Users > "Add user" (email + password, "Auto Confirm User").
--   2. Supabase > Authentication > Sign In / Providers > Email: disattiva "Allow new users to sign up".
-- Poi incolla tutto nel SQL editor ed esegui. E' idempotente.

do $$
declare
  v_owner uuid;
  v_users int;
  t text;
  p record;
  tables text[] := array[
    'quotes', 'dico_documents', 'libretti_impianto', 'rcee_tipo1', 'rcee_tipo2',
    'contratti_manutenzione', 'rapporti_intervento', 'schede_fgas', 'verbali_tecnici',
    'pratiche_raee', 'notes', 'calendar_events'
  ];
begin
  select count(*) into v_users from auth.users;
  if v_users <> 1 then
    raise exception 'Serve esattamente 1 utente in auth.users (trovati %). Crealo prima di eseguire.', v_users;
  end if;
  select id into v_owner from auth.users limit 1;

  foreach t in array tables loop
    if to_regclass('public.' || t) is null then
      raise notice 'Tabella public.% non esiste: saltata.', t;
      continue;
    end if;

    -- colonna proprietario + backfill
    execute format('alter table public.%I add column if not exists owner_id uuid default auth.uid()', t);
    execute format('update public.%I set owner_id = %L where owner_id is null', t, v_owner);
    execute format('alter table public.%I alter column owner_id set not null', t);

    -- RLS attiva (anche per il proprietario della tabella)
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);

    -- rimuove tutte le policy vecchie (allow_all / Accesso completo ...)
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;

    -- una sola policy: solo utenti loggati, solo le proprie righe
    execute format(
      'create policy owner_all on public.%I for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid())',
      t
    );

    -- anon non deve poter fare nulla
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end
$$;

-- Verifica (deve mostrare rowsecurity = true e una sola policy 'owner_all' per tabella):
-- select tablename, rowsecurity from pg_tables where schemaname = 'public';
-- select tablename, policyname, roles from pg_policies where schemaname = 'public';
