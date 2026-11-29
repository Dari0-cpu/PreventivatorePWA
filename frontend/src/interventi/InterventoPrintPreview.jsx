// frontend/src/interventi/InterventoPrintPreview.jsx
import React from 'react';
import { formatCurrency, formatDate } from '../lib/format';
import {
  AMBITI_IMPIANTO,
  CONTROLLI_SICUREZZA,
  ESITI_INTERVENTO,
  STATI_PAGAMENTO,
  TIPOLOGIE_INTERVENTO,
  computeInterventoTotals,
  computeTco2Eq,
  getInterventoLocationString,
  parseKw,
} from './interventoModel';
import logoUrl from '../assets/logo.png';

function Box({ checked }) {
  return (
    <span className={`dico-check-box ${checked ? 'is-checked' : ''}`}>
      {checked ? '✕' : ''}
    </span>
  );
}

function BlankVal({ value, unit = '', width = 58 }) {
  const clean = String(value ?? '').trim();
  if (!clean) {
    return (
      <span className="int-val-wrap">
        <span className="int-blank" style={{ minWidth: width }}>
          &nbsp;
        </span>
        {unit ? <span className="int-unit">{unit}</span> : null}
      </span>
    );
  }
  return (
    <span className="int-val-wrap">
      <strong>{clean}</strong>
      {unit ? <span className="int-unit">{unit}</span> : null}
    </span>
  );
}

function TriCheck({ value }) {
  return (
    <span className="int-tri">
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

export function InterventoPrintPreview({ intervento, issuer }) {
  const comm = intervento.committente || {};
  const app = intervento.apparecchio || {};
  const ctrl = intervento.controlli || {};
  const fgas = intervento.fgas || {};
  const econ = intervento.economico || {};
  const materiali = Array.isArray(intervento.materiali) ? intervento.materiali : [];
  const photos = Array.isArray(intervento.photos) ? intervento.photos : [];
  const totals = computeInterventoTotals(intervento);

  const companyName = issuer?.name || 'CRI.MA. IMPIANTI S.R.L.';
  const companyVat = issuer?.vat || '17953441007';
  const companyAddr = issuer?.address || 'Via Gabrio Casati 15, 00012 Guidonia Montecelio (RM)';
  const companyPhone = issuer?.phone || '+39 348 3352372';
  const companyEmail = issuer?.email || 'info.crimaimpianti@gmail.com';

  const tipoLabel =
    TIPOLOGIE_INTERVENTO.find((t) => t.id === intervento.tipologia)?.label ||
    'Intervento tecnico';
  const ambitoObj =
    AMBITI_IMPIANTO.find((a) => a.id === intervento.ambito) || AMBITI_IMPIANTO[0];
  const esitoObj = ESITI_INTERVENTO.find((e) => e.id === intervento.esito);
  const statoPagLabel =
    STATI_PAGAMENTO.find((s) => s.id === econ.stato_pagamento)?.label || 'Da fatturare';

  const locationStr = getInterventoLocationString(intervento);
  const subLocation = !intervento.same_ubicazione
    ? [
        intervento.ubicazione?.scala ? `Sc. ${intervento.ubicazione.scala}` : '',
        intervento.ubicazione?.piano ? `P. ${intervento.ubicazione.piano}` : '',
        intervento.ubicazione?.interno ? `Int. ${intervento.ubicazione.interno}` : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  const hasApparecchioData = Object.values(app).some((v) => String(v || '').trim());
  const tco2Aggiunti = computeTco2Eq(fgas.kg_aggiunti, fgas.fluido, fgas.gwp);
  const tco2Totale = computeTco2Eq(fgas.carica_totale_kg, fgas.fluido, fgas.gwp);

  const tecniciText = [intervento.tecnico_nome, intervento.secondo_tecnico]
    .filter((t) => String(t || '').trim())
    .join(', ');

  const renderPageFooter = (label) => (
    <div className="dico-page-footer">
      <span>
        {companyName} · P.IVA {companyVat} · CCIAA RM REA 1752188 · Tel. {companyPhone}
      </span>
      <span>
        Rapporto Intervento N° {intervento.rapporto_number || '—'} · <strong>{label}</strong>
      </span>
    </div>
  );

  return (
    <div className="dico-doc int-doc" id="documento-intervento">
      <style>{`
        .int-blank {
          display: inline-block;
          border-bottom: 1px solid #334155;
          line-height: 1.1;
          vertical-align: baseline;
          margin: 0 2px;
        }
        .int-val-wrap {
          white-space: nowrap;
        }
        .int-unit {
          font-size: 7.8pt;
          color: #475569;
          margin-left: 2px;
        }
        .int-tri {
          display: inline-flex;
          gap: 8px;
          align-items: center;
          white-space: nowrap;
        }
        .int-write-lines {
          display: flex;
          flex-direction: column;
          gap: 11px;
          padding: 6px 0 2px;
        }
        .int-write-line {
          border-bottom: 1px dotted #64748b;
          height: 13px;
        }
        .int-checks-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 4px 14px;
          font-size: 8pt;
        }
        .int-check-line {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 6px;
          padding: 2px 0;
          border-bottom: 1px dotted #e2e8f0;
        }
        .int-sig-img-wrap {
          height: 54px;
          display: flex;
          align-items: flex-end;
          justify-content: center;
          margin-top: 4px;
        }
        .int-sig-img {
          max-height: 52px;
          max-width: 190px;
          object-fit: contain;
        }
        .int-econ-box {
          display: grid;
          grid-template-columns: 1.3fr 1fr;
          gap: 10px;
          align-items: start;
        }
        .int-econ-totals {
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
          border-radius: 5px;
          padding: 6px 10px;
          font-size: 8.2pt;
        }
        .int-econ-row {
          display: flex;
          justify-content: space-between;
          gap: 8px;
          padding: 1.5px 0;
        }
        .int-econ-row.is-grand {
          margin-top: 4px;
          padding-top: 4px;
          border-top: 1px solid #86efac;
          font-weight: 700;
          font-size: 9.2pt;
          color: #14532d;
        }
        .int-fgas-alert {
          margin-top: 5px;
          padding: 4px 8px;
          background: #fffbeb;
          border: 1px solid #fde68a;
          border-radius: 4px;
          font-size: 7.5pt;
          color: #92400e;
        }
        .int-photo-tag {
          display: inline-block;
          font-size: 7pt;
          font-weight: 700;
          text-transform: uppercase;
          padding: 1px 6px;
          border-radius: 99px;
          background: #e2e8f0;
          color: #1e293b;
          margin-right: 6px;
        }
        .int-doc .dico-quadro-box {
          padding: 6px 9px;
          font-size: 8.2pt;
        }
        .int-doc .dico-quadro-title {
          margin-top: 7px;
          margin-bottom: 3px;
          font-size: 8.4pt;
        }
        .int-doc .dico-mat-table th,
        .int-doc .dico-mat-table td {
          padding: 4px 6px;
          font-size: 8pt;
        }
        @page {
          size: A4 portrait;
          margin: 10mm 10mm;
        }
      `}</style>

      {/* ==================== PAGINA 1: RAPPORTO DI INTERVENTO COMPLETO ==================== */}
      <section className="dico-page">
        {/* TESTATA */}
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
              <div className="dico-min-company">RAPPORTO DI INTERVENTO TECNICO</div>
              <div className="dico-min-sub">
                {companyName} · Abilitata D.M. 37/08 (Lett. {ambitoObj.dm37.toUpperCase()}) · R.R.
                Lazio n. 30/2020
              </div>
              <div className="dico-min-sub">
                {companyAddr} · P.IVA {companyVat} · Tel. {companyPhone}
              </div>
            </div>
          </div>

          <div className="dico-min-badge">
            <div>
              Rapporto N° <strong>{intervento.rapporto_number || '—'}</strong>
            </div>
            <div>
              Data: <strong>{formatDate(intervento.date) || '____/____/________'}</strong>
            </div>
            <div>{tipoLabel}</div>
          </div>
        </div>

        {/* 1. CLIENTE, LUOGO E TEMPI */}
        <h3 className="dico-quadro-title">1. Dati Committente, Ubicazione e Orari Intervento</h3>
        <div className="dico-quadro-box">
          <div className="dico-quadro-grid">
            <div>
              <strong>Committente:</strong> <BlankVal value={comm.nome} width={130} />
            </div>
            <div>
              <strong>C.F. / P.IVA:</strong> <BlankVal value={comm.p_iva_cf} width={95} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>Luogo intervento:</strong> <BlankVal value={locationStr} width={220} />
              {subLocation ? ` (${subLocation})` : ''}
            </div>
            <div>
              <strong>Recapiti Cliente:</strong>{' '}
              <BlankVal
                value={[comm.telefono, comm.email].filter(Boolean).join(' · ')}
                width={110}
              />
            </div>
            <div>
              <strong>Ambito Impianto:</strong> <strong>{ambitoObj.label}</strong>
            </div>
            <div>
              <strong>Arrivo / Partenza:</strong>{' '}
              <BlankVal value={intervento.ora_arrivo} width={36} /> –{' '}
              <BlankVal value={intervento.ora_partenza} width={36} /> ·{' '}
              <strong>Ore:</strong>{' '}
              <BlankVal
                value={
                  totals.oreSingoloTecnico > 0
                    ? `${String(totals.oreSingoloTecnico).replace('.', ',')}${
                        totals.numTecnici > 1 ? ` × ${totals.numTecnici} tec.` : ''
                      }`
                    : ''
                }
                unit="h"
                width={30}
              />
            </div>
            <div>
              <strong>Tecnico/i:</strong> <BlankVal value={tecniciText} width={110} />
            </div>
            {intervento.codice_catasto || intervento.source_libretto_number ? (
              <div>
                <strong>Rif. Catasto Lazio / Libretto:</strong>{' '}
                {[
                  intervento.codice_catasto ? `Catasto ${intervento.codice_catasto}` : '',
                  intervento.source_libretto_number
                    ? `Libretto N° ${intervento.source_libretto_number}`
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            ) : null}
            {intervento.referente_loco || intervento.telefono_loco ? (
              <div>
                <strong>Referente in loco:</strong>{' '}
                {[intervento.referente_loco, intervento.telefono_loco].filter(Boolean).join(' · ')}
              </div>
            ) : null}
          </div>

          {hasApparecchioData ? (
            <div
              className="dico-quadro-grid"
              style={{ marginTop: 5, paddingTop: 5, borderTop: '1px solid #cbd5e1' }}
            >
              <div>
                <strong>Apparecchio:</strong>{' '}
                {[app.tipo, app.marca, app.modello].filter(Boolean).join(' ') || '—'}
              </div>
              <div>
                <strong>Matricola / Anno / Potenza:</strong>{' '}
                {[
                  app.matricola ? `S/N ${app.matricola}` : '',
                  app.anno || '',
                  app.potenza_kw ? `${app.potenza_kw} kW` : '',
                ]
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </div>
            </div>
          ) : null}
        </div>

        {/* 2. DESCRIZIONE GUASTO E LAVORO ESEGUITO */}
        <h3 className="dico-quadro-title">
          2. Descrizione Intervento{intervento.titolo_intervento ? ` — ${intervento.titolo_intervento}` : ''}
        </h3>
        <div className="dico-quadro-box">
          {intervento.difetto_segnalato?.trim() ? (
            <div style={{ marginBottom: 5 }}>
              <strong>Segnalazione / Anomalia riscontrata:</strong> {intervento.difetto_segnalato}
            </div>
          ) : null}

          <div>
            <strong>Lavorazioni eseguite:</strong>
          </div>
          {intervento.lavoro_eseguito?.trim() ? (
            <div style={{ whiteSpace: 'pre-wrap', marginTop: 2 }}>{intervento.lavoro_eseguito}</div>
          ) : (
            <div className="int-write-lines">
              <div className="int-write-line" />
              <div className="int-write-line" />
              <div className="int-write-line" />
            </div>
          )}
        </div>

        {/* 3. MATERIALI E RICAMBI IMPIEGATI */}
        {materiali.length > 0 || intervento.stampa_righe_materiali_vuote ? (
          <>
            <h3 className="dico-quadro-title">3. Materiali e Ricambi Impiegati</h3>
            <table className="dico-mat-table">
              <thead>
                <tr>
                  <th style={{ width: '13%' }}>Codice</th>
                  <th style={{ width: econ.mostra_in_stampa ? '47%' : '67%' }}>
                    Descrizione materiale / ricambio
                  </th>
                  <th style={{ width: '10%', textAlign: 'center' }}>U.M.</th>
                  <th style={{ width: '10%', textAlign: 'right' }}>Q.tà</th>
                  {econ.mostra_in_stampa ? (
                    <>
                      <th style={{ width: '10%', textAlign: 'right' }}>Unit. €</th>
                      <th style={{ width: '10%', textAlign: 'right' }}>Importo €</th>
                    </>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {materiali.map((m) => {
                  const rowTot = (parseKw(m.quantita) || 0) * (parseKw(m.prezzo_unitario) || 0);
                  return (
                    <tr key={m.id}>
                      <td>{m.codice || '—'}</td>
                      <td>{m.descrizione || '—'}</td>
                      <td style={{ textAlign: 'center' }}>{m.unita || 'pz'}</td>
                      <td style={{ textAlign: 'right' }}>{m.quantita || '1'}</td>
                      {econ.mostra_in_stampa ? (
                        <>
                          <td style={{ textAlign: 'right' }}>
                            {parseKw(m.prezzo_unitario) > 0
                              ? formatCurrency(parseKw(m.prezzo_unitario))
                              : '—'}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            {rowTot > 0 ? formatCurrency(rowTot) : '—'}
                          </td>
                        </>
                      ) : null}
                    </tr>
                  );
                })}
                {materiali.length === 0 && intervento.stampa_righe_materiali_vuote
                  ? [1, 2, 3].map((n) => (
                      <tr key={`empty-mat-${n}`} style={{ height: 22 }}>
                        <td>&nbsp;</td>
                        <td>&nbsp;</td>
                        <td>&nbsp;</td>
                        <td>&nbsp;</td>
                        {econ.mostra_in_stampa ? (
                          <>
                            <td>&nbsp;</td>
                            <td>&nbsp;</td>
                          </>
                        ) : null}
                      </tr>
                    ))
                  : null}
              </tbody>
            </table>
          </>
        ) : null}

        {/* 4. VERIFICHE DI SICUREZZA */}
        <h3 className="dico-quadro-title">4. Verifiche di Sicurezza e Collaudo Funzionale</h3>
        <div className="dico-quadro-box">
          <div className="int-checks-grid">
            {CONTROLLI_SICUREZZA.map((c) => (
              <div key={c.key} className="int-check-line">
                <span>{c.label}</span>
                <TriCheck value={ctrl[c.key]} />
              </div>
            ))}
          </div>
        </div>

        {/* 5. SEZIONE F-GAS (SOLO SE ATTIVA) */}
        {fgas.attivo ? (
          <>
            <h3 className="dico-quadro-title">
              5. Movimentazione Gas Fluorurati (F-Gas — D.P.R. 146/2018 &amp; Reg. UE 2024/573)
            </h3>
            <div className="dico-quadro-box">
              <div className="dico-quadro-grid">
                <div>
                  <strong>Causale:</strong> {fgas.causale || '—'}
                </div>
                <div>
                  <strong>Fluido / GWP:</strong> <strong>{fgas.fluido || '—'}</strong>
                  {fgas.gwp ? ` (GWP ${fgas.gwp})` : ''}
                </div>
                <div>
                  <strong>Gas aggiunto / rabboccato:</strong>{' '}
                  <BlankVal value={fgas.kg_aggiunti} unit="kg" width={36} />
                  {tco2Aggiunti ? ` (${tco2Aggiunti} tCO₂eq)` : ''}
                  {fgas.fornito_da_terzi ? ' · fornito da terzi' : ''}
                </div>
                <div>
                  <strong>Gas recuperato:</strong>{' '}
                  <BlankVal value={fgas.kg_recuperati} unit="kg" width={36} />
                </div>
                <div>
                  <strong>Carica totale apparecchio:</strong>{' '}
                  <BlankVal value={fgas.carica_totale_kg} unit="kg" width={36} />
                  {tco2Totale ? ` (${tco2Totale} tCO₂eq)` : ''}
                </div>
                <div>
                  <strong>Patentino F-Gas Tecnico:</strong>{' '}
                  <BlankVal value={fgas.patentino_fgas} width={85} />
                </div>
              </div>
              <div className="int-fgas-alert">
                <strong>Obbligo Banca Dati F-Gas (D.P.R. 146/2018):</strong> I dati del presente
                intervento devono essere trasmessi alla Banca Dati F-Gas entro{' '}
                <strong>30 giorni</strong> dalla data di esecuzione.
              </div>
            </div>
          </>
        ) : null}

        {/* 6. RIEPILOGO ECONOMICO (SOLO SE ATTIVO) */}
        {econ.mostra_in_stampa ? (
          <>
            <h3 className="dico-quadro-title">Riepilogo Economico e Stato Pagamento</h3>
            <div className="dico-quadro-box">
              <div className="int-econ-box">
                <div>
                  <div>
                    <strong>Stato / Modalità:</strong> {statoPagLabel}
                  </div>
                  {totals.chiamata > 0 ? (
                    <div>Diritto di chiamata: € {formatCurrency(totals.chiamata)}</div>
                  ) : null}
                  {totals.totManodopera > 0 ? (
                    <div>
                      Manodopera ({String(totals.oreTotaliUomo).replace('.', ',')} h × €{' '}
                      {formatCurrency(parseKw(econ.tariffa_oraria))}/h): €{' '}
                      {formatCurrency(totals.totManodopera)}
                    </div>
                  ) : null}
                  {totals.totMateriali > 0 ? (
                    <div>Materiali / Ricambi: € {formatCurrency(totals.totMateriali)}</div>
                  ) : null}
                  {econ.note_economiche?.trim() ? (
                    <div style={{ marginTop: 3, color: '#475569' }}>{econ.note_economiche}</div>
                  ) : null}
                </div>

                <div className="int-econ-totals">
                  <div className="int-econ-row">
                    <span>Imponibile</span>
                    <span>
                      {totals.imponibile > 0 ? `€ ${formatCurrency(totals.imponibile)}` : '€ ____'}
                    </span>
                  </div>
                  <div className="int-econ-row">
                    <span>IVA ({econ.iva_percentuale || '10'}%)</span>
                    <span>
                      {totals.imponibile > 0 ? `€ ${formatCurrency(totals.importoIva)}` : '€ ____'}
                    </span>
                  </div>
                  <div className="int-econ-row is-grand">
                    <span>TOTALE</span>
                    <span>
                      {totals.imponibile > 0 ? `€ ${formatCurrency(totals.totaleIvato)}` : '€ ____'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : null}

        {/* ESITO, PRESCRIZIONI & FIRME */}
        <h3 className="dico-quadro-title">Esito, Prescrizioni e Firme di Accettazione</h3>
        <div className="dico-quadro-box" style={{ breakInside: 'avoid' }}>
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 6, marginBottom: 5 }}>
            <div>
              <strong>Esito intervento:</strong>{' '}
              {intervento.esito ? (
                <strong>{esitoObj?.label}</strong>
              ) : (
                <span className="int-tri" style={{ gap: 8 }}>
                  <span className="dico-check-item">
                    <Box checked={false} /> Risolto
                  </span>
                  <span className="dico-check-item">
                    <Box checked={false} /> Provvisorio
                  </span>
                  <span className="dico-check-item">
                    <Box checked={false} /> Attesa ricambi
                  </span>
                  <span className="dico-check-item">
                    <Box checked={false} /> Fuori servizio
                  </span>
                </span>
              )}
            </div>
            {intervento.data_prossima_manutenzione ? (
              <div>
                <strong>Prossimo controllo consigliato:</strong>{' '}
                <strong>{formatDate(intervento.data_prossima_manutenzione)}</strong>
              </div>
            ) : null}
          </div>

          {intervento.raccomandazioni?.trim() ? (
            <div style={{ marginTop: 3 }}>
              <strong>Raccomandazioni:</strong> {intervento.raccomandazioni}
            </div>
          ) : null}
          {intervento.prescrizioni_sicurezza?.trim() ? (
            <div style={{ marginTop: 3, color: '#991b1b' }}>
              <strong>Prescrizioni di sicurezza:</strong> {intervento.prescrizioni_sicurezza}
            </div>
          ) : null}
          {!intervento.raccomandazioni?.trim() && !intervento.prescrizioni_sicurezza?.trim() ? (
            <div style={{ marginTop: 4 }}>
              <span style={{ fontSize: '7.8pt', color: '#475569' }}>
                Note / Raccomandazioni in loco:
              </span>
              <div className="int-write-line" />
            </div>
          ) : null}

          <div className="dico-signatures" style={{ marginTop: 10 }}>
            <div className="dico-sign-box">
              <div>Il Tecnico Esecutore</div>
              <div className="int-sig-img-wrap">
                {intervento.firma_tecnico ? (
                  <img
                    src={intervento.firma_tecnico}
                    alt="Firma Tecnico"
                    className="int-sig-img"
                  />
                ) : null}
              </div>
              <div className="dico-sign-line">
                {intervento.tecnico_nome || companyName} (timbro e firma)
              </div>
            </div>

            <div className="dico-sign-box">
              <div>Per accettazione lavori — Il Cliente / Responsabile</div>
              <div className="int-sig-img-wrap">
                {intervento.cliente_assente ? (
                  <span style={{ fontSize: '8pt', fontStyle: 'italic', color: '#64748b' }}>
                    Cliente non presente al termine dell’intervento
                  </span>
                ) : intervento.firma_cliente ? (
                  <img
                    src={intervento.firma_cliente}
                    alt="Firma Cliente"
                    className="int-sig-img"
                  />
                ) : null}
              </div>
              <div className="dico-sign-line">
                {intervento.nome_firmatario_cliente || comm.nome || 'Firma leggibile del Cliente'}
                {intervento.data_firma_digitale ? ` · ${intervento.data_firma_digitale}` : ''}
              </div>
            </div>
          </div>
        </div>

        <div className="dico-art8-box" style={{ marginTop: 7 }}>
          <strong>Note normative (D.M. 37/08 · D.P.R. 74/2013 · R.R. Lazio n. 30/2020):</strong>{' '}
          L’intervento è stato eseguito a regola d’arte da impresa abilitata ai sensi del D.M.
          37/08.{' '}
          {intervento.allegato_a_libretto
            ? 'Il presente rapporto costituisce allegato al Libretto di Impianto della Regione Lazio ai fini della registrazione delle operazioni di manutenzione. '
            : ''}
          Il Cliente dichiara di aver verificato il regolare funzionamento dell’impianto al termine
          dei lavori. L’Impresa declina ogni responsabilità per anomalie dovute a manomissioni di
          terzi o carente manutenzione successiva.
        </div>

        {renderPageFooter(photos.length > 0 ? 'Pag. 1/2 — Rapporto Tecnico' : 'Rapporto Tecnico')}
      </section>

      {/* ==================== PAGINA 2 (SOLO SE CI SONO FOTO PRIMA / DOPO) ==================== */}
      {photos.length > 0 ? (
        <section className="dico-page dico-page-break">
          <div className="dico-sub-header">
            <div>
              <strong>ALLEGATO FOTOGRAFICO INTERVENTO (PRIMA / DURANTE / DOPO)</strong>
              <div className="dico-min-sub">
                Rapporto N° {intervento.rapporto_number || '—'} del{' '}
                {formatDate(intervento.date) || '—'} · {comm.nome || 'Cliente'}
              </div>
            </div>
            <strong>{photos.length} foto</strong>
          </div>

          <div className="dico-photos-print-grid">
            {photos.map((ph, idx) => (
              <figure key={ph.id} className="dico-photo-figure">
                <img src={ph.src} alt={ph.caption || `Foto ${idx + 1}`} />
                <figcaption>
                  <span className="int-photo-tag">{ph.fase || 'Foto'}</span>
                  {ph.caption || `Documentazione fotografica ${idx + 1}`}
                </figcaption>
              </figure>
            ))}
          </div>

          {renderPageFooter('Pag. 2/2 — Allegato Fotografico')}
        </section>
      ) : null}
    </div>
  );
}