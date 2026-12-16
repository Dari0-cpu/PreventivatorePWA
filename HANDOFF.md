# HANDOFF — refactoring PreventivatorePWA

## 1. Stato git
- Branch: `feat/fase-3-verbali` (non pushato, nessuna PR aperta). Base: `main` con Fase 2 già unita.
- `git status`: pulito prima di questo file.
- Ultimo commit di codice: `cf9ba84` feat(rcee1). Prima: `bf95036` feat(verbali).
- Controlli: lint 0 errori (solo warning già esistenti: CadEditor, DicoPrintPreview, ecc.), 369 test OK, build OK (bundle 387 KB gzip, limite piano 300).

## 2. Fatto e funzionante
- Fase 0 (sicurezza) e Fase 1 (nucleo: money, data offline-first, sync, bozze, allegati, numerazione) — in `main`.
- Fase 2 (motore schema `core/forms`, kit di stampa `core/print`, `usePrint`) — in `main`.
- Fase 3: **Verbali** e **RCEE 1** migrati (`src/modules/verbali`, `src/modules/rcee1`): schema, stampa del kit, repository IndexedDB + sync, migrazione dal localStorage, bozza automatica, test con dati nel formato vecchio.
- Pezzi comuni pronti per i prossimi moduli:
  - `core/data/useModuleDocument` (archivio, bozza, salva, numero al primo salvataggio)
  - `core/workspace/ModuleWorkspace` (archivio, ricerca, salva, stampa, schede compila/anteprima)
  - `core/print/resolveIssuer`, classe `pk-dense`
  - campo `cliente` con `map` / `clientDefaults` / `fromClient`; campo `text` con `suggestions`; `onChange(nextDoc, prevDoc)` sui campi
- `MIGRATED_TABLES = ['verbali_tecnici', 'rcee_tipo1']` in `core/data/tables.js`: solo queste usano il nucleo dati; le altre usano ancora il loro vecchio codice.

## 3. Da fare (secondo PLAN.md)
**Fase 3, in ordine:**
1. [x] RCEE 2 (`src/modules/rcee2`, parti comuni in `src/modules/rceeShared`)
2. [x] F-Gas (`src/fgas/`; mantenere `computeFgasDeadlineInfo`, `computeLeakCheckRule`)
3. [x] RAEE (`src/raee/`; peso × quantità, `raeeModel.js:461`; manca "crea da Libretto") — fatto: peso × quantità, "crea da Libretto" collegato
4. [x] Contratti (`computeContrattoAnnualFee`) — fatto: schema, KPI canone corretto per i contratti a tabella, layout di stampa invariato
5. [x] Interventi (`src/modules/interventi`) — fatto: schema, stampa invariata, foto con fase, modulo in React.lazy
6. [x] DiCo (`src/modules/dico`, CAD in `modules/dico/cad`) — fatto: CAD come campo custom, stampa invariata, modulo in React.lazy
7. [x] Libretto (estrazione AI come `custom`, risultato applicato al documento *corrente*) — `modules/libretto/`; analisi in `useNameplateQueue.js`, scartata se si apre un altro libretto
8. [ ] Preventivo (componente personalizzato su repository/`money`/kit; sconti negativi mostrati)
9. [ ] Note e Calendario (`prefill.date`, corregge il promemoria F-Gas)
10. [ ] Dashboard (legge dai repository)
11. [ ] Smontaggio `QuoteBuilder.jsx` → `core/AppShell.jsx` + registro `modules/index.js` (`{id, label, icon, group, route, schema, repository, load, badge, createFrom}`), con `React.lazy` per modulo.

**Fase 4:** menu raggruppato (Oggi/Commerciale/Cantiere/Impianti/Adempimenti) + barra in basso su telefono; tap ≥44px, input 16px; variabili di stile, via Tailwind; tema scuro prima del mount; indicatore sync; `aria-live` e conferma propria al posto di `alert`/`confirm`; segnaposto di caricamento; anteprima A4 ridotta con Stampa su mobile; service worker con precache (`vite-plugin-pwa`); icone maskable e scorciatoie; `logo.png` 1,37 MB → <100 KB; `prefers-reduced-motion`, `dvh`, safe-area.

**A fine lavoro:** aggiornare `SPEC.md` e `.cursorrules.txt` (nuova architettura, regola "un campo = una riga in schema.js"); `.github/workflows/ci.yml`.

## 4. Note tecniche e verifiche
- **Supabase:** applicare `supabase/migrations/0002_numbering.sql` (il sync scrive `deleted_at`; senza, i record vanno in `_error` ma restano locali). Verificare che `rcee_tipo1` abbia la colonna `location` (la scriviamo come faceva il vecchio codice).
- Al primo avvio dopo la migrazione i documenti locali vengono spinti al server; vince `updated_at` più recente.
- Mai testato in browser reale con login e Supabase veri: solo test automatici e PDF di Edge headless.
- Gli altri 8 `handlePrint*` in `QuoteBuilder.jsx` usano ancora `previousTitle` + `window.print()`; i moduli migrati usano `runPrintFlow`.
- `cleanupMigratedLegacyStorage` esiste ma non è mai chiamato: il vecchio localStorage resta (voluto, finché il sync non è confermato).
- `formatCurrency` in `lib/format.js` ha ancora il difetto del raggruppamento a 4 cifre: usare `formatEuro` (`core/money.js`).
- Rimuovere una foto da un documento non cancella il file in Storage.
- Piè di pagina dell'ultima pagina di stampa: resta sotto il contenuto invece che in fondo (comportamento del kit, tutti i moduli).
- `@page` in `index.css` resta finché non migra l'ultimo modulo.
- Confronto PDF vecchio/nuovo: harness temporaneo (pagina `cmp.html` + copia del vecchio file con `git show HEAD:...`, Vite su porta spare, Edge headless `--print-to-pdf`; per vederlo serve pdf.js + screenshot via CDP perché `pdftoppm` non c'è). Rimuovere sempre l'harness a fine prova.
- Il tool Bash perde i backslash e i backtick in `node -e`/`sed`: per modifiche con backslash usare Edit o heredoc con script `.mjs`. I file hanno terminatori CRLF.

## 5. Prossimo blocco alla ripartenza
**Migrare RCEE 2** sul modello di RCEE 1:
1. leggere `src/rcee/{rceeModel.js,RceeView.jsx,RceePrintPreview.jsx}`;
2. creare `src/modules/rcee2/` (model, schema, print, repository, Rcee2Module con `ModuleWorkspace`, fixtures, test);
3. aggiungere `rcee_tipo2` a `MIGRATED_TABLES` e il suo `toRow` in `tables.js`;
4. collegare in `QuoteBuilder.jsx` con `useModuleDocument` (stato, handler, dashboard, badge, stampa) ed eliminare i vecchi file;
5. confronto PDF, lint/test/build, commit sul branch.

Regole di lavoro: sessione principale, niente sub-agenti, risposte in italiano "caveman" (brevi), trailer commit `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`, niente push/PR senza richiesta.
