// frontend/src/verbali/VerbaliPrintPreview.jsx
import React from 'react';
import { formatDate } from '../lib/format';
import {
  DOCUMENTI_CONSEGNATI_CHECKLIST,
  PROVE_COLLAUDO_CHECKLIST,
  getVerbaleLocationString,
} from './verbaliModel';
import logoUrl from '../assets/logo.png';

function Box({ checked }) {
  return (
    <span className={`dico-check-box ${checked ? 'is-checked' : ''}`}>
      {checked ? '✕' : ''}
    </span>
  );
}

function BlankVal({ value, unit = '', width = 62 }) {
  const clean = String(value ?? '').trim();
  if (!clean) {
    return (
      <span className="vrb-val-wrap">
        <span className="vrb-blank" style={{ minWidth: width }}>
          &nbsp;
        </span>
        {unit ? <span className="vrb-unit">{unit}</span> : null}
      </span>
    );
  }
  return (
    <span className="vrb-val-wrap">
      <strong>{clean}</strong>
      {unit ? <span className="vrb-unit">{unit}</span> : null}
    </span>
  );
}

function TriCheck({ value }) {
  return (
    <span className="vrb-tri">
      <span className="dico-check-item">
        <Box checked={value === 'si'} /> Sì
      </span>
      <span className="dico-check-item">
        <Box checked={value === 'no'} /> No
      </span>
      <span className="dico-check-item">
        <Box checked={value === 'nc'} /> NC
      </span>
    </span>
  );
}

export function VerbaliPrintPreview({ verbale, issuer }) {
  const comm = verbale.committente || {};
  const pg = verbale.prova_gas || {};
  const i40 = verbale.i40 || {};
  const col = verbale.collaudo || {};

  const companyName = issuer?.name || 'CRI.MA. IMPIANTI S.R.L.';
  const companyVat = issuer?.vat || '17953441007';
  const companyAddr = issuer?.address || 'Via Gabrio Casati 15, 00012 Guidonia Montecelio (RM)';
  const companyPhone = issuer?.phone || '+39 348 3352372';
  const companyEmail = issuer?.email || 'info.crimaimpianti@gmail.com';

  const locationStr = getVerbaleLocationString(verbale);
  const subLoc = !verbale.same_ubicazione
    ? [
        verbale.ubicazione?.scala ? `Sc. ${verbale.ubicazione.scala}` : '',
        verbale.ubicazione?.piano ? `P. ${verbale.ubicazione.piano}` : '',
        verbale.ubicazione?.interno ? `Int. ${verbale.ubicazione.interno}` : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  const renderFooter = (label) => (
    <div className="dico-page-footer">
      <span>
        {companyName} · P.IVA {companyVat} · CCIAA {verbale.cciaa_provincia || 'RM'} REA{' '}
        {verbale.cciaa_numero || '1752188'}
      </span>
      <span>
        Verbale N° {verbale.verbale_number || '—'} · <strong>{label}</strong>
      </span>
    </div>
  );

  return (
    <div className="dico-doc vrb-doc" id="documento-verbale">
      <style>{`
        .vrb-blank {
          display: inline-block;
          border-bottom: 1px solid #334155;
          line-height: 1.1;
          vertical-align: baseline;
          margin: 0 2px;
        }
        .vrb-val-wrap {
          white-space: nowrap;
        }
        .vrb-unit {
          font-size: 7.8pt;
          color: #475569;
          margin-left: 2px;
        }
        .vrb-tri {
          display: inline-flex;
          gap: 8px;
          align-items: center;
          white-space: nowrap;
        }
        .vrb-write-line {
          border-bottom: 1px dotted #64748b;
          height: 14px;
          margin-top: 6px;
        }
        .vrb-doc .dico-quadro-box {
          padding: 7px 10px;
          font-size: 8.3pt;
        }
        .vrb-doc .dico-quadro-title {
          margin-top: 9px;
          margin-bottom: 3px;
          font-size: 8.5pt;
        }
        .vrb-doc .dico-mat-table th,
        .vrb-doc .dico-mat-table td {
          padding: 4.5px 7px;
          font-size: 8.1pt;
        }
        .vrb-check-line {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
          padding: 3px 0;
          border-bottom: 1px dotted #e2e8f0;
        }
        .vrb-check-line:last-child {
          border-bottom: none;
        }
        @page {
          size: A4 portrait;
          margin: 10mm 10mm;
        }
      `}</style>

      {/* ==================== 1. VERBALE DI PROVA DI TENUTA GAS ==================== */}
      {verbale.tipo === 'prova_gas' ? (
        <section className="dico-page">
          <div className="dico-min-top">
            <div className="dico-min-brand">
              <img
                src={logoUrl}
                alt="Logo"
                className="dico-min-logo"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <div>
                <div className="dico-min-company">VERBALE DI PROVA DI TENUTA IMPIANTO GAS</div>
                <div className="dico-min-sub">
                  {pg.norma === 'uni_11137'
                    ? 'Norma UNI 11137:2019 — Verifica della tenuta di impianti interni a gas in esercizio'
                    : 'Norma UNI 7129:2015 — Prova di tenuta per nuovi impianti o rifacimenti'}
                </div>
                <div className="dico-min-sub">
                  {companyName} · {companyAddr} · P.IVA {companyVat}
                </div>
              </div>
            </div>
            <div className="dico-min-badge">
              <div>
                Verbale N° <strong>{verbale.verbale_number || '—'}</strong>
              </div>
              <div>
                Data: <strong>{formatDate(verbale.date) || '____/____/________'}</strong>
              </div>
              <div>{pg.norma === 'uni_11137' ? 'UNI 11137' : 'UNI 7129'}</div>
            </div>
          </div>

          <h3 className="dico-quadro-title">1. Estremi Impianto, Committente e Norma Applicata</h3>
          <div className="dico-quadro-box">
            <div className="dico-check-row" style={{ margin: '0 0 7px' }}>
              <strong>Norma di riferimento:</strong>
              <span className="dico-check-item">
                <Box checked={pg.norma === 'uni_7129'} /> UNI 7129:2015 (Nuovo impianto / Rifacimento)
              </span>
              <span className="dico-check-item">
                <Box checked={pg.norma === 'uni_11137'} /> UNI 11137:2019 (Impianto esistente)
              </span>
            </div>
            <div className="dico-quadro-grid">
              <div>
                <strong>Committente / Utente:</strong> <BlankVal value={comm.nome} width={130} />
              </div>
              <div>
                <strong>C.F. / P.IVA:</strong> <BlankVal value={comm.p_iva_cf} width={95} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <strong>Ubicazione impianto:</strong> <BlankVal value={locationStr} width={220} />
                {subLoc ? ` (${subLoc})` : ''}
              </div>
              <div>
                <strong>Tipo Gas:</strong> <BlankVal value={pg.tipo_gas} width={100} />
              </div>
              <div>
                <strong>Codice PDR:</strong> <BlankVal value={pg.pdr} width={105} />
              </div>
              <div>
                <strong>Rif. Di.Co. / Libretto:</strong>{' '}
                {[
                  verbale.rif_dico ? `Di.Co. N° ${verbale.rif_dico}` : '',
                  verbale.rif_libretto ? `Libretto N° ${verbale.rif_libretto}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </div>
              <div>
                <strong>Volume interno impianto:</strong>{' '}
                <BlankVal value={pg.volume_impianto_dm3} unit="dm³" width={46} />
              </div>
            </div>
          </div>

          <h3 className="dico-quadro-title">2. Condizioni di Prova, Strumentazione e Rilievi</h3>
          <table className="dico-mat-table">
            <tbody>
              <tr>
                <th style={{ width: '28%' }}>Fluido di prova</th>
                <td style={{ width: '22%' }}>
                  <BlankVal value={pg.fluido_prova} width={80} />
                </td>
                <th style={{ width: '28%' }}>Pressione di prova</th>
                <td style={{ width: '22%' }}>
                  <BlankVal value={pg.pressione_prova} width={68} />
                </td>
              </tr>
              <tr>
                <th>Tempo di stabilizzazione</th>
                <td>
                  <BlankVal value={pg.durata_stabilizzazione_min} unit="min" width={40} />
                </td>
                <th>Durata della prova</th>
                <td>
                  <BlankVal value={pg.durata_prova_min} unit="min" width={40} />
                </td>
              </tr>
              <tr>
                <th>Pressione iniziale rilevata</th>
                <td>
                  <BlankVal value={pg.pressione_iniziale} width={60} />
                </td>
                <th>Pressione finale rilevata</th>
                <td>
                  <BlankVal value={pg.pressione_finale} width={60} />
                </td>
              </tr>
              <tr>
                <th>Caduta di pressione (ΔP)</th>
                <td>
                  <BlankVal value={pg.caduta_pressione} width={60} />
                </td>
                <th>Dispersione misurata (UNI 11137)</th>
                <td>
                  <BlankVal value={pg.dispersione_dm3h} unit="dm³/h" width={54} />
                </td>
              </tr>
              <tr>
                <th>Strumento (Marca / Modello)</th>
                <td>
                  <BlankVal value={pg.strumento_marca_modello} width={90} />
                </td>
                <th>Matricola / Scad. Taratura</th>
                <td>
                  <BlankVal value={pg.strumento_matricola} width={52} /> ·{' '}
                  {pg.strumento_taratura ? (
                    <strong>{formatDate(pg.strumento_taratura)}</strong>
                  ) : (
                    <span>___/___/_____</span>
                  )}
                </td>
              </tr>
            </tbody>
          </table>

          <h3 className="dico-quadro-title">3. Criteri di Accettabilità ed Esito della Verifica</h3>
          <div className="dico-quadro-box">
            <div style={{ fontSize: '7.6pt', color: '#475569', marginBottom: 7 }}>
              {pg.norma === 'uni_11137' ? (
                <>
                  <strong>Soglie UNI 11137 (Metano / GPL):</strong> Idoneo ≤ 1,0 dm³/h (GPL ≤ 0,4) ·
                  Idoneo temporaneamente (riparazione entro 30 gg) &gt; 1,0 e ≤ 5,0 dm³/h (GPL ≤ 2,0) ·
                  Non idoneo (messa fuori servizio immediata) &gt; 5,0 dm³/h (GPL &gt; 2,0).
                </>
              ) : (
                <>
                  <strong>Criterio UNI 7129:2015:</strong> Prova con aria o gas inerte (mai ossigeno)
                  a ≥ 100 mbar per almeno 15 min dopo stabilizzazione; esito positivo solo con caduta
                  di pressione nulla (ΔP = 0).
                </>
              )}
            </div>

            <div className="stack-sm" style={{ gap: 5 }}>
              <div className="dico-check-item">
                <Box checked={pg.esito === 'idoneo'} />
                <strong>ESITO POSITIVO — Impianto IDONEO al funzionamento</strong> (tenuta conforme alla norma)
              </div>
              {pg.norma === 'uni_11137' ? (
                <div className="dico-check-item">
                  <Box checked={pg.esito === 'idoneo_temporaneo'} />
                  <strong>IDONEO TEMPORANEAMENTE</strong> (dispersione entro soglia temporanea — obbligo ripristino entro 30 giorni)
                </div>
              ) : null}
              <div className="dico-check-item">
                <Box checked={pg.esito === 'non_idoneo'} />
                <strong>ESITO NEGATIVO — Impianto NON IDONEO</strong> (impianto intercettato / messo fuori servizio fino a ripristino)
              </div>
            </div>

            <div style={{ marginTop: 8 }}>
              <strong>Note / Osservazioni tecniche:</strong>
              {pg.note?.trim() ? (
                <div style={{ whiteSpace: 'pre-wrap', marginTop: 2 }}>{pg.note}</div>
              ) : (
                <>
                  <div className="vrb-write-line" />
                  <div className="vrb-write-line" />
                </>
              )}
            </div>
          </div>

          <div className="dico-quadro-box" style={{ marginTop: 12 }}>
            <div style={{ fontSize: '8pt', marginBottom: 12 }}>
              Il sottoscritto tecnico abilitato <strong>{verbale.tecnico_nome || 'Mario Pimpini'}</strong>{' '}
              per conto dell’impresa <strong>{companyName}</strong> (abilitata D.M. 37/08 lett. E)
              attesta la veridicità dei rilievi strumentali sopra riportati.
            </div>
            <div className="dico-signatures" style={{ marginTop: 18 }}>
              <div>
                <div>Data verifica</div>
                <strong>{formatDate(verbale.date) || '____/____/________'}</strong>
              </div>
              <div className="dico-sign-box">
                <div>Il Tecnico Verificatore / Impresa</div>
                <div className="dico-sign-line">{verbale.tecnico_nome || companyName} (timbro e firma)</div>
              </div>
              <div className="dico-sign-box">
                <div>Per presa visione — Il Committente</div>
                <div className="dico-sign-line">{comm.nome || 'Firma leggibile'}</div>
              </div>
            </div>
          </div>

          {renderFooter('Prova di Tenuta Gas')}
        </section>
      ) : null}

      {/* ==================== 2. ALLEGATO I/40 (DELIBERA ARERA 40/2014/R/GAS) ==================== */}
      {verbale.tipo === 'allegato_i40' ? (
        <section className="dico-page">
          <div className="dico-min-top">
            <div className="dico-min-brand">
              <img
                src={logoUrl}
                alt="Logo"
                className="dico-min-logo"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <div>
                <div className="dico-min-company">
                  ALLEGATO I/40 — ATTESTAZIONE DI CORRETTA ESECUZIONE DELL’IMPIANTO
                </div>
                <div className="dico-min-sub">
                  Deliberazione ARERA 40/2014/R/gas — Accertamento della sicurezza degli impianti di utenza gas
                </div>
              </div>
            </div>
            <div className="dico-min-badge">
              <div>
                Pratica N° <strong>{i40.codice_pratica || verbale.verbale_number || '—'}</strong>
              </div>
              <div>
                Data: <strong>{formatDate(verbale.date) || '____/____/________'}</strong>
              </div>
              <div>ARERA 40/14</div>
            </div>
          </div>

          {/* SEZIONE 1: DATI FORNITURA / VENDITORE */}
          <h3 className="dico-quadro-title">
            Sezione 1 — Dati Identificativi della Richiesta di Attivazione Fornitura Gas
          </h3>
          <div className="dico-quadro-box">
            <div className="dico-quadro-grid">
              <div>
                <strong>Società di Vendita Gas:</strong>{' '}
                <BlankVal value={i40.venditore_nome} width={115} />
              </div>
              <div>
                <strong>Codice Pratica / Rintracciabilità:</strong>{' '}
                <BlankVal value={i40.codice_pratica} width={100} />
              </div>
              <div>
                <strong>Codice PDR (14 cifre):</strong> <BlankVal value={i40.pdr} width={120} />
              </div>
              <div>
                <strong>Portata termica complessiva:</strong>{' '}
                <BlankVal value={i40.portata_termica_kw} unit="kW" width={45} />
              </div>
              <div>
                <strong>Cliente Finale:</strong> <BlankVal value={comm.nome} width={130} />
              </div>
              <div>
                <strong>C.F. / P.IVA Cliente:</strong> <BlankVal value={comm.p_iva_cf} width={100} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <strong>Ubicazione impianto da attivare:</strong>{' '}
                <BlankVal value={locationStr} width={220} />
                {subLoc ? ` (${subLoc})` : ''}
              </div>
            </div>
          </div>

          {/* SEZIONE 2: DICHIARAZIONE INSTALLATORE */}
          <h3 className="dico-quadro-title">
            Sezione 2 — Attestazione dell’Impresa Installatrice (D.M. 37/08)
          </h3>
          <div className="dico-quadro-box">
            <p style={{ margin: '0 0 6px', textAlign: 'justify' }}>
              Il sottoscritto <strong>{verbale.titolare || 'Cristina Giacomozzi'}</strong>, in qualità
              di Titolare / Legale Rappresentante dell’impresa <strong>{companyName}</strong>, con
              sede in <strong>{companyAddr}</strong>, P.IVA <strong>{companyVat}</strong>, Tel.{' '}
              <strong>{companyPhone}</strong>, Email <strong>{companyEmail}</strong>, iscritta nel
              Registro delle Imprese della C.C.I.A.A. di{' '}
              <strong>{verbale.cciaa_provincia || 'Roma (RM)'}</strong> al N° REA{' '}
              <strong>{verbale.cciaa_numero || '1752188'}</strong>, abilitata ai sensi del D.M.
              37/08 per gli impianti di cui all’art. 1, comma 2, lettera <strong>E</strong> (e C),
              Resp. Tecnico <strong>{verbale.tecnico_nome || 'Mario Pimpini'}</strong>,
            </p>

            <div className="dico-check-row" style={{ margin: '6px 0' }}>
              <strong>relativamente all’impianto di utenza gas inteso come:</strong>
              <span className="dico-check-item">
                <Box checked={i40.tipo_intervento === 'nuovo'} /> Nuovo impianto
              </span>
              <span className="dico-check-item">
                <Box checked={i40.tipo_intervento === 'modificato'} /> Impianto modificato
              </span>
              <span className="dico-check-item">
                <Box checked={i40.tipo_intervento === 'trasformato'} /> Impianto trasformato
              </span>
            </div>

            <div className="stack-sm" style={{ gap: 5, marginTop: 6 }}>
              <div className="dico-check-item">
                <Box checked={i40.opzione_esecuzione === 'A'} />
                <span>
                  <strong>Opzione A:</strong> dichiara di aver eseguito in proprio l’impianto sopra
                  indicato nel rispetto della regola dell’arte e delle norme tecniche applicabili:{' '}
                  <strong>{i40.norme_seguite || 'UNI 7129:2015'}</strong>.
                </span>
              </div>
              <div className="dico-check-item">
                <Box checked={i40.opzione_esecuzione === 'B'} />
                <span>
                  <strong>Opzione B:</strong> dichiara di aver verificato la rispondenza e la
                  sicurezza dell’impianto eseguito da terzi / preesistente secondo la normativa
                  tecnica vigente.
                </span>
              </div>
              <div className="dico-check-item">
                <Box checked={Boolean(i40.attesa_gas_prove_finali)} />
                <span>
                  Dichiara che l’impianto ha superato la prova di tenuta preliminare e che{' '}
                  <strong>
                    le sole verifiche finali di funzionalità degli apparecchi saranno completate
                    immediatamente dopo l’attivazione della fornitura di gas
                  </strong>{' '}
                  da parte del Distributore, a seguito della quale sarà rilasciata / completata la
                  Dichiarazione di Conformità D.M. 37/08.
                </span>
              </div>
              {i40.dico_gia_emessa ? (
                <div className="dico-check-item">
                  <Box checked />
                  <span>
                    Riferimento Dichiarazione di Conformità N°{' '}
                    <strong>{verbale.rif_dico || '____'}</strong> del{' '}
                    <strong>{formatDate(i40.dico_data) || '____/____/________'}</strong>.
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          {/* ALLEGATI TECNICI OBBLIGATORI */}
          <h3 className="dico-quadro-title">
            Allegati Tecnici Obbligatori alla Documentazione di Accertamento (Delibera 40/2014)
          </h3>
          <div className="dico-quadro-box">
            <div className="dico-att-grid">
              <div className="dico-check-item">
                <Box checked={Boolean(i40.allegati?.relazione_materiali)} /> Relazione con tipologie dei materiali utilizzati
              </div>
              <div className="dico-check-item">
                <Box checked={Boolean(i40.allegati?.schema_impianto)} /> Schema dell’impianto gas realizzato
              </div>
              <div className="dico-check-item">
                <Box checked={Boolean(i40.allegati?.visura_camerale)} /> Copia certificato / visura requisiti tecnico-professionali
              </div>
              <div className="dico-check-item">
                <Box checked={Boolean(i40.allegati?.progetto)} /> Progetto redatto da professionista (obbligatorio se &gt; 50 kW)
              </div>
              <div className="dico-check-item">
                <Box checked={Boolean(i40.allegati?.dico_precedenti)} /> Riferimento a Dichiarazioni di Conformità precedenti
              </div>
              <div className="dico-check-item">
                <Box checked={Boolean(i40.allegati?.dichiarazione_rispondenza)} /> Dichiarazione di Rispondenza (Di.Ri. se applicabile)
              </div>
            </div>
            {i40.note?.trim() ? (
              <div style={{ marginTop: 6 }}>
                <strong>Note aggiuntive:</strong> {i40.note}
              </div>
            ) : null}
          </div>

          <div className="dico-quadro-box" style={{ marginTop: 12 }}>
            <div className="dico-signatures" style={{ marginTop: 10 }}>
              <div>
                <div>Luogo e Data</div>
                <strong>
                  {verbale.ubicazione?.comune || comm.comune || 'Guidonia Montecelio'},{' '}
                  {formatDate(verbale.date) || '____/____/________'}
                </strong>
              </div>
              <div className="dico-sign-box">
                <div>Il Responsabile Tecnico</div>
                <div className="dico-sign-line">{verbale.tecnico_nome || 'Mario Pimpini'}</div>
              </div>
              <div className="dico-sign-box">
                <div>Il Dichiarante / Installatore</div>
                <div className="dico-sign-line">
                  {verbale.titolare || companyName} (timbro e firma)
                </div>
              </div>
            </div>
          </div>

          <div className="dico-art8-box" style={{ marginTop: 8 }}>
            <strong>Nota procedurale (Delibera ARERA 40/2014/R/gas):</strong> Il presente Allegato
            I/40, firmato e timbrato dall’installatore con gli allegati tecnici obbligatori e
            l’Allegato H/40 firmato dal Cliente Finale, deve essere trasmesso al Distributore locale
            ai fini dell’accertamento documentale e dell’attivazione della fornitura gas.
          </div>

          {renderFooter('Allegato I/40 — Delibera 40/2014/R/gas')}
        </section>
      ) : null}

      {/* ==================== 3. VERBALE DI COLLAUDO E FINE LAVORI ==================== */}
      {verbale.tipo === 'collaudo' ? (
        <section className="dico-page">
          <div className="dico-min-top">
            <div className="dico-min-brand">
              <img
                src={logoUrl}
                alt="Logo"
                className="dico-min-logo"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <div>
                <div className="dico-min-company">VERBALE DI COLLAUDO E FINE LAVORI</div>
                <div className="dico-min-sub">
                  Attestazione di ultimazione opere, collaudo funzionale e consegna impianto
                </div>
                <div className="dico-min-sub">
                  {companyName} · {companyAddr} · P.IVA {companyVat}
                </div>
              </div>
            </div>
            <div className="dico-min-badge">
              <div>
                Verbale N° <strong>{verbale.verbale_number || '—'}</strong>
              </div>
              <div>
                Data: <strong>{formatDate(verbale.date) || '____/____/________'}</strong>
              </div>
              <div>FINE LAVORI</div>
            </div>
          </div>

          <h3 className="dico-quadro-title">1. Estremi Cantiere, Committente e Riferimenti</h3>
          <div className="dico-quadro-box">
            <div className="dico-quadro-grid">
              <div>
                <strong>Committente:</strong> <BlankVal value={comm.nome} width={135} />
              </div>
              <div>
                <strong>C.F. / P.IVA:</strong> <BlankVal value={comm.p_iva_cf} width={95} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <strong>Ubicazione cantiere:</strong> <BlankVal value={locationStr} width={220} />
                {subLoc ? ` (${subLoc})` : ''}
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <strong>Oggetto delle opere eseguite:</strong>{' '}
                <BlankVal value={col.oggetto_lavori} width={220} />
              </div>
              <div>
                <strong>Rif. Preventivo / Di.Co. / Libretto:</strong>{' '}
                {[
                  verbale.rif_preventivo ? `Prev. N° ${verbale.rif_preventivo}` : '',
                  verbale.rif_dico ? `Di.Co. N° ${verbale.rif_dico}` : '',
                  verbale.rif_libretto ? `Libretto N° ${verbale.rif_libretto}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </div>
              <div>
                <strong>Periodo lavori:</strong>{' '}
                {col.data_inizio_lavori ? formatDate(col.data_inizio_lavori) : '____/____'} →{' '}
                <strong>{formatDate(col.data_fine_lavori) || '____/____/________'}</strong>
              </div>
              {col.direzione_lavori ? (
                <div style={{ gridColumn: '1 / -1' }}>
                  <strong>Direzione Lavori / Tecnico incaricato:</strong> {col.direzione_lavori}
                </div>
              ) : null}
            </div>
          </div>

          <h3 className="dico-quadro-title">2. Esito Prove Funzionali e Collaudo in Contraddittorio</h3>
          <div className="dico-quadro-box">
            {PROVE_COLLAUDO_CHECKLIST.map((item) => (
              <div key={item.key} className="vrb-check-line">
                <span>{item.label}</span>
                <TriCheck value={col.prove?.[item.key]} />
              </div>
            ))}
          </div>

          <h3 className="dico-quadro-title">3. Documentazione Consegnata al Committente</h3>
          <div className="dico-quadro-box">
            <div className="stack-sm" style={{ gap: 4 }}>
              {DOCUMENTI_CONSEGNATI_CHECKLIST.map((doc) => (
                <div key={doc.key} className="dico-check-item">
                  <Box checked={Boolean(col.documenti?.[doc.key])} /> {doc.label}
                </div>
              ))}
            </div>
          </div>

          <h3 className="dico-quadro-title">4. Dichiarazione di Accettazione e Chiusura Lavori</h3>
          <div className="dico-quadro-box">
            <div className="stack-sm" style={{ gap: 5 }}>
              <div className="dico-check-item">
                <Box checked={col.accettazione === 'senza_riserve'} />
                <strong>
                  ACCETTAZIONE SENZA RISERVE — Le opere sono state eseguite a regola d’arte e
                  risultano pienamente funzionanti e conformi agli accordi.
                </strong>
              </div>
              <div className="dico-check-item">
                <Box checked={col.accettazione === 'con_riserve'} />
                <strong>ACCETTAZIONE CON RISERVE / PRESCRIZIONI</strong> (dettagliate qui sotto):
              </div>
            </div>

            {col.riserve_note?.trim() ? (
              <div style={{ marginTop: 5, whiteSpace: 'pre-wrap' }}>{col.riserve_note}</div>
            ) : (
              <>
                <div className="vrb-write-line" />
                <div className="vrb-write-line" />
              </>
            )}

            {col.svincolo_saldo ? (
              <div
                style={{
                  marginTop: 8,
                  paddingTop: 6,
                  borderTop: '1px solid #cbd5e1',
                  fontSize: '8.2pt',
                }}
              >
                Con la sottoscrizione del presente verbale il Committente prende in consegna
                l’impianto e autorizza l’emissione della fattura / liquidazione del{' '}
                <strong>saldo finale lavori</strong>
                {col.importo_saldo ? ` (importo convenuto: € ${col.importo_saldo})` : ''}.
              </div>
            ) : null}

            {col.note_finali?.trim() ? (
              <div style={{ marginTop: 5 }}>
                <strong>Note:</strong> {col.note_finali}
              </div>
            ) : null}

            <div className="dico-signatures" style={{ marginTop: 22 }}>
              <div>
                <div>Data consegna</div>
                <strong>{formatDate(verbale.date) || '____/____/________'}</strong>
              </div>
              <div className="dico-sign-box">
                <div>Per l’Impresa Esecutrice</div>
                <div className="dico-sign-line">
                  {verbale.tecnico_nome || companyName} (timbro e firma)
                </div>
              </div>
              <div className="dico-sign-box">
                <div>Per accettazione — Il Committente / D.L.</div>
                <div className="dico-sign-line">
                  {col.direzione_lavori || comm.nome || 'Firma leggibile'}
                </div>
              </div>
            </div>
          </div>

          {renderFooter('Collaudo e Fine Lavori')}
        </section>
      ) : null}
    </div>
  );
}