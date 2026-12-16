import React from 'react';
import { formatCurrency, formatDate, parseAmount } from '../../lib/format';
import {
  OPERAZIONI_INCLUSE_PRESET,
  PERIODICITA_VISITE,
  QUALIFICHE_RESPONSABILE,
  TIPOLOGIE_CONTRATTO,
  computeContrattoAnnualFee,
  computeVoceServizioTotals,
  normalizeContratto,
} from './model';
import logoUrl from '../../assets/logo.png';

function BlankVal({ value, width = 70 }) {
  const clean = String(value ?? '').trim();
  if (!clean) {
    return (
      <span className="cnt-blank" style={{ minWidth: width }}>
        &nbsp;
      </span>
    );
  }
  return <strong>{clean}</strong>;
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Layout del contratto (testo legale su più pagine): `print.layout` dello schema. */
export function ContrattoPrint({ doc, issuer }) {
  const contratto = normalizeContratto(doc);
  const comm = contratto.committente;
  const ub = contratto.ubicazione;
  const norm = contratto.normativa;
  const imp = contratto.impresa_extra;
  const cl = contratto.clausole;
  const te = contratto.tariffe_extra;

  const apparecchi = contratto.apparecchi || [];
  const vociServizio = contratto.voci_servizio || [];
  const selectedOps = contratto.operazioni_incluse || [];
  const isTabella = contratto.modalita_corrispettivo === 'tabella' && vociServizio.length > 0;

  const companyName = issuer?.name || 'CRI.MA. IMPIANTI S.R.L.';
  const companyVat = issuer?.vat || '17953441007';
  const companyAddr = issuer?.address || 'Via Gabrio Casati n. 15, 00012 Guidonia Montecelio (RM)';
  const companyPhone = issuer?.phone || '+39 348 3352372';
  const companyEmail = issuer?.email || 'info.crimaimpianti@gmail.com';
  const companyPec = imp.pec || 'crimaimpianti@pec.it';
  const companyRea = imp.rea || '1752188';
  const companyCciaa = imp.cciaa_prov || 'RM';

  const formatCivico = (civ) => {
    const clean = String(civ || '').trim();
    if (!clean) return '';
    if (/^(s\.?\s*n\.?\s*c\.?|s\.?\s*c\.?)$/i.test(clean)) return 's.n.c.';
    if (/^(n°|n\.|num|km)/i.test(clean)) return clean;
    return `n. ${clean}`;
  };

  const fullCommName = [comm.nome, comm.cognome].filter(Boolean).join(' ');
  const commTitleName = comm.ragione_sociale || fullCommName || '';
  const commSignLabel =
    fullCommName && comm.ragione_sociale
      ? `${comm.ragione_sociale} (${fullCommName})`
      : commTitleName || 'Il Committente / Cliente';

  const qualificaLabel =
    QUALIFICHE_RESPONSABILE.find((q) => q.id === comm.qualifica)?.label || 'Responsabile';

  const tipoLabel =
    TIPOLOGIE_CONTRATTO.find((t) => t.id === contratto.tipologia_contratto)?.label ||
    'Manutenzione Programmata';

  const periodicitaObj =
    PERIODICITA_VISITE.find((p) => p.id === contratto.periodicita) || PERIODICITA_VISITE[0];

  const subAddress = [
    ub.scala ? `Sc. ${ub.scala}` : '',
    ub.piano ? `P. ${ub.piano}` : '',
    ub.interno ? `Int. ${ub.interno}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const impiantoAddr = [
    ub.indirizzo,
    formatCivico(ub.civico),
    ub.cap,
    ub.comune,
    ub.provincia ? `(${ub.provincia})` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const commAddr = [
    comm.indirizzo,
    comm.cap,
    comm.comune,
    comm.provincia ? `(${comm.provincia})` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const canoneTotale = computeContrattoAnnualFee(contratto);
  const totalVisiteTabella = vociServizio.reduce(
    (s, v) => s + computeVoceServizioTotals(v).visitsPerYear,
    0,
  );
  const activeOps = OPERAZIONI_INCLUSE_PRESET.filter((op) => selectedOps.includes(op.id));

  const mainTitle =
    (contratto.titolo_copertina || '').trim() || 'CONTRATTO DI MANUTENZIONE PROGRAMMATA';
  const coverEyebrow =
    (contratto.occhiello_copertina || '').trim() ||
    'FASCICOLO CONTRATTUALE DI MANUTENZIONE IMPIANTI';
  const coverSubtitle = (contratto.sottotitolo_copertina || '').trim() || tipoLabel;

  const showLibrettoRefs =
    Boolean(cl.riferimenti_libretto) ||
    Boolean(contratto.codice_catasto) ||
    Boolean(contratto.source_libretto_number);

  const hasNormativeAdempimenti =
    Boolean(norm.include_rcee_tipo2) ||
    Boolean(norm.include_rcee_tipo1) ||
    Boolean(norm.obbligo_controllo_perdite_5t);

  // Calcolo dinamico dei numeri di articolo per mantenere riferimenti incrociati sempre esatti
  const articleOrder = [
    { key: 'parti_oggetto', enabled: true },
    { key: 'requisiti', enabled: Boolean(cl.requisiti_dm37) },
    { key: 'rct_personale', enabled: Boolean(cl.rct_personale) },
    { key: 'servizio', enabled: true },
    { key: 'assistenza_extra', enabled: Boolean(cl.assistenza_extra) },
    { key: 'esclusioni', enabled: true },
    { key: 'mancato_accesso', enabled: Boolean(cl.mancato_accesso) },
    { key: 'obblighi_cliente', enabled: true },
    { key: 'durata_risoluzione', enabled: true },
    { key: 'corrispettivi', enabled: true },
    { key: 'tariffe_extra', enabled: Boolean(cl.tariffe_extra) },
    { key: 'smaltimento_rifiuti', enabled: Boolean(cl.smaltimento_rifiuti) },
    { key: 'privacy', enabled: true },
    { key: 'modifiche_foro', enabled: true },
  ].filter((a) => a.enabled);

  const artNum = {};
  articleOrder.forEach((a, idx) => {
    artNum[a.key] = idx + 1;
  });

  // Richiami dinamici per Art. 1456 c.c. (solo articoli realmente obbligazioni dell'Impresa)
  const impresaObligationArts = [
    artNum.rct_personale,
    artNum.servizio,
    artNum.assistenza_extra,
    artNum.smaltimento_rifiuti,
  ]
    .filter(Boolean)
    .map((n) => `Art. ${n}`);

  // Richiami dinamici per Doppia Firma ex artt. 1341–1342 c.c.
  const clausole1341List = [
    artNum.esclusioni ? `Art. ${artNum.esclusioni} (Esclusioni)` : '',
    artNum.mancato_accesso
      ? `Art. ${artNum.mancato_accesso} (Spostamenti e addebito mancato accesso)`
      : '',
    artNum.obblighi_cliente
      ? `Art. ${artNum.obblighi_cliente} (Obblighi del Cliente e limitazione di responsabilità)`
      : '',
    artNum.durata_risoluzione
      ? `Art. ${artNum.durata_risoluzione} (Durata, rinnovo tacito, disdetta${
          cl.risolutiva_espressa ? ' e clausola risolutiva espressa' : ''
        })`
      : '',
    cl.adeguamento_tariffe && artNum.corrispettivi
      ? `Art. ${artNum.corrispettivi} (Adeguamento tariffe al rinnovo)`
      : '',
    artNum.modifiche_foro ? `Art. ${artNum.modifiche_foro} (Foro competente esclusivo)` : '',
  ].filter(Boolean);

  const docYear = (contratto.date || '').slice(0, 4) || new Date().getFullYear();

  return (
    <div className="dico-doc cnt-doc" id="documento-contratto">
      {/* ==================== COPERTINA OPZIONALE (PAGINA 1 DEDICATA) ==================== */}
      {contratto.include_copertina ? (
        <section className="cnt-cover">
          <div className="cnt-cover-accent-bar" />
          <div className="cnt-cover-inner">
            {/* Top header */}
            <div className="cnt-cover-top">
              <div className="cnt-cover-brand">
                <img
                  src={logoUrl}
                  alt="Logo"
                  className="cnt-cover-logo"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                <div>
                  <div className="cnt-cover-company">{companyName}</div>
                  <div className="cnt-cover-company-sub">
                    Impianti Termoidraulici, Climatizzazione &amp; Manutenzione Programmata
                  </div>
                </div>
              </div>
              <div className="cnt-cover-pill">
                <span>CONTRATTO N° {contratto.contratto_number || '—'}</span>
                <small>ANNO {docYear}</small>
              </div>
            </div>

            {/* Center Hero */}
            <div className="cnt-cover-hero">
              <div className="cnt-cover-eyebrow">{coverEyebrow}</div>
              <h1 className="cnt-cover-title">{mainTitle}</h1>
              <div className="cnt-cover-rule" />
              {coverSubtitle ? <div className="cnt-cover-subtitle">{coverSubtitle}</div> : null}
            </div>

            {/* Summary Dossier Box */}
            <div className="cnt-cover-card">
              <div className="cnt-cover-card-head">SCHEDA SINTETICA DEL CONTRATTO</div>
              <div className="cnt-cover-grid">
                <div className="cnt-cover-field cnt-cover-span2">
                  <span className="cnt-cover-k">Committente / Cliente</span>
                  <span className="cnt-cover-v cnt-cover-v-lg">
                    {commTitleName || 'Da definire'}
                  </span>
                  {comm.p_iva || comm.codice_fiscale ? (
                    <span className="cnt-cover-meta">
                      {[
                        comm.p_iva ? `P.IVA ${comm.p_iva}` : '',
                        comm.codice_fiscale ? `C.F. ${comm.codice_fiscale}` : '',
                        comm.rea ? `REA ${comm.rea}` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  ) : null}
                </div>

                <div className="cnt-cover-field cnt-cover-span2">
                  <span className="cnt-cover-k">Ubicazione Impianto</span>
                  <span className="cnt-cover-v">
                    {impiantoAddr || 'Da definire'}
                    {subAddress ? ` (${subAddress})` : ''}
                  </span>
                </div>

                <div className="cnt-cover-field">
                  <span className="cnt-cover-k">Decorrenza e Durata</span>
                  <span className="cnt-cover-v">
                    Dal {formatDate(contratto.data_inizio) || '____/____/____'} al{' '}
                    {formatDate(contratto.data_scadenza) || '____/____/____'}
                  </span>
                </div>

                <div className="cnt-cover-field">
                  <span className="cnt-cover-k">Corrispettivo Annuo</span>
                  <span className="cnt-cover-v cnt-cover-v-accent">
                    {canoneTotale > 0
                      ? `€ ${formatCurrency(canoneTotale)} ${contratto.regime_iva || ''}`
                      : 'Come da Art. Corrispettivi'}
                  </span>
                </div>

                <div className="cnt-cover-field">
                  <span className="cnt-cover-k">Piano Visite / Copertura</span>
                  <span className="cnt-cover-v">
                    {isTabella
                      ? `${vociServizio.length} servizi · ${totalVisiteTabella} visite/anno complessive`
                      : periodicitaObj.label}
                  </span>
                </div>

                <div className="cnt-cover-field">
                  <span className="cnt-cover-k">Data Stipula &amp; Struttura</span>
                  <span className="cnt-cover-v">
                    {formatDate(contratto.date) || '____/____/____'} · {articleOrder.length}{' '}
                    Articoli
                  </span>
                </div>
              </div>
            </div>

            {/* Footer Impresa */}
            <div className="cnt-cover-footer">
              <div>
                <strong>{companyName}</strong>
                <div>{companyAddr}</div>
                <div>
                  P.IVA / C.F. {companyVat} · CCIAA {companyCciaa} REA {companyRea}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div>Tel. {companyPhone}</div>
                <div>PEC: {companyPec}</div>
                <div>Email: {companyEmail}</div>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* ==================== CORPO DEL CONTRATTO (FLUSSO MULTI-PAGINA DINAMICO) ==================== */}
      <table className="cnt-flow-table">
        <thead>
          <tr>
            <td>
              <div className="cnt-running-header">
                <span>
                  <strong>{companyName}</strong> · Contratto di Manutenzione N°{' '}
                  {contratto.contratto_number || '—'}
                </span>
                <span>{commTitleName || 'Committente'}</span>
              </div>
            </td>
          </tr>
        </thead>

        <tfoot>
          <tr>
            <td>
              <div className="cnt-running-footer">
                <span>
                  {companyName} · P.IVA {companyVat} · PEC {companyPec} · Tel. {companyPhone}
                </span>
                <span>
                  Contratto N° {contratto.contratto_number || '—'} del{' '}
                  {formatDate(contratto.date) || '____/____/____'}
                </span>
              </div>
            </td>
          </tr>
        </tfoot>

        <tbody>
          {/* TESTATA INTERNA DEL DOCUMENTO */}
          <tr>
            <td>
              <div className="cnt-doc-head">
                <div className="cnt-doc-head-left">
                  <img
                    src={logoUrl}
                    alt="Logo"
                    className="cnt-doc-logo"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                  <div>
                    <div className="cnt-doc-title">{mainTitle}</div>
                    <div className="cnt-doc-sub">
                      {showLibrettoRefs
                        ? `${tipoLabel} · D.P.R. 74/2013 · R.R. Lazio n. 30/2020 · D.M. 37/08`
                        : `${tipoLabel} · D.M. 37/08`}
                    </div>
                  </div>
                </div>
                <div className="cnt-doc-badge">
                  <div>
                    Contratto N° <strong>{contratto.contratto_number || '—'}</strong>
                  </div>
                  <div>Data: {formatDate(contratto.date) || '____/____/________'}</div>
                  {contratto.source_libretto_number ? (
                    <div>Rif. Libretto N° {contratto.source_libretto_number}</div>
                  ) : null}
                </div>
              </div>
            </td>
          </tr>

          {/* ==================== ART. 1 — PARTI E OGGETTO ==================== */}
          <tr>
            <td>
              <article className="cnt-article">
                <h4>Art. {artNum.parti_oggetto} — Parti e Oggetto del Contratto</h4>
                <div className="cnt-parties-box">
                  <div className="cnt-party-block">
                    <div className="cnt-party-tag">TRA — IMPRESA MANUTENTRICE</div>
                    <p>
                      <strong>{companyName}</strong>, con sede legale e domicilio fiscale in{' '}
                      <strong>{companyAddr}</strong>, tel. {companyPhone}, email {companyEmail}, PEC{' '}
                      <strong>{companyPec}</strong>, Partita IVA e Codice Fiscale{' '}
                      <strong>{companyVat}</strong>, iscritta alla CCIAA ({companyCciaa}) al REA n.{' '}
                      <strong>{companyRea}</strong>
                      {imp.legale_rapp_nome ? (
                        <>
                          , nella persona del {imp.legale_rapp_ruolo || 'Legale Rappresentante'}{' '}
                          <strong>{imp.legale_rapp_nome}</strong>
                          {imp.legale_rapp_nascita ? `, ${imp.legale_rapp_nascita}` : ''}
                          {imp.legale_rapp_cf ? `, C.F. ${imp.legale_rapp_cf}` : ''}
                        </>
                      ) : null}
                      , di seguito denominata per brevità <em>“Impresa”</em>;
                    </p>
                  </div>

                  <div className="cnt-party-block cnt-party-divider">
                    <div className="cnt-party-tag">
                      E — COMMITTENTE / CLIENTE ({qualificaLabel.toUpperCase()})
                    </div>
                    <p>
                      <BlankVal value={commTitleName} width={190} />
                      {commAddr ? (
                        <>
                          , con sede/residenza in <strong>{commAddr}</strong>
                        </>
                      ) : null}
                      {comm.p_iva ? (
                        <>
                          , Partita IVA <strong>{comm.p_iva}</strong>
                        </>
                      ) : null}
                      {comm.codice_fiscale ? (
                        <>
                          , Codice Fiscale <strong>{comm.codice_fiscale}</strong>
                        </>
                      ) : null}
                      {comm.rea ? (
                        <>
                          , REA n. <strong>{comm.rea}</strong>
                        </>
                      ) : null}
                      {comm.ragione_sociale && fullCommName ? (
                        <>
                          , nella persona del {comm.legale_rapp_ruolo || 'Legale Rappresentante'}{' '}
                          <strong>{fullCommName}</strong>
                          {comm.legale_rapp_nascita ? `, ${comm.legale_rapp_nascita}` : ''}
                        </>
                      ) : null}
                      {comm.telefono || comm.email ? (
                        <>
                          {' '}
                          (contatti:{' '}
                          {[comm.telefono ? `Tel. ${comm.telefono}` : '', comm.email || '']
                            .filter(Boolean)
                            .join(' · ')}
                          )
                        </>
                      ) : null}
                      , di seguito denominato per brevità <em>“Cliente”</em> o{' '}
                      <em>“Committente”</em>.
                    </p>
                  </div>
                </div>

                <p style={{ marginTop: 7 }}>
                  Con il presente accordo si stipula il contratto per il servizio di{' '}
                  <strong>
                    {contratto.oggetto_sintetico?.trim()
                      ? contratto.oggetto_sintetico.trim()
                      : tipoLabel.toLowerCase()}
                  </strong>{' '}
                  relativo agli impianti installati presso l’immobile sito in{' '}
                  <BlankVal value={impiantoAddr} width={190} />
                  {subAddress ? ` (${subAddress})` : ''}.
                </p>

                {(showLibrettoRefs ||
                  ub.foglio ||
                  ub.particella ||
                  ub.pod ||
                  ub.pdr ||
                  contratto.referente_loco) && (
                  <div className="cnt-meta-strip">
                    {showLibrettoRefs ? (
                      <>
                        <span>
                          <strong>Codice Catasto (Lazio):</strong>{' '}
                          <BlankVal value={contratto.codice_catasto} width={70} />
                        </span>
                        <span>
                          <strong>Rif. Libretto:</strong>{' '}
                          <BlankVal value={contratto.source_libretto_number} width={45} />
                        </span>
                      </>
                    ) : null}
                    {ub.foglio || ub.particella || ub.subalterno ? (
                      <span>
                        <strong>Catasto:</strong> Fg. {ub.foglio || '—'} · Part.{' '}
                        {ub.particella || '—'} · Sub. {ub.subalterno || '—'}
                      </span>
                    ) : null}
                    {ub.pod || ub.pdr ? (
                      <span>
                        <strong>Utenze:</strong>{' '}
                        {[ub.pod ? `POD ${ub.pod}` : '', ub.pdr ? `PDR ${ub.pdr}` : '']
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    ) : null}
                    {contratto.referente_loco || contratto.telefono_loco ? (
                      <span>
                        <strong>Referente in loco:</strong>{' '}
                        {[contratto.referente_loco, contratto.telefono_loco]
                          .filter(Boolean)
                          .join(' · ')}
                        {contratto.note_accesso ? ` (${contratto.note_accesso})` : ''}
                      </span>
                    ) : null}
                  </div>
                )}

                {apparecchi.length > 0 ? (
                  <div style={{ marginTop: 8 }}>
                    <div className="cnt-sublabel">
                      Elenco apparecchi e componenti oggetto di manutenzione ({apparecchi.length})
                    </div>
                    <table className="cnt-table">
                      <thead>
                        <tr>
                          <th style={{ width: '8%' }}>Sigla</th>
                          <th style={{ width: '24%' }}>Apparecchio / Tipologia</th>
                          <th style={{ width: '14%' }}>Locale</th>
                          <th style={{ width: '12%' }}>Marca</th>
                          <th style={{ width: '15%' }}>Modello</th>
                          <th style={{ width: '13%' }}>Matricola</th>
                          <th style={{ width: '14%' }}>Potenza / Gas</th>
                        </tr>
                      </thead>
                      <tbody>
                        {apparecchi.map((app, idx) => (
                          <tr key={app.id || idx}>
                            <td>
                              <strong>{app.sigla || idx + 1}</strong>
                            </td>
                            <td>{app.categoria || '—'}</td>
                            <td>{app.ubicazione_locale || '—'}</td>
                            <td>{app.fabbricante || '—'}</td>
                            <td>{app.modello || '—'}</td>
                            <td>{app.matricola || '—'}</td>
                            <td>
                              {[app.potenza_kw, app.gas_info].filter(Boolean).join(' · ') || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </article>
            </td>
          </tr>

          {/* ==================== ART. REQUISITI TECNICO-PROFESSIONALI ==================== */}
          {artNum.requisiti ? (
            <tr className="cnt-avoid-break">
              <td>
                <article className="cnt-article">
                  <h4>Art. {artNum.requisiti} — Requisiti Tecnico-Professionali</h4>
                  <p>
                    L’Impresa dichiara di possedere tutti i requisiti tecnico-professionali e
                    amministrativi previsti dalla normativa vigente per l’espletamento delle
                    prestazioni indicate nel presente contratto, con particolare riferimento
                    all’iscrizione presso la Camera di Commercio ({companyCciaa}, REA n.{' '}
                    {companyRea}) e, ove richiesto dalla tipologia di intervento, all’abilitazione
                    ai sensi dell’<strong>{imp.abilitazioni_dm37}</strong>
                    {norm.include_fgas
                      ? ', nonché alla certificazione aziendale e del personale ai sensi della normativa F-Gas vigente (Reg. UE 2024/573 e D.P.R. 146/2018)'
                      : ''}
                    .
                  </p>
                </article>
              </td>
            </tr>
          ) : null}

          {/* ==================== ART. MODALITÀ ESECUZIONE, RCT E PERSONALE ==================== */}
          {artNum.rct_personale ? (
            <tr className="cnt-avoid-break">
              <td>
                <article className="cnt-article">
                  <h4>Art. {artNum.rct_personale} — Modalità di Esecuzione, Assicurazione e Personale</h4>
                  <p>
                    L’Impresa eseguirà le operazioni di pulizia, igienizzazione e manutenzione
                    indicate all’Art. {artNum.servizio} secondo le norme di buona tecnica ed in ogni
                    caso a regola d’arte.
                  </p>
                  <p>
                    L’Impresa garantisce di aver stipulato adeguata Polizza Assicurativa con
                    primaria Compagnia a copertura della Responsabilità Civile verso Terzi (RCT),
                    ivi inclusi i propri dipendenti, i dipendenti del Cliente e/o terzi, per danni a
                    cose e/o persone che eventualmente dovessero verificarsi nel corso delle
                    prestazioni erogate, fatti salvi i casi imputabili a preesistenti condizioni di
                    guasto, vetustà o degrado degli apparecchi o dell’impianto.
                  </p>
                  <p>
                    Le prestazioni saranno effettuate con personale specializzato dipendente o
                    incaricato dall’Impresa, in piena regola con le disposizioni legislative,
                    assicurative, previdenziali e sindacali sul lavoro e in materia di sicurezza
                    (D.Lgs. 81/2008). Tutti gli oneri legali, contributivi e contrattuali inerenti
                    al personale impiegato restano integralmente a carico dell’Impresa, che manleva
                    il Cliente da ogni responsabilità al riguardo.
                  </p>
                </article>
              </td>
            </tr>
          ) : null}

          {/* ==================== ART. ARTICOLAZIONE E CONTENUTI DEL SERVIZIO ==================== */}
          <tr>
            <td>
              <article className="cnt-article">
                <h4>Art. {artNum.servizio} — Articolazione, Periodicità e Contenuti del Servizio</h4>

                {isTabella ? (
                  <>
                    <p>
                      Il presente contratto ha ad oggetto il servizio di manutenzione programmata
                      degli impianti indicati all’Art. {artNum.parti_oggetto}, articolato su base
                      annuale come dettagliato nei seguenti programmi operativi:
                    </p>
                    {vociServizio.map((voce, idx) => {
                      const calc = computeVoceServizioTotals(voce);
                      const letter = LETTERS[idx] || String(idx + 1);
                      const opsLines = String(voce.operazioni_testo || '')
                        .split('\n')
                        .map((l) => l.trim())
                        .filter(Boolean);

                      return (
                        <div key={voce.id || idx} className="cnt-service-block">
                          <div className="cnt-service-block-head">
                            <strong>
                              {letter}) N. {calc.visitsPerYear}{' '}
                              {calc.visitsPerYear === 1
                                ? 'intervento annuo'
                                : 'interventi annui'}{' '}
                              — {voce.titolo || `Servizio ${idx + 1}`}
                            </strong>
                            <span>
                              {[
                                voce.impianti_label || '',
                                voce.cadenza_label ? `Cadenza ${voce.cadenza_label}` : '',
                                voce.periodo_consigliato || '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          </div>
                          {opsLines.length > 0 ? (
                            <ul className="cnt-list">
                              {opsLines.map((line, i) => (
                                <li key={`${voce.id}-op-${i}`}>{line}</li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      );
                    })}
                  </>
                ) : (
                  <p>
                    L’Impresa si impegna ad eseguire la manutenzione programmata con cadenza{' '}
                    <strong>{periodicitaObj.label}</strong>
                    {contratto.periodo_visite ? ` (${contratto.periodo_visite})` : ''}, nel rispetto
                    delle istruzioni dei costruttori e della normativa vigente
                    {showLibrettoRefs
                      ? ' (D.P.R. 74/2013, R.R. Lazio n. 30/2020 e normativa F-Gas)'
                      : ''}
                    .
                  </p>
                )}

                {(!isTabella && (activeOps.length > 0 || contratto.operazioni_extra?.trim())) ||
                (isTabella && contratto.operazioni_extra?.trim()) ? (
                  <>
                    {isTabella ? (
                      <p style={{ marginTop: 6 }}>
                        <strong>Ulteriori attività comprese nel servizio:</strong>
                      </p>
                    ) : null}
                    <ul className="cnt-list">
                      {!isTabella
                        ? activeOps.map((op) => <li key={op.id}>{op.label};</li>)
                        : null}
                      {contratto.operazioni_extra?.trim()
                        ? contratto.operazioni_extra
                            .split('\n')
                            .map((line) => line.trim())
                            .filter(Boolean)
                            .map((line, i) => <li key={`extra-${i}`}>{line}</li>)
                        : null}
                    </ul>
                  </>
                ) : null}

                {hasNormativeAdempimenti ? (
                  <p style={{ marginTop: 5 }}>
                    <strong>Adempimenti normativi inclusi nel piano:</strong>{' '}
                    {[
                      norm.include_rcee_tipo2
                        ? `Controllo di Efficienza Energetica RCEE Tipo 2 (${norm.cadenza_rcee_tipo2})`
                        : '',
                      norm.include_rcee_tipo1
                        ? `Controllo di Efficienza Energetica RCEE Tipo 1 (${norm.cadenza_rcee_tipo1})`
                        : '',
                      norm.obbligo_controllo_perdite_5t
                        ? 'Verifica periodica fughe F-Gas obbligatoria (carica ≥ 5 tCO₂eq)'
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    . Gli eventuali oneri / bollini regionali per la trasmissione al catasto
                    impianti sono{' '}
                    <strong>
                      {norm.oneri_bollini === 'inclusi'
                        ? 'inclusi nel canone'
                        : 'esclusi dal canone e a carico del Committente'}
                    </strong>
                    .
                  </p>
                ) : null}

                {cl.scheda_intervento ? (
                  <p style={{ marginTop: 5 }}>
                    Al termine di ciascun intervento, l’Impresa comunicherà al Cliente l’esito delle
                    operazioni effettuate tramite apposita <strong>Scheda Intervento</strong>,
                    riportando eventuali anomalie riscontrate o interventi correttivi e sostituzioni
                    consigliate.
                  </p>
                ) : null}
              </article>
            </td>
          </tr>

          {/* ==================== ART. ASSISTENZA EXTRA-CONTRATTO ==================== */}
          {artNum.assistenza_extra ? (
            <tr className="cnt-avoid-break">
              <td>
                <article className="cnt-article">
                  <h4>Art. {artNum.assistenza_extra} — Interventi di Assistenza Extra-Contratto</h4>
                  <p>
                    Il Cliente potrà richiedere all’Impresa eventuali interventi aggiuntivi di
                    pulizia o assistenza tecnica su guasto in corso di contratto. L’Impresa
                    garantisce presa in carico preferenziale entro{' '}
                    <strong>
                      {contratto.sla_ore_intervento || 'il più breve tempo possibile'}
                    </strong>
                    , addebitando il diritto fisso di chiamata e la manodopera secondo le tariffe
                    agevolate di cui all’
                    {artNum.tariffe_extra
                      ? `Art. ${artNum.tariffe_extra}`
                      : 'accordo economico tra le Parti'}
                    , nonché eventuali pezzi di ricambio o materiali accessori desunti dai listini
                    in vigore al momento dell’intervento
                    {contratto.sconto_ricambi_pct
                      ? ` (con sconto riservato del ${contratto.sconto_ricambi_pct}%)`
                      : ''}
                    , previo preventivo ove richiesto.
                  </p>
                </article>
              </td>
            </tr>
          ) : null}

          {/* ==================== ART. ESCLUSIONI ==================== */}
          <tr className="cnt-avoid-break">
            <td>
              <article className="cnt-article">
                <h4>Art. {artNum.esclusioni} — Esclusioni</h4>
                <p>
                  Sono esclusi dal presente contratto tutti gli interventi, forniture, riparazioni
                  di guasti e prestazioni non espressamente richiamati all’Art. {artNum.servizio}.
                  In particolare sono esclusi:
                </p>
                {contratto.esclusioni?.trim() ? (
                  <ul className="cnt-list">
                    {contratto.esclusioni
                      .split('\n')
                      .map((l) => l.trim())
                      .filter(Boolean)
                      .map((line, i) => (
                        <li key={`excl-${i}`}>{line}</li>
                      ))}
                  </ul>
                ) : null}
                {contratto.prodotti_pulizia_inclusi ? (
                  <p>
                    Restano in ogni caso inclusi nel corrispettivo pattuito i prodotti professionali
                    di pulizia e igienizzazione necessari all’esecuzione degli interventi programmati
                    di cui all’Art. {artNum.servizio}.
                  </p>
                ) : null}
              </article>
            </td>
          </tr>

          {/* ==================== ART. PROGRAMMAZIONE, SPOSTAMENTI E MANCATO ACCESSO ==================== */}
          {artNum.mancato_accesso ? (
            <tr className="cnt-avoid-break">
              <td>
                <article className="cnt-article">
                  <h4>
                    Art. {artNum.mancato_accesso} — Programmazione degli Interventi, Spostamenti e
                    Mancato Accesso
                  </h4>
                  <p>
                    Le date degli interventi programmati saranno comunicate dall’Impresa al Cliente
                    con congruo anticipo, nel rispetto delle cadenze concordate. Il Cliente avrà la
                    facoltà di richiedere lo spostamento dell’appuntamento con almeno{' '}
                    <strong>
                      {contratto.giorni_spostamento_visita || '2'} giorni lavorativi
                    </strong>{' '}
                    di anticipo rispetto alla data fissata.
                  </p>
                  <p>
                    Nel caso in cui la visita non possa avere luogo per assenza del Cliente o per
                    impossibilità di accesso ai locali o agli apparecchi, l’Impresa lascerà avviso e
                    fisserà un nuovo appuntamento, addebitando al Cliente il diritto fisso di
                    chiamata previsto{' '}
                    {artNum.tariffe_extra
                      ? `all’Art. ${artNum.tariffe_extra}`
                      : 'dal presente accordo'}
                    .
                  </p>
                </article>
              </td>
            </tr>
          ) : null}

          {/* ==================== ART. OBBLIGHI DEL CLIENTE ==================== */}
          <tr className="cnt-avoid-break">
            <td>
              <article className="cnt-article">
                <h4>Art. {artNum.obblighi_cliente} — Obblighi del Cliente e Responsabilità</h4>
                <p>
                  Il Cliente garantisce al personale tecnico libero e sicuro accesso agli impianti
                  nelle date concordate, la disponibilità di energia elettrica ed acqua e la
                  custodia della documentazione d’impianto. Gli apparecchi e gli impianti oggetto
                  del contratto devono essere utilizzati nel rispetto delle normative vigenti e
                  delle istruzioni dei costruttori.
                </p>
                <p>
                  Il Cliente si impegna a provvedere ad eventuali adeguamenti normativi o ripristini
                  strutturali necessari, ad impedire a terzi non autorizzati interventi che possano
                  compromettere funzionalità o sicurezza degli impianti e a comunicare
                  preventivamente all’Impresa ogni variazione, spostamento o sostituzione. L’Impresa
                  declina ogni responsabilità per danni derivanti da manomissioni di terzi, mancata
                  concessione dell’accesso, incuria o uso difforme dalle istruzioni.
                </p>
              </article>
            </td>
          </tr>

          {/* ==================== ART. DURATA, RINNOVO, DISDETTA E RISOLUZIONE ==================== */}
          <tr className="cnt-avoid-break">
            <td>
              <article className="cnt-article">
                <h4>
                  Art. {artNum.durata_risoluzione} — Durata, Rinnovo, Disdetta
                  {cl.risolutiva_espressa ? ' e Clausola Risolutiva Espressa' : ''}
                </h4>
                <p>
                  Il presente contratto ha durata di{' '}
                  <strong>
                    {contratto.durata_anni || '1'}{' '}
                    {String(contratto.durata_anni) === '1' ? 'anno' : 'anni'}
                  </strong>
                  , con decorrenza dal{' '}
                  <strong>{formatDate(contratto.data_inizio) || '____/____/________'}</strong> e
                  scadenza il{' '}
                  <strong>{formatDate(contratto.data_scadenza) || '____/____/________'}</strong>
                  {contratto.prossimo_controllo
                    ? ` (prima visita programmata entro il ${formatDate(
                        contratto.prossimo_controllo,
                      )})`
                    : ''}
                  .{' '}
                  {contratto.rinnovo_tacito ? (
                    <>
                      Alla scadenza si intenderà tacitamente rinnovato per uguale periodo, salvo
                      disdetta scritta da comunicarsi a mezzo PEC o lettera raccomandata A/R almeno{' '}
                      <strong>{contratto.giorni_disdetta || '30'} giorni</strong> prima della
                      scadenza.
                    </>
                  ) : (
                    <>
                      Alla scadenza il contratto cesserà automaticamente senza rinnovo tacito, salvo
                      nuovo accordo scritto tra le Parti.
                    </>
                  )}
                </p>

                {cl.risolutiva_espressa ? (
                  <p>
                    <strong>Clausola risolutiva espressa (art. 1456 c.c.):</strong> ciascuna Parte
                    potrà risolvere di diritto il presente contratto mediante comunicazione via PEC
                    o raccomandata A/R in caso di grave inadempimento della controparte: in
                    particolare, a favore del Cliente in caso di mancata esecuzione delle
                    obbligazioni essenziali dell’Impresa di cui agli{' '}
                    <strong>{impresaObligationArts.join(', ')}</strong>; a favore dell’Impresa in
                    caso di mancato pagamento anche di una sola fattura decorsi 30 giorni dalla
                    scadenza, ferma la facoltà di sospendere le prestazioni ai sensi dell’art. 1460
                    c.c.
                  </p>
                ) : null}
              </article>
            </td>
          </tr>

          {/* ==================== ART. CORRISPETTIVI, PAGAMENTI E ADEGUAMENTO ==================== */}
          <tr className="cnt-avoid-break">
            <td>
              <article className="cnt-article">
                <h4>
                  Art. {artNum.corrispettivi} — Corrispettivi, Modalità di Pagamento
                  {cl.adeguamento_tariffe ? ' e Adeguamento Tariffe' : ''}
                </h4>

                {isTabella ? (
                  <>
                    <p>
                      Il corrispettivo complessivo annuo per le prestazioni programmate di cui
                      all’Art. {artNum.servizio} è convenuto in{' '}
                      <strong>
                        € {formatCurrency(canoneTotale)} {contratto.regime_iva || ''}
                      </strong>
                      , determinato come segue:
                    </p>
                    <table className="cnt-table cnt-econ-table">
                      <thead>
                        <tr>
                          <th style={{ width: '34%' }}>Tipologia di intervento</th>
                          <th style={{ width: '18%' }}>Impianti / Quantità</th>
                          <th className="num" style={{ width: '12%' }}>
                            Prezzo unit.
                          </th>
                          <th className="num" style={{ width: '13%' }}>
                            Costo/visita
                          </th>
                          <th className="num" style={{ width: '10%' }}>
                            Visite/anno
                          </th>
                          <th className="num" style={{ width: '13%' }}>
                            Totale annuo
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {vociServizio.map((voce, idx) => {
                          const calc = computeVoceServizioTotals(voce);
                          return (
                            <tr key={voce.id || idx}>
                              <td>
                                <strong>{voce.titolo || `Servizio ${idx + 1}`}</strong>
                                {voce.periodo_consigliato ? (
                                  <div className="cnt-cell-sub">{voce.periodo_consigliato}</div>
                                ) : null}
                              </td>
                              <td>{voce.impianti_label || '—'}</td>
                              <td className="num">€ {formatCurrency(calc.unitPrice)}</td>
                              <td className="num">€ {formatCurrency(calc.costPerVisit)}</td>
                              <td className="num">{calc.visitsPerYear}</td>
                              <td className="num">
                                <strong>€ {formatCurrency(calc.annualTotal)}</strong>
                              </td>
                            </tr>
                          );
                        })}
                        <tr className="cnt-table-total-row">
                          <td colSpan={4}>
                            <strong>
                              Totale complessivo annuo ({contratto.regime_iva || 'IVA esclusa'})
                            </strong>
                          </td>
                          <td className="num">
                            <strong>{totalVisiteTabella}*</strong>
                          </td>
                          <td className="num">
                            <strong>€ {formatCurrency(canoneTotale)}</strong>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                    <div className="cnt-table-footnote">
                      * Somma complessiva delle visite programmate nell’anno tra i diversi impianti
                      (eventualmente accorpabili nella stessa giornata ove compatibile).
                    </div>
                  </>
                ) : (
                  <div className="cnt-price-banner">
                    <div>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>
                        Canone annuo di manutenzione programmata
                      </div>
                      <div style={{ fontSize: '8pt', color: '#475569' }}>
                        Fatturazione: {contratto.cadenza_fatturazione || 'Annuale'} ·{' '}
                        {contratto.modalita_pagamento || 'Modalità di pagamento da concordare'}
                      </div>
                    </div>
                    <div className="cnt-price-value">
                      {canoneTotale > 0 ? (
                        <>
                          € {formatCurrency(canoneTotale)}{' '}
                          <span style={{ fontSize: '8.5pt', fontWeight: 500 }}>
                            {contratto.regime_iva || '+ IVA'}
                          </span>
                        </>
                      ) : (
                        <>
                          € <BlankVal value="" width={65} />{' '}
                          <span style={{ fontSize: '8.5pt', fontWeight: 500 }}>
                            {contratto.regime_iva || '+ IVA'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                )}

                <p style={{ marginTop: 6 }}>
                  La fatturazione avverrà con cadenza{' '}
                  <strong>{(contratto.cadenza_fatturazione || 'Annuale').toLowerCase()}</strong> ed
                  il pagamento sarà effettuato tramite{' '}
                  <strong>{contratto.modalita_pagamento || 'bonifico bancario'}</strong>
                  {contratto.iban_pagamento ? (
                    <>
                      {' '}
                      alle seguenti coordinate bancarie: Intestatario{' '}
                      <strong>{contratto.intestatario_iban || companyName}</strong>
                      {contratto.banca_pagamento ? `, Banca ${contratto.banca_pagamento}` : ''},
                      IBAN <strong>{contratto.iban_pagamento}</strong>.
                    </>
                  ) : (
                    '.'
                  )}
                </p>

                {cl.adeguamento_tariffe ? (
                  <p>
                    Le tariffe indicate nel presente articolo
                    {artNum.tariffe_extra ? ` e all’Art. ${artNum.tariffe_extra}` : ''} potranno
                    subire variazioni all’atto del rinnovo annuale per effetto dell’andamento dei
                    costi. L’Impresa comunicherà l’eventuale variazione prima dell’ultima visita
                    annuale; qualora il Cliente non accetti l’aumento entro 30 giorni dalla
                    comunicazione, il contratto si intenderà automaticamente risolto alla scadenza
                    naturale.
                  </p>
                ) : null}
              </article>
            </td>
          </tr>

          {/* ==================== ART. TARIFFE EXTRA-CONTRATTO ==================== */}
          {artNum.tariffe_extra ? (
            <tr className="cnt-avoid-break">
              <td>
                <article className="cnt-article">
                  <h4>
                    Art. {artNum.tariffe_extra} — Tariffe per Interventi Extra-Contratto e Diritto
                    Fisso di Chiamata
                  </h4>
                  {contratto.modalita_tariffe_extra === 'fasce' ? (
                    <>
                      <p>
                        Per ogni chiamata di assistenza o intervento richiesto dal Cliente al di
                        fuori delle visite programmate di cui all’Art. {artNum.servizio}
                        {artNum.mancato_accesso
                          ? ` (nonché nei casi di mancato accesso di cui all’Art. ${artNum.mancato_accesso})`
                          : ''}
                        , si applicano i seguenti importi (al netto d’IVA):
                      </p>
                      <table className="cnt-table">
                        <thead>
                          <tr>
                            <th style={{ width: '48%' }}>Fascia oraria</th>
                            <th className="num" style={{ width: '26%' }}>
                              Diritto fisso di chiamata
                            </th>
                            <th className="num" style={{ width: '26%' }}>
                              Manodopera oraria
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td>
                              <strong>Orario lavorativo</strong> ({te.fascia_lavorativo})
                            </td>
                            <td className="num">
                              € {formatCurrency(parseAmount(te.chiamata_lavorativo))} / chiamata
                            </td>
                            <td className="num">
                              € {formatCurrency(parseAmount(te.manodopera_lavorativo))} / ora
                            </td>
                          </tr>
                          <tr>
                            <td>
                              <strong>Orario pre-notturno</strong> ({te.fascia_prenotturno})
                            </td>
                            <td className="num">
                              € {formatCurrency(parseAmount(te.chiamata_prenotturno))} / chiamata
                            </td>
                            <td className="num">
                              € {formatCurrency(parseAmount(te.manodopera_prenotturno))} / ora
                            </td>
                          </tr>
                          <tr>
                            <td>
                              <strong>Notturno e giorni festivi</strong> ({te.fascia_festivo})
                            </td>
                            <td className="num">
                              € {formatCurrency(parseAmount(te.chiamata_festivo))} / chiamata
                            </td>
                            <td className="num">
                              € {formatCurrency(parseAmount(te.manodopera_festivo))} / ora
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </>
                  ) : (
                    <p>
                      Per interventi su chiamata fuori dal piano ordinario si applicano le tariffe
                      agevolate riservate agli abbonati: diritto fisso di chiamata{' '}
                      <strong>{contratto.diritto_chiamata_extra || 'da concordare'}</strong>,
                      manodopera{' '}
                      <strong>{contratto.tariffa_oraria_extra || 'da concordare'}</strong>
                      {contratto.sconto_ricambi_pct
                        ? ` e sconto del ${contratto.sconto_ricambi_pct}% sul listino ricambi originali`
                        : ''}
                      .
                    </p>
                  )}
                  <p style={{ marginTop: 4 }}>
                    Il pagamento degli importi relativi agli interventi extra-contratto avverrà a
                    fine lavori, contestualmente o a seguito dell’emissione della relativa fattura.
                    Tutti gli importi indicati si intendono al netto d’IVA.
                  </p>
                </article>
              </td>
            </tr>
          ) : null}

          {/* ==================== ART. SMALTIMENTO RIFIUTI ==================== */}
          {artNum.smaltimento_rifiuti ? (
            <tr className="cnt-avoid-break">
              <td>
                <article className="cnt-article">
                  <h4>Art. {artNum.smaltimento_rifiuti} — Smaltimento Rifiuti</h4>
                  <p>
                    Lo smaltimento di eventuali rifiuti speciali o pericolosi derivanti dalle
                    operazioni di pulizia e manutenzione (quali, a titolo esemplificativo, filtri
                    esausti non rigenerabili, contenitori di prodotti chimici o igienizzanti e, ove
                    applicabile, acque di lavaggio contaminate) è a carico dell’Impresa, che si
                    impegna alla loro gestione, stoccaggio e conferimento in conformità al{' '}
                    <strong>D.Lgs. 152/2006</strong> e successive modifiche ed integrazioni.
                  </p>
                </article>
              </td>
            </tr>
          ) : null}

          {/* ==================== ART. PRIVACY GDPR ==================== */}
          <tr className="cnt-avoid-break">
            <td>
              <article className="cnt-article">
                <h4>Art. {artNum.privacy} — Trattamento dei Dati Personali (Privacy)</h4>
                <p>
                  Ai sensi del Regolamento (UE) 2016/679 (GDPR) e del D.Lgs. 196/2003 (come
                  modificato dal D.Lgs. 101/2018), le Parti dichiarano di essersi reciprocamente
                  informate e di trattare i rispettivi dati personali esclusivamente per finalità
                  strettamente connesse all’esecuzione del presente contratto e agli adempimenti di
                  legge, fiscali, contabili
                  {showLibrettoRefs || norm.include_fgas
                    ? ' e normativi (Catasto Impianti Regione Lazio / Banca Dati F-Gas)'
                    : ''}
                  . L’eventuale invio di comunicazioni promozionali potrà avvenire solo previo
                  espresso e separato consenso.
                </p>
                <p>
                  Il Cliente potrà esercitare in ogni momento i diritti previsti dagli artt. 15–22
                  del GDPR (accesso, rettifica, cancellazione, limitazione e opposizione) scrivendo
                  al Titolare del trattamento <strong>{companyName}</strong> presso la sede legale o
                  all’indirizzo PEC <strong>{companyPec}</strong>.
                </p>
              </article>
            </td>
          </tr>

          {/* ==================== ART. MODIFICHE, FORO E SOTTOSCRIZIONE ==================== */}
          <tr className="cnt-avoid-break">
            <td>
              <article className="cnt-article">
                <h4>Art. {artNum.modifiche_foro} — Modifiche, Foro Competente e Sottoscrizione</h4>
                <p>
                  Qualsiasi eventuale modifica delle condizioni generali o particolari del presente
                  contratto dovrà essere concordata per iscritto tra le Parti. Per ogni controversia
                  inerente l’interpretazione, l’esecuzione o la risoluzione del presente accordo, le
                  Parti eleggono quale Foro competente in via esclusiva il Tribunale di{' '}
                  <strong>{contratto.foro_competente || 'Tivoli (RM)'}</strong>, salvo il foro
                  inderogabile del consumatore ai sensi del D.Lgs. 206/2005 ove applicabile.
                  {contratto.duplice_copia
                    ? ' Il presente contratto viene redatto in duplice copia originale, da restituire timbrata e firmata su ogni pagina in segno di piena accettazione.'
                    : ''}
                </p>
              </article>
            </td>
          </tr>

          {/* NOTE PARTICOLARI */}
          {contratto.note_particolari?.trim() ? (
            <tr className="cnt-avoid-break">
              <td>
                <div className="dico-quadro-box" style={{ marginTop: 8 }}>
                  <strong>Note e accordi particolari:</strong>
                  <div style={{ whiteSpace: 'pre-wrap', marginTop: 3 }}>
                    {contratto.note_particolari}
                  </div>
                </div>
              </td>
            </tr>
          ) : null}

          {/* BLOCCO FIRME + DOPPIA FIRMA 1341-1342 C.C. */}
          <tr className="cnt-avoid-break">
            <td>
              <div className="cnt-signatures-card">
                <div style={{ fontSize: '8.4pt', marginBottom: 12 }}>
                  Letto, confermato e sottoscritto in{' '}
                  <strong>{ub.comune || 'Guidonia Montecelio'}</strong>, il{' '}
                  <strong>{formatDate(contratto.date) || '____/____/________'}</strong>.
                </div>

                <div className="cnt-sign-grid">
                  <div className="dico-sign-box">
                    <div>Per l’Impresa Manutentrice</div>
                    <div className="dico-sign-line">{companyName} (timbro e firma)</div>
                  </div>
                  <div className="dico-sign-box">
                    <div>Per accettazione — Il Cliente / Committente</div>
                    <div className="dico-sign-line">{commSignLabel} (timbro e firma)</div>
                  </div>
                </div>

                {contratto.include_clausola_1341 ? (
                  <div className="cnt-1341-box">
                    <p>
                      Ai sensi e per gli effetti degli artt. 1341 e 1342 c.c., il Committente
                      dichiara di aver letto e di approvare specificamente le clausole di cui agli:{' '}
                      <strong>{clausole1341List.join('; ')}</strong>.
                    </p>
                    <div className="cnt-sign-grid" style={{ marginTop: 10 }}>
                      <div />
                      <div className="dico-sign-box">
                        <div>Firma specifica del Committente (artt. 1341–1342 c.c.)</div>
                        <div className="dico-sign-line">{commSignLabel}</div>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}