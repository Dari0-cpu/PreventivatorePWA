import React from 'react';
import { formatCurrency, formatDate, parseAmount } from '../../lib/format';
import { lineTotal } from '../../core/money';
import {
  AMBITI_IMPIANTO,
  CONTROLLI_SICUREZZA,
  ESITI_INTERVENTO,
  REGIMI_CONTRATTO,
  RIFIUTI_OPZIONI,
  STATI_PAGAMENTO,
  TIPOLOGIE_INTERVENTO,
  computeInterventoTotals,
  computeTco2Eq,
  getInterventoLocationString,
  normalizeIntervento,
} from './model';
import { AttachmentImage } from '../../core/forms/AttachmentImage';
import logoUrl from '../../assets/logo.png';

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

function ChecklistStatusBadge({ stato }) {
  if (stato === 'eseguito') {
    return <span className="int-chk-pill is-ok">✓ Eseguito</span>;
  }
  if (stato === 'anomalia') {
    return <span className="int-chk-pill is-warn">! Anomalia</span>;
  }
  if (stato === 'na') {
    return <span className="int-chk-pill is-na">N/A</span>;
  }
  return (
    <span className="int-tri" style={{ gap: 6 }}>
      <span className="dico-check-item">
        <Box checked={false} /> OK
      </span>
      <span className="dico-check-item">
        <Box checked={false} /> Anom.
      </span>
    </span>
  );
}

/** Layout di stampa del rapporto (`schema.print.layout`). */
export function InterventoPrint({ doc: rawIntervento, issuer }) {
  const intervento = normalizeIntervento(rawIntervento);
  const comm = intervento.committente;
  const app = intervento.apparecchio;
  const ctrl = intervento.controlli;
  const fgas = intervento.fgas;
  const econ = intervento.economico;
  const checklist = (intervento.checklist_operazioni || []).filter((item) =>
    String(item?.label || '').trim(),
  );
  const materiali = intervento.materiali || [];
  const photos = intervento.photos || [];
  const totals = computeInterventoTotals(intervento);

  const companyName = issuer?.name || 'CRI.MA. IMPIANTI S.R.L.';
  const companyVat = issuer?.vat || '17953441007';
  const companyAddr = issuer?.address || 'Via Gabrio Casati 15, 00012 Guidonia Montecelio (RM)';
  const companyPhone = issuer?.phone || '+39 348 3352372';

  const tipoLabel =
    TIPOLOGIE_INTERVENTO.find((t) => t.id === intervento.tipologia)?.label ||
    'Intervento tecnico';
  const ambitoObj =
    AMBITI_IMPIANTO.find((a) => a.id === intervento.ambito) || AMBITI_IMPIANTO[0];
  const regimeObj = REGIMI_CONTRATTO.find((r) => r.id === intervento.regime_contratto);
  const esitoObj = ESITI_INTERVENTO.find((e) => e.id === intervento.esito);
  const statoPagLabel =
    STATI_PAGAMENTO.find((s) => s.id === econ.stato_pagamento)?.label || 'Da fatturare';
  const rifiutiObj = RIFIUTI_OPZIONI.find((r) => r.id === intervento.rifiuti_gestione);

  const showLazioNorm =
    intervento.ambito === 'clima' ||
    intervento.ambito === 'termico' ||
    Boolean(intervento.allegato_a_libretto) ||
    Boolean(intervento.codice_catasto) ||
    Boolean(intervento.source_libretto_number);

  const showContractBanner =
    Boolean(intervento.source_contratto_number) || Boolean(intervento.regime_contratto);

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

  // Numerazione dinamica delle sezioni stampate
  let nextSec = 0;
  const num = () => {
    nextSec += 1;
    return nextSec;
  };

  const secAnagrafica = num();
  const secDescrizione = num();
  const secChecklist = checklist.length > 0 ? num() : 0;
  const secMateriali =
    materiali.length > 0 || intervento.stampa_righe_materiali_vuote ? num() : 0;
  const secVerifiche = num();
  const secFgas = fgas.attivo ? num() : 0;
  const secEconomico = econ.mostra_in_stampa ? num() : 0;
  const secEsito = num();

  const isContractMode = Boolean(intervento.source_contratto_number);

  return (
    <div className="dico-doc int-doc" id="documento-intervento">
      {/* ==================== CORPO RAPPORTO (FLUSSO MULTI-PAGINA SICURO) ==================== */}
      <table className="int-flow-table">
        <tfoot>
          <tr>
            <td>
              <div className="int-running-footer">
                <span>
                  {companyName} · P.IVA {companyVat} · CCIAA RM REA 1752188 · Tel. {companyPhone}
                </span>
                <span>
                  {isContractMode ? 'Scheda Intervento' : 'Rapporto Intervento'} N°{' '}
                  <strong>{intervento.rapporto_number || '—'}</strong> del{' '}
                  {formatDate(intervento.date) || '____/____/____'}
                </span>
              </div>
            </td>
          </tr>
        </tfoot>

        <tbody>
          {/* TESTATA */}
          <tr>
            <td>
              <div className="dico-min-top" style={{ marginBottom: 6 }}>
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
                      {isContractMode
                        ? 'SCHEDA / RAPPORTO DI INTERVENTO TECNICO'
                        : 'RAPPORTO DI INTERVENTO TECNICO'}
                    </div>
                    <div className="dico-min-sub">
                      {companyName} · Abilitata D.M. 37/08 (Lett. {ambitoObj.dm37.toUpperCase()})
                      {showLazioNorm ? ' · R.R. Lazio n. 30/2020' : ''}
                    </div>
                    <div className="dico-min-sub">
                      {companyAddr} · P.IVA {companyVat} · Tel. {companyPhone}
                    </div>
                  </div>
                </div>

                <div className="dico-min-badge">
                  <div>
                    Scheda N° <strong>{intervento.rapporto_number || '—'}</strong>
                  </div>
                  <div>
                    Data: <strong>{formatDate(intervento.date) || '____/____/________'}</strong>
                  </div>
                  <div>{tipoLabel}</div>
                </div>
              </div>

              {/* BANNER CONTRATTO (SE PRESENTE — VISIBILE ANCHE SENZA PREZZI) */}
              {showContractBanner ? (
                <div
                  className={`int-contract-banner ${
                    intervento.regime_contratto === 'mancato_accesso'
                      ? 'is-alert'
                      : intervento.regime_contratto === 'extra_contratto'
                        ? 'is-warn'
                        : ''
                  }`}
                >
                  <div>
                    {intervento.source_contratto_number ? (
                      <>
                        <strong>
                          Rif. Contratto di Manutenzione N° {intervento.source_contratto_number}
                        </strong>
                        {intervento.contratto_voce_label
                          ? ` — ${intervento.contratto_voce_label}`
                          : ''}
                      </>
                    ) : (
                      <strong>{intervento.contratto_voce_label || 'Regime contrattuale'}</strong>
                    )}
                  </div>
                  {regimeObj?.id ? (
                    <span className="int-contract-tag">{regimeObj.label}</span>
                  ) : null}
                </div>
              ) : null}
            </td>
          </tr>

          {/* SEZ. 1: CLIENTE, LUOGO, ORARI E APPARECCHI */}
          <tr className="cnt-avoid-break">
            <td>
              <h3 className="dico-quadro-title">
                {secAnagrafica}. Dati Committente, Ubicazione e Orari Intervento
              </h3>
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
                  {intervento.parco_macchine ? (
                    <div style={{ gridColumn: '1 / -1' }}>
                      <strong>Impianti / Unità verificate:</strong>{' '}
                      <strong>{intervento.parco_macchine}</strong>
                    </div>
                  ) : null}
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
                      {[intervento.referente_loco, intervento.telefono_loco]
                        .filter(Boolean)
                        .join(' · ')}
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
            </td>
          </tr>

          {/* SEZ. 2: DESCRIZIONE GUASTO E LAVORO ESEGUITO */}
          <tr className="cnt-avoid-break">
            <td>
              <h3 className="dico-quadro-title">
                {secDescrizione}. Descrizione Intervento
                {intervento.titolo_intervento ? ` — ${intervento.titolo_intervento}` : ''}
              </h3>
              <div className="dico-quadro-box">
                {intervento.difetto_segnalato?.trim() ? (
                  <div style={{ marginBottom: 5 }}>
                    <strong>Segnalazione / Anomalia riscontrata:</strong>{' '}
                    {intervento.difetto_segnalato}
                  </div>
                ) : null}

                <div>
                  <strong>Lavorazioni eseguite:</strong>
                </div>
                {intervento.lavoro_eseguito?.trim() ? (
                  <div style={{ whiteSpace: 'pre-wrap', marginTop: 2 }}>
                    {intervento.lavoro_eseguito}
                  </div>
                ) : (
                  <div className="int-write-lines">
                    <div className="int-write-line" />
                    <div className="int-write-line" />
                    <div className="int-write-line" />
                  </div>
                )}
              </div>
            </td>
          </tr>

          {/* SEZ. CHECKLIST OPERAZIONI DI MANUTENZIONE (SE PRESENTE) */}
          {secChecklist > 0 ? (
            <tr>
              <td>
                <h3 className="dico-quadro-title">
                  {secChecklist}. Checklist Operazioni di Manutenzione Eseguite ({checklist.length})
                </h3>
                <table className="dico-mat-table int-chk-table">
                  <thead>
                    <tr>
                      <th style={{ width: '58%' }}>Attività / Controllo previsto</th>
                      <th style={{ width: '17%', textAlign: 'center' }}>Esito</th>
                      <th style={{ width: '25%' }}>Note / Rilievi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {checklist.map((item) => (
                      <tr key={item.id}>
                        <td>{item.label}</td>
                        <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                          <ChecklistStatusBadge stato={item.stato} />
                        </td>
                        <td>{item.nota || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </td>
            </tr>
          ) : null}

          {/* SEZ. MATERIALI E RICAMBI */}
          {secMateriali > 0 ? (
            <tr className="cnt-avoid-break">
              <td>
                <h3 className="dico-quadro-title">
                  {secMateriali}. Materiali e Ricambi Impiegati
                </h3>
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
                      const rowTot = lineTotal(m.quantita, m.prezzo_unitario);
                      return (
                        <tr key={m.id}>
                          <td>{m.codice || '—'}</td>
                          <td>{m.descrizione || '—'}</td>
                          <td style={{ textAlign: 'center' }}>{m.unita || 'pz'}</td>
                          <td style={{ textAlign: 'right' }}>{m.quantita || '1'}</td>
                          {econ.mostra_in_stampa ? (
                            <>
                              <td style={{ textAlign: 'right' }}>
                                {parseAmount(m.prezzo_unitario) > 0
                                  ? formatCurrency(parseAmount(m.prezzo_unitario))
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
              </td>
            </tr>
          ) : null}

          {/* SEZ. VERIFICHE DI SICUREZZA & GESTIONE RIFIUTI */}
          <tr className="cnt-avoid-break">
            <td>
              <h3 className="dico-quadro-title">
                {secVerifiche}. Verifiche di Sicurezza e Collaudo Funzionale
              </h3>
              <div className="dico-quadro-box">
                <div className="int-checks-grid">
                  {CONTROLLI_SICUREZZA.map((c) => (
                    <div key={c.key} className="int-check-line">
                      <span>{c.label}</span>
                      <TriCheck value={ctrl[c.key]} />
                    </div>
                  ))}
                </div>

                {intervento.rifiuti_gestione && intervento.rifiuti_gestione !== 'nessuno' ? (
                  <div className="int-rifiuti-line">
                    <strong>Gestione rifiuti (D.Lgs. 152/2006):</strong>{' '}
                    {rifiutiObj?.label || intervento.rifiuti_gestione}
                    {intervento.rifiuti_note?.trim() ? ` — ${intervento.rifiuti_note.trim()}` : ''}
                  </div>
                ) : null}
              </div>
            </td>
          </tr>

          {/* SEZ. F-GAS (SOLO SE ATTIVA) */}
          {secFgas > 0 ? (
            <tr className="cnt-avoid-break">
              <td>
                <h3 className="dico-quadro-title">
                  {secFgas}. Movimentazione Gas Fluorurati (F-Gas — D.P.R. 146/2018 &amp; Reg. UE
                  2024/573)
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
                    <strong>Obbligo Banca Dati F-Gas (D.P.R. 146/2018):</strong> I dati del
                    presente intervento devono essere trasmessi alla Banca Dati F-Gas entro{' '}
                    <strong>30 giorni</strong> dalla data di esecuzione.
                  </div>
                </div>
              </td>
            </tr>
          ) : null}

          {/* SEZ. RIEPILOGO ECONOMICO (SOLO SE ATTIVO) */}
          {secEconomico > 0 ? (
            <tr className="cnt-avoid-break">
              <td>
                <h3 className="dico-quadro-title">
                  {secEconomico}. Riepilogo Economico e Stato Pagamento
                </h3>
                <div className="dico-quadro-box">
                  <div className="int-econ-box">
                    <div>
                      <div>
                        <strong>Stato / Modalità:</strong> {statoPagLabel}
                      </div>
                      {totals.chiamata > 0 ? (
                        <div>Diritto fisso di chiamata: € {formatCurrency(totals.chiamata)}</div>
                      ) : null}
                      {totals.totManodopera > 0 ? (
                        <div>
                          Manodopera ({String(totals.oreTotaliUomo).replace('.', ',')} h × €{' '}
                          {formatCurrency(parseAmount(econ.tariffa_oraria))}/h): €{' '}
                          {formatCurrency(totals.totManodopera)}
                        </div>
                      ) : null}
                      {totals.totMateriali > 0 ? (
                        <div>Materiali / Ricambi: € {formatCurrency(totals.totMateriali)}</div>
                      ) : null}
                      {econ.note_economiche?.trim() ? (
                        <div style={{ marginTop: 3, color: '#475569' }}>
                          {econ.note_economiche}
                        </div>
                      ) : null}
                    </div>

                    <div className="int-econ-totals">
                      <div className="int-econ-row">
                        <span>Imponibile</span>
                        <span>
                          {totals.imponibile > 0
                            ? `€ ${formatCurrency(totals.imponibile)}`
                            : '€ ____'}
                        </span>
                      </div>
                      <div className="int-econ-row">
                        <span>IVA ({econ.iva_percentuale || '10'}%)</span>
                        <span>
                          {totals.imponibile > 0
                            ? `€ ${formatCurrency(totals.importoIva)}`
                            : '€ ____'}
                        </span>
                      </div>
                      <div className="int-econ-row is-grand">
                        <span>TOTALE</span>
                        <span>
                          {totals.imponibile > 0
                            ? `€ ${formatCurrency(totals.totaleIvato)}`
                            : '€ ____'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </td>
            </tr>
          ) : null}

          {/* SEZ. ESITO, ANOMALIE, PRESCRIZIONI & FIRME (2 COLONNE CORRETTE) */}
          <tr className="cnt-avoid-break">
            <td>
              <h3 className="dico-quadro-title">
                {secEsito}. Esito, Anomalie Riscontrate e Firme di Accettazione
              </h3>
              <div className="dico-quadro-box">
                <div className="row-between" style={{ flexWrap: 'wrap', gap: 6, marginBottom: 5 }}>
                  <div>
                    <strong>Esito intervento:</strong>{' '}
                    {intervento.esito ? (
                      <strong>{esitoObj?.label}</strong>
                    ) : (
                      <span className="int-tri" style={{ gap: 8 }}>
                        <span className="dico-check-item">
                          <Box checked={false} /> Regolare / Risolto
                        </span>
                        <span className="dico-check-item">
                          <Box checked={false} /> Anomalie
                        </span>
                        <span className="dico-check-item">
                          <Box checked={false} /> Attesa ricambi
                        </span>
                        <span className="dico-check-item">
                          <Box checked={false} /> Mancato accesso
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
                  <div style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>
                    <strong>Anomalie riscontrate / Interventi e sostituzioni consigliate:</strong>{' '}
                    {intervento.raccomandazioni}
                  </div>
                ) : null}
                {intervento.prescrizioni_sicurezza?.trim() ? (
                  <div style={{ marginTop: 4, color: '#991b1b', whiteSpace: 'pre-wrap' }}>
                    <strong>Prescrizioni di sicurezza:</strong> {intervento.prescrizioni_sicurezza}
                  </div>
                ) : null}
                {!intervento.raccomandazioni?.trim() &&
                !intervento.prescrizioni_sicurezza?.trim() ? (
                  <div style={{ marginTop: 4 }}>
                    <span style={{ fontSize: '7.8pt', color: '#475569' }}>
                      Anomalie riscontrate / Interventi correttivi o sostituzioni consigliate:
                    </span>
                    <div className="int-write-line" />
                  </div>
                ) : null}

                {/* FIRME A 2 COLONNE */}
                <div className="int-sign-grid">
                  <div className="dico-sign-box">
                    <div>Il Tecnico Esecutore</div>
                    <div className="int-sig-img-wrap">
                      {intervento.firma_tecnico ? (
                        <AttachmentImage
                          value={intervento.firma_tecnico}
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
                        <AttachmentImage
                          value={intervento.firma_cliente}
                          alt="Firma Cliente"
                          className="int-sig-img"
                        />
                      ) : null}
                    </div>
                    <div className="dico-sign-line">
                      {intervento.nome_firmatario_cliente ||
                        comm.nome ||
                        'Firma leggibile del Cliente'}
                      {intervento.data_firma_digitale ? ` · ${intervento.data_firma_digitale}` : ''}
                    </div>
                  </div>
                </div>
              </div>

              <div className="dico-art8-box" style={{ marginTop: 7 }}>
                <strong>
                  Note normative (D.M. 37/08
                  {showLazioNorm ? ' · D.P.R. 74/2013 · R.R. Lazio n. 30/2020' : ''}):
                </strong>{' '}
                L’intervento è stato eseguito a regola d’arte da impresa abilitata ai sensi del D.M.
                37/08.{' '}
                {intervento.allegato_a_libretto
                  ? 'Il presente rapporto costituisce allegato al Libretto di Impianto della Regione Lazio ai fini della registrazione delle operazioni di manutenzione. '
                  : ''}
                Il Cliente dichiara di aver preso visione dell’esito dell’intervento e di aver
                verificato il regolare funzionamento dell’impianto al termine delle operazioni.
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      {/* ==================== ALLEGATO FOTOGRAFICO (SE CI SONO FOTO) ==================== */}
      {photos.length > 0 ? (
        <section className="int-photos-section dico-page-break">
          <div className="dico-sub-header">
            <div>
              <strong>ALLEGATO FOTOGRAFICO INTERVENTO (PRIMA / DURANTE / DOPO)</strong>
              <div className="dico-min-sub">
                Scheda N° {intervento.rapporto_number || '—'} del{' '}
                {formatDate(intervento.date) || '—'} · {comm.nome || 'Cliente'}
              </div>
            </div>
            <strong>{photos.length} foto</strong>
          </div>

          <div className="dico-photos-print-grid">
            {photos.map((ph, idx) => (
              <figure key={ph.id} className="dico-photo-figure">
                <AttachmentImage value={ph.path ? ph : ph.src} alt={ph.caption || `Foto ${idx + 1}`} />
                <figcaption>
                  <span className="int-photo-tag">{ph.fase || 'Foto'}</span>
                  {ph.caption || `Documentazione fotografica ${idx + 1}`}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}