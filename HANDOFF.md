# HANDOFF — refactoring PreventivatorePWA

## 1. Stato git
- Branch: `feat/fase-3-verbali` (non pushato, nessuna PR aperta). Base: `main` con Fase 2 già unita.
- Ultimo commit di codice: `feat(preventivo): fase 3 - modulo Preventivo e AppShell`.
- Controlli (16/12/2026): lint 0 errori (solo warning già esistenti), 466 test OK, build OK.
- Bundle iniziale: `index` + chunk condiviso `logo` ≈ 297 KB gzip (limite piano 300: margine minimo). Preventivo, Libretto, DiCo, Interventi e Contratti sono in chunk separati.

## 2. Fatto e funzionante
- Fase 0 (sicurezza) e Fase 1 (nucleo: money, data offline-first, sync, bozze, allegati, numerazione) — in `main`.
- Fase 2 (motore schema `core/forms`, kit di stampa `core/print`, `usePrint`) — in `main`.
- Fase 3: tutti i 10 moduli documento sono in `src/modules/` (schema, stampa, repository IndexedDB + sync, migrazione dal localStorage, bozza automatica). Ultimo: **Preventivo** (`modules/preventivo/`).
- `QuoteBuilder.jsx` non esiste più: la cornice (menu, titoli, azioni "crea X da Y", area di stampa) è `core/AppShell.jsx`.
- Pezzi comuni:
  - `core/data/useModuleDocument` (archivio, bozza, salva, numero al primo salvataggio, `hydrate` per i documenti di versioni vecchie)
  - `core/workspace/ModuleWorkspace` (archivio, ricerca, salva, stampa, schede compila/anteprima)
  - `core/clients.js` (rubrica clienti), `core/id.js` (`makeId`)
  - `core/router.js`: moduli e stampe caricati con `React.lazy`
- `MIGRATED_TABLES` in `core/data/tables.js`: tutte le tabelle tranne `notes` e `calendar_events`.

## 3. Da fare (secondo PLAN.md)
**Residuo Fase 3:**
- [ ] 9. Note e Calendario su repository: usano ancora `noteModel.js` / `calendarModel.js` (Supabase + localStorage, tabelle non in `MIGRATED_TABLES`). Fatto solo `prefill.date` (promemoria F-Gas nel giorno giusto).
- [x] 10. Dashboard: i documenti arrivano dai repository (fatto). Note ed eventi restano sul vecchio codice: dipendono dal punto 9, saltato su richiesta.
- [x] 11. Registro: `core/navigation.js` (gruppi e voci del menu) + `modules/index.js` (titoli barra in alto e stampa per modulo). `AppShell.jsx` non ha più menu, titoli e switch di stampa scritti a mano. Restano a mano nell'AppShell le azioni "crea X da Y" (handleCreate*) e la barra in basso su telefono (Fase 4).

**Fase 4:** menu raggruppato (Oggi/Commerciale/Cantiere/Impianti/Adempimenti) + barra in basso su telefono; tap ≥44px, input 16px; variabili di stile, via Tailwind; tema scuro prima del mount; indicatore sync; `aria-live` e conferma propria al posto di `alert`/`confirm`; segnaposto di caricamento; anteprima A4 ridotta con Stampa su mobile; service worker con precache (`vite-plugin-pwa`); icone maskable e scorciatoie; `logo.png` 1,37 MB → <100 KB; `prefers-reduced-motion`, `dvh`, safe-area.

**A fine lavoro:** aggiornare `SPEC.md` e `.cursorrules.txt` (nuova architettura, regola "un campo = una riga in schema.js"; per il preventivo anche `print.jsx`, ha un layout suo); `.github/workflows/ci.yml`.

## 4. Note tecniche e verifiche
- **Supabase, PRIMA di pubblicare:** applicare `supabase/migrations/0002_numbering.sql`. Ora serve anche ai preventivi: senza `deleted_at` la tabella `quotes` non si sincronizza (prima il vecchio codice funzionava anche senza). Verificare che `quotes` e le altre tabelle abbiano `created_at`, e che `rcee_tipo1` abbia `location`.
- Al primo avvio dopo la migrazione i documenti locali vengono spinti al server; vince `updated_at` più recente.
- Il vecchio localStorage si importa **una sola volta** per chiave (`meta.migration.imported`): rileggerlo faceva risorgere i documenti eliminati.
- Mai testato in browser reale con login e Supabase veri: solo test automatici e stampe in Edge headless.
- Preventivo, differenze volute dal vecchio: numero assegnato al primo salvataggio; importi come "1.250,00 €"; sconti negativi stampati; l'archivio è dentro il modulo (Duplica, DiCo, .json agiscono sul preventivo aperto); la rubrica è il menu a discesa del nome.
- Stampa del preventivo: piè di pagina sotto il contenuto e non in fondo all'ultima pagina (comportamento del kit, tutti i moduli).
- Sconto su iPhone: la tastiera `decimal` non ha il segno meno.
- `cleanupMigratedLegacyStorage` esiste ma non è mai chiamato: il vecchio localStorage resta (voluto, finché il sync non è confermato).
- `formatCurrency` in `lib/format.js` ha ancora il difetto del raggruppamento a 4 cifre: usare `formatEuro` (`core/money.js`).
- Rimuovere una foto da un documento non cancella il file in Storage.
- `@page` in `index.css` serve ancora alle stampe non costruite col kit.
- Confronto PDF vecchio/nuovo: harness temporaneo (cartella `cmp/` + copia del vecchio file con `git show HEAD:...`, Vite su porta libera, Edge headless `--print-to-pdf`). Rimuovere sempre l'harness e fermare il server a fine prova.
- Il tool Bash perde i backslash e i backtick in `node -e`/`sed`: per modifiche con backslash usare Edit o heredoc con script `.mjs`. I file hanno terminatori CRLF.

## 5. Fase 4 (fatta nel branch `feat/fase-4-mobile-registro`, mai provata su dispositivo reale)
- Fatto: barra in basso (`core/BottomNav.jsx`), tap 44px e input 16px, variabili di stile, Tailwind rimosso, tema scuro prima del mount, anteprima A4 adattata (`workspace/FitPage.jsx`), toast/conferma/segnaposto (`core/feedback/`), indicatore sync, service worker con precache (`vite-plugin-pwa`), icone maskable, `logo.png` 61 KB, moduli F-Gas/RAEE/RCEE/Verbali in lazy.
- Bundle iniziale ≈ 283 KB gzip (limite 300).
- Da fare: provare su telefono vero (layout, offline, installazione PWA); shortcut del manifest puntano tutti a `/` (non ci sono deep link, il router a hash non è collegato); Google Fonts esterni non in precache; i 247 colori fissi di `index.css` non sono migrati alle variabili; tema scuro non verificato a fondo; test usano `asyncUtilTimeout` 5 s (`src/test-setup.js`) per il lazy.
- Resta: punto 9 (Note/Calendario su repository, saltato), `SPEC.md`, `.cursorrules.txt`, `.github/workflows/ci.yml`.

## 6. Ciclo del preventivo e interfaccia (branch `feat/ciclo-preventivo-ui`, 22/12/2026, non committato)
- **Stati**: `modules/preventivo/status.js` (Bozza/Inviato/Accettato/Rifiutato, sollecito dopo 7 giorni). Campi `status, sent_at, reminded_at, outcome_at` dentro il documento: nessuna migrazione SQL. Lo stato si cambia con `state.patch(id, campi)` (`useModuleDocument`), che non salva le altre modifiche in corso.
- **Invio**: `SendDialog.jsx` + `core/share.js`. I link WhatsApp/email non possono allegare file: il PDF si salva dalla stampa e si allega a mano.
- **Voci già usate**: `priceHistory.js`, ricavate dai preventivi in archivio (nessuna tabella listino).
- **Clienti**: `src/clients/`, ricavati da tutti i documenti più la rubrica del dispositivo. Chi è solo in rubrica, senza documenti, resta sul singolo dispositivo.
- **Navigazione**: `core/useView.js` (schermata nell'hash, tasto Indietro), `core/CommandPalette.jsx` (Ctrl+K), `core/SidebarNav.jsx` (preferiti, gruppi richiudibili). Le scorciatoie della PWA aprono la schermata giusta.
- **Dashboard**: `buildAgenda` (agenda di oggi, scadenze). Stili in `dashboard/dashboard.css`, solo variabili; va importato dopo `index.css`.
- **Moduli**: anteprima affiancata da 1280px (`sidePreview` in `ModuleWorkspace`; esclusa la DiCo per il CAD).
- Google Fonts rimossi: JetBrains Mono è nel pacchetto (`@fontsource`), quindi funziona offline.
- I colori fissi di `index.css` sono quelli dei documenti stampati: NON vanno migrati alle variabili.
- Provato in Edge headless con dati finti (desktop, tablet, telefono, tema scuro). Mai provato con Supabase vero né su telefono vero.
- Su Windows, se vitest dice "failed to find the current suite", il terminale è in `c:\` minuscolo: rientrare nella cartella con `C:\`.

## 7. Timbro e firma (branch `feat/timbro-firma`, 23/12/2026, non committato)
- Scheda **Firma** in tutti i moduli, prima di Anteprima (`core/signatures/`, montata da `ModuleWorkspace`). Dati in `doc.sign_marks`: nessuna migrazione SQL.
- **Posizione**: mm rispetto a un elemento del documento (`anchors.js`), non al foglio: i salti pagina di stampa non la spostano. Un riquadro firma con classi nuove va segnato con `data-sign-box`.
- `SchemaPrint` avvolge ogni documento con `SignMarks`: una stampa che non passa da lì non mostra i timbri.
- **Libreria**: `<user_id>/firme/` nel bucket privato `allegati` (immagini + `elenco.json`). Serve la migrazione 0002. All'uscita si cancella dal dispositivo.
- In anteprima e stampa timbro e firma dello stesso punto sono fusi in una sola immagine a 240 dpi. Se un'immagine manca, la stampa si ferma con un avviso.
- Provato in Edge headless (10 moduli, PDF, larghezza telefono) con Supabase finto. Mai provato con Supabase vero né su telefono vero.

Regole di lavoro: niente push/PR senza richiesta, risposte caveman, trailer commit `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## 8. Firma Documenti e Calendario manutenzione (branch `feat/firma-documenti-calendario`, 29/12/2026)
- **Firma Documenti** (`src/firma/`): PDF esterni. pdf.js li mostra, `@cantoo/pdf-lib` ci scrive; ogni pagina è un `data-sign-box` per lo stesso `SignatureStudio` dei moduli (`withDate` aggiunge la data). Il file resta in memoria nell'AppShell: non va online e sparisce chiudendo l'app. PDF protetti rifiutati.
- **Calendario** (`modules/contratti/calendario*`, `CalendarioEditor.jsx`): salvato in `contratto.calendario`, nessuna migrazione SQL. Le date evitano fine settimana, feste, ponti, agosto e Natale (`problemaData`). In stampa sostituisce il contratto tramite `calendarioPrint` nell'AppShell.
- Numeri degli articoli: unica fonte `articleNumbers` in `contratti/model.js`.

## 9. File XML per il portale F-Gas (branch `feat/fgas-portale-xml`, 02/01/2027)
- `modules/fgas/portale.js`: controlli, XML per "Inserimento massivo" di interventi.fgas.it, lettura del file di ritorno. Schema ufficiale pubblico: interventi.fgas.it/#!/schemi (XSD 1.05). `PortalePanel.jsx`: schermata.
- `datiPortale.js` è generato da elenco comuni ISTAT + lista gas del portale: rigenerarlo se cambiano.
- Validato con l'XSD ufficiale (603 interventi, tutte le combinazioni) e in Edge headless. Mai caricato da noi sul portale vero: serve l'accesso dell'impresa.
- Primo caricamento vero (Dario, 02/01/2027): rifiutato, testo dell'errore non noto. Il file aveva certificato e patentino di esempio (`...DEMO...`, salvati sul dispositivo), civico "SC" e un carattere invisibile nel catasto. Ora: `certificatoFinto` li blocca, tutti i dati restano correggibili (`campiModifica`), una scheda esportata o trasmessa si può rimettere in lista. Da riprovare sul portale con i numeri veri.
- Nuovi campi solo dentro il documento: nessuna migrazione SQL.
