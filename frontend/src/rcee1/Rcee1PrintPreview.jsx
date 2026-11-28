    // frontend/src/rcee1/Rcee1PrintPreview.jsx
import React from 'react';
import { formatDate } from '../lib/format';
import {
  CHECKLIST_T1_SEZ_F,
  CONTROLLI_T1_SEZ_B,
  CONTROLLI_T1_SEZ_D,
  QUALIFICHE_RESPONSABILE,
} from './rcee1Model';
import logoUrl from '../assets/logo.png';

function Box({ checked }) {
  return (
    <span className={`dico-check-box ${checked ? 'is-checked' : ''}`}>
      {checked ? '✕' : ''}
    </span>
  );
}

/** Stampa il valore inserito oppure uno spazio scrivibile (________) per la penna. */
function BlankVal({ value, unit = '', width = 54 }) {
  const clean = String(value ?? '').trim();
  const isPlaceholder = !clean || /^_+$/.test(clean);
  if (isPlaceholder) {
    return (
      <span className="rcee-val-wrap">
        <span className="rcee-blank" style={{ minWidth: width }}>
          &nbsp;
        </span>
        {unit ? <span className="rcee-unit">{unit}</span> : null}
      </span>
    );
  }
  return (
    <span className="rcee-val-wrap">
      <strong>{clean}</strong>
      {unit ? <span className="rcee-unit">{unit}</span> : null}
    </span>
  );
}

function TriCheck({ value }) {
  return (
    <span className="rcee-tri">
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

function YesNoCheck({ value }) {
  return (
    <span className="rcee-tri">
      <span className="dico-check-item">
        <Box checked={value === 'si'} /> Sì
      </span>
      <span className="dico-check-item">
        <Box checked={value === 'no'} /> No
      </span>
    </span>
  );
}

export function Rcee1PrintPreview({ rcee1, issuer }) {
  const ub = rcee1.ubicazione || {};
  const resp = rcee1.responsabile || {};
  const docChk = rcee1.doc_check || {};
  const acqua = rcee1.trattamento_acqua || {};
  const ctrlD = rcee1.controlli_impianto || {};
  const chkF = rcee1.checklist || {};
  const gruppi = Array.isArray(rcee1.gruppi_termici) ? rcee1.gruppi_termici : [];

  const companyName = issuer?.name || 'CRI.MA. IMPIANTI S.R.L.';
  const companyVat = issuer?.vat || '17953441007';
  const companyAddr = issuer?.address || 'Via Gabrio Casati 15, 00012 Guidonia (RM)';
  const companyPhone = issuer?.phone || '+39 348 3352372';
  const companyEmail = issuer?.email || 'info.crimaimpianti@gmail.com';

  const formatCivico = (civ) => {
    const clean = String(civ || '').trim();
    if (!clean) return '';
    if (/^(s\.?\s*n\.?\s*c\.?|s\.?\s*c\.?)$/i.test(clean)) return 's.n.c.';
    if (/^(n°|n\.|num)/i.test(clean)) return clean;
    return `n° ${clean}`;
  };

  const fullRespName = [resp.cognome, resp.nome].filter(Boolean).join(' ');
  const respSignLabel =
    fullRespName && resp.ragione_sociale
      ? `${fullRespName} — ${resp.ragione_sociale}`
      : fullRespName || resp.ragione_sociale || 'Firma leggibile del Responsabile';

  const subAddress = [
    ub.scala ? `Sc. ${ub.scala}` : '',
    ub.piano ? `P. ${ub.piano}` : '',
    ub.interno ? `Int. ${ub.interno}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const renderPageFooter = (label) => (
    <div className="dico-page-footer">
      <span>
        {companyName} · P.IVA {companyVat} · Tel. {companyPhone}
      </span>
      <span>
        RCEE Tipo 1 (Gruppi Termici) — R.R. Lazio 30/2020 · <strong>{label}</strong>
      </span>
    </div>
  );

  return (
    <div className="dico-doc rcee-doc" id="documento-rcee1">
      <style>{`
        .rcee-blank {
          display: inline-block;
          border-bottom: 1px solid #334155;
          line-height: 1.1;
          vertical-align: baseline;
          margin: 0 2px;
        }
        .rcee-val-wrap {
          white-space: nowrap;
        }
        .rcee-unit {
          font-size: 8pt;
          color: #475569;
          margin-left: 2px;
        }
        .rcee-tri {
          display: inline-flex;
          gap: 10px;
          align-items: center;
          white-space: nowrap;
        }
        .rcee-write-lines {
          display: flex;
          flex-direction: column;
          gap: 12px;
          padding: 8px 0 4px;
        }
        .rcee-write-line {
          border-bottom: 1px dotted #64748b;
          height: 14px;
        }
        .rcee-measure-table th {
          background: #f8fafc;
          font-weight: 600;
        }
        .rcee-measure-table td,
        .rcee-measure-table th {
          padding: 4.5px 7px !important;
          font-size: 8.2pt !important;
        }
        .rcee1-receipt-box {
          margin-top: 10px;
          border: 1.4px dashed #64748b;
          border-radius: 6px;
          padding: 10px 12px;
          min-height: 118px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          background: #fafafa;
        }
        .rcee1-receipt-title {
          font-size: 8pt;
          font-weight: 700;
          text-transform: uppercase;
          color: #334155;
          letter-spacing: 0.03em;
        }
        .rcee1-receipt-sub {
          font-size: 7.5pt;
          color: #64748b;
        }
        @page {
          size: A4 portrait;
          margin: 11mm 10mm;
        }
      `}</style>

      {/* ==================== PAGINA 1: SEZIONI A, B, C, D ==================== */}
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
                RAPPORTO DI CONTROLLO DI EFFICIENZA ENERGETICA TIPO 1
              </div>
              <div className="dico-min-sub">
                <strong>GRUPPI TERMICI / CALDAIE</strong> — Allegato II (D.M. 10/02/2014 · R.R. Lazio n. 30/2020)
              </div>
            </div>
          </div>
          <div className="dico-min-badge">
            <div>
              Rapporto N° <strong>{rcee1.rcee_number || '—'}</strong>
            </div>
            <div>
              Libretto Rif.: <strong>{rcee1.source_libretto_number || '____'}</strong>
            </div>
            <div>
              Cod. Catasto: <strong>{rcee1.codice_catasto || '____________'}</strong>
            </div>
          </div>
        </div>

        {/* SEZIONE A */}
        <h3 className="dico-quadro-title" style={{ marginTop: 8 }}>
          A. DATI IDENTIFICATIVI DELL’IMPIANTO, DEL RESPONSABILE E DELL’IMPRESA
        </h3>
        <div className="dico-quadro-box">
          <div className="dico-quadro-grid">
            <div>
              <strong>Ubicazione:</strong> {ub.indirizzo || '—'} {formatCivico(ub.civico)}
            </div>
            <div>
              <strong>Comune / Prov. / CAP:</strong>{' '}
              {[ub.comune, ub.provincia ? `(${ub.provincia})` : '', ub.cap]
                .filter(Boolean)
                .join(' ') || '—'}
            </div>
            <div>
              <strong>Scala / Piano / Interno:</strong>{' '}
              {subAddress || <BlankVal value="" width={70} />}
            </div>
            <div>
              <strong>Catasto:</strong> Fg. <BlankVal value={ub.foglio} width={28} /> · Part.{' '}
              <BlankVal value={ub.particella} width={34} /> · Sub.{' '}
              <BlankVal value={ub.subalterno} width={28} />
            </div>
            <div>
              <strong>Potenza termica nom. tot. max:</strong>{' '}
              <BlankVal value={rcee1.potenza_termica_tot_kw} unit="kW" width={42} />
            </div>
            <div>
              <strong>Codice PDR (Gas):</strong> <BlankVal value={ub.pdr} width={95} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>Tipo intervento:</strong>{' '}
              <span className="rcee-tri" style={{ gap: 10 }}>
                <span className="dico-check-item">
                  <Box checked={rcee1.tipo_controllo === 'prima_messa_in_esercizio'} /> 1ª messa in
                  esercizio / sostituzione
                </span>
                <span className="dico-check-item">
                  <Box checked={rcee1.tipo_controllo === 'periodico'} /> Controllo periodico
                </span>
                <span className="dico-check-item">
                  <Box checked={rcee1.tipo_controllo === 'straordinario'} /> Straordinario
                </span>
              </span>
            </div>
          </div>

          <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px solid #cbd5e1' }}>
            <div className="dico-check-row" style={{ margin: '0 0 4px' }}>
              <strong>Responsabile:</strong>
              {QUALIFICHE_RESPONSABILE.map((q) => (
                <span key={q.id} className="dico-check-item">
                  <Box checked={resp.qualifica === q.id} /> {q.label}
                </span>
              ))}
            </div>
            <div className="dico-quadro-grid">
              <div>
                <strong>Cognome e Nome:</strong> <BlankVal value={fullRespName} width={115} />
              </div>
              <div>
                <strong>Ragione Sociale:</strong>{' '}
                {resp.ragione_sociale ? (
                  <strong>{resp.ragione_sociale}</strong>
                ) : (
                  <BlankVal value="" width={115} />
                )}
              </div>
              <div>
                <strong>C.F. / P.IVA:</strong>{' '}
                <BlankVal value={resp.p_iva || resp.codice_fiscale} width={95} />
              </div>
              <div>
                <strong>Telefono / PEC:</strong>{' '}
                <BlankVal
                  value={[resp.telefono, resp.email].filter(Boolean).join(' · ')}
                  width={105}
                />
              </div>
            </div>
          </div>

          <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px solid #cbd5e1' }}>
            <div className="dico-quadro-grid">
              <div>
                <strong>Impresa manutentrice / installatrice:</strong>{' '}
                <strong>{companyName}</strong>
              </div>
              <div>
                <strong>P.IVA / C.F.:</strong> {companyVat}
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <strong>Sede e recapiti:</strong> {companyAddr} · Tel. {companyPhone} ·{' '}
                {companyEmail}
              </div>
            </div>
          </div>
        </div>

        {/* SEZIONE B */}
        <h3 className="dico-quadro-title" style={{ marginTop: 8 }}>
          B. DOCUMENTAZIONE TECNICA A CORREDO
        </h3>
        <table className="dico-mat-table rcee-measure-table">
          <tbody>
            {CONTROLLI_T1_SEZ_B.map((item) => (
              <tr key={item.key}>
                <td style={{ width: '68%' }}>{item.label}</td>
                <td style={{ width: '32%', textAlign: 'right' }}>
                  <TriCheck value={docChk[item.key]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* SEZIONE C */}
        <h3 className="dico-quadro-title" style={{ marginTop: 8 }}>
          C. TRATTAMENTO DELL’ACQUA
        </h3>
        <div className="dico-quadro-box">
          <div className="dico-quadro-grid">
            <div>
              <strong>Durezza totale acqua:</strong>{' '}
              <BlankVal value={acqua.durezza_f} unit="°f" width={42} />
            </div>
            <div>
              <strong>Trattamento in riscaldamento:</strong>{' '}
              <BlankVal value={acqua.trattamento_risc} width={95} />
            </div>
            <div>
              <strong>Trattamento in ACS:</strong>{' '}
              <BlankVal value={acqua.trattamento_acs} width={95} />
            </div>
            {acqua.note_acqua ? (
              <div>
                <strong>Note:</strong> {acqua.note_acqua}
              </div>
            ) : null}
          </div>
        </div>

        {/* SEZIONE D */}
        <h3 className="dico-quadro-title" style={{ marginTop: 8 }}>
          D. CONTROLLO DELL’IMPIANTO (compilare in sede di verifica)
        </h3>
        <table className="dico-mat-table rcee-measure-table">
          <tbody>
            {CONTROLLI_T1_SEZ_D.map((item) => (
              <tr key={item.key}>
                <td style={{ width: '68%' }}>{item.label}</td>
                <td style={{ width: '32%', textAlign: 'right' }}>
                  <TriCheck value={ctrlD[item.key]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {renderPageFooter('Pag. 1 — Sezioni A, B, C, D')}
      </section>

      {/* ==================== PAGINA 2: SEZIONE E (GRUPPI TERMICI & ANALISI FUMI) ==================== */}
      <section className="dico-page dico-page-break">
        <div className="dico-sub-header">
          <div>
            <strong>E. CONTROLLO E VERIFICA ENERGETICA DEL GRUPPO TERMICO</strong>
            <div className="dico-min-sub">
              Analisi di combustione (media di 3 misurazioni) · gli spazi ________ si compilano in loco
            </div>
          </div>
          <strong>Rapporto N° {rcee1.rcee_number || '—'}</strong>
        </div>

        <div className="stack-sm" style={{ gap: 14 }}>
          {gruppi.map((g, idx) => (
            <div key={g.id} className="lib-machine-card" style={{ breakInside: 'avoid' }}>
              <div className="lib-machine-head">
                <strong>
                  Gruppo Termico {g.sigla || `GT ${idx + 1}`} — {g.fabbricante || '—'}{' '}
                  {g.modello || ''}
                </strong>
                <span>
                  Matricola: {g.matricola || '—'} · Anno: {g.anno_fabbricazione || '—'}
                </span>
              </div>

              <table className="dico-mat-table rcee-measure-table">
                <tbody>
                  <tr>
                    <th style={{ width: '25%' }}>Tipologia generatore</th>
                    <td style={{ width: '25%' }}>{g.tipologia_generatore || '—'}</td>
                    <th style={{ width: '25%' }}>Combustibile</th>
                    <td style={{ width: '25%' }}>
                      <strong>{g.combustibile || '—'}</strong>
                    </td>
                  </tr>
                  <tr>
                    <th>Potenza termica utile nom.</th>
                    <td>
                      <BlankVal value={g.potenza_termica_utile_kw} unit="kW" width={42} />
                    </td>
                    <th>Potenza termica al focolare</th>
                    <td>
                      <BlankVal value={g.potenza_focolare_kw} unit="kW" width={42} />
                    </td>
                  </tr>
                  <tr>
                    <th>Fluido termovettore</th>
                    <td>{g.fluido_termovettore || 'Acqua calda'}</td>
                    <th>Evacuazione fumi</th>
                    <td>
                      <span className="rcee-tri">
                        <span className="dico-check-item">
                          <Box checked={g.evacuazione_fumi === 'Forzata'} /> Forzata
                        </span>
                        <span className="dico-check-item">
                          <Box checked={g.evacuazione_fumi === 'Naturale'} /> Naturale
                        </span>
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <th>Temperatura fumi</th>
                    <td>
                      <BlankVal value={g.temp_fumi_c} unit="°C" width={54} />
                    </td>
                    <th>Temperatura aria comburente</th>
                    <td>
                      <BlankVal value={g.temp_aria_comb_c} unit="°C" width={54} />
                    </td>
                  </tr>
                  <tr>
                    <th>O₂ (Ossigeno)</th>
                    <td>
                      <BlankVal value={g.o2_pct} unit="%" width={54} />
                    </td>
                    <th>CO₂ (Anidride carbonica)</th>
                    <td>
                      <BlankVal value={g.co2_pct} unit="%" width={54} />
                    </td>
                  </tr>
                  <tr>
                    <th>CO (fumi secchi senz’aria)</th>
                    <td>
                      <BlankVal value={g.co_ppm} unit="ppm" width={54} />
                    </td>
                    <th>Portata combustibile</th>
                    <td>
                      <BlankVal value={g.portata_combustibile} unit="m³/h o kg/h" width={48} />
                    </td>
                  </tr>
                  <tr>
                    <th>Indice Bacharach (1 / 2 / 3)</th>
                    <td>
                      <BlankVal value={g.bacharach_1} width={22} /> /{' '}
                      <BlankVal value={g.bacharach_2} width={22} /> /{' '}
                      <BlankVal value={g.bacharach_3} width={22} />
                    </td>
                    <th>Tiraggio (solo tipo B)</th>
                    <td>
                      <BlankVal value={g.tiraggio_pa} unit="Pa" width={54} />
                    </td>
                  </tr>
                  <tr>
                    <th>Rendimento combustione mis.</th>
                    <td>
                      <BlankVal value={g.rendimento_misurato_pct} unit="%" width={54} />
                    </td>
                    <th>Rendimento minimo di legge</th>
                    <td>
                      <BlankVal value={g.rendimento_minimo_pct} unit="%" width={54} />
                    </td>
                  </tr>
                  <tr>
                    <th>Rispetto limite CO (≤ 1000 ppm)</th>
                    <td>
                      <YesNoCheck value={g.co_conforme} />
                    </td>
                    <th>Rendimento ≥ minimo di legge</th>
                    <td>
                      <YesNoCheck value={g.rendimento_conforme} />
                    </td>
                  </tr>
                  <tr>
                    <th>Rispetto indice Bacharach</th>
                    <td colSpan={3}>
                      <TriCheck value={g.rispetto_bacharach} />
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="rcee1-receipt-box">
                <div className="rcee1-receipt-title">
                  Spazio per allegare lo scontrino dell’analizzatore di combustione ({g.sigla || `GT ${idx + 1}`})
                </div>
                <div className="rcee1-receipt-sub">
                  Strumento: <BlankVal value={rcee1.strumento_analizzatore} width={110} /> ·
                  Taratura valida fino al:{' '}
                  {rcee1.scadenza_taratura ? (
                    <strong>{formatDate(rcee1.scadenza_taratura)}</strong>
                  ) : (
                    <span>____ / ____ / ________</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {renderPageFooter('Pag. 2 — Sezione E (Analisi Combustione)')}
      </section>

      {/* ==================== PAGINA 3: SEZIONE F — CHECK-LIST, BOLLINO, ESITO E FIRME ==================== */}
      <section className="dico-page dico-page-break">
        <div className="dico-sub-header">
          <div>
            <strong>F. CHECK-LIST MIGLIORAMENTO ENERGETICO, ESITO E FIRME</strong>
            <div className="dico-min-sub">
              Rapporto di Controllo di Efficienza Energetica Tipo 1 — Regione Lazio R.R. 30/2020
            </div>
          </div>
          <strong>Rapporto N° {rcee1.rcee_number || '—'}</strong>
        </div>

        <h3 className="dico-quadro-title">
          Check-list possibili interventi di miglioramento dell’efficienza energetica
        </h3>
        <div className="dico-quadro-box">
          <div className="stack-sm" style={{ gap: 5 }}>
            {CHECKLIST_T1_SEZ_F.map((item) => (
              <div key={item.key} className="dico-check-item">
                <Box checked={Boolean(chkF[item.key])} /> {item.label}
              </div>
            ))}
          </div>
        </div>

        <h3 className="dico-quadro-title" style={{ marginTop: 10 }}>
          Osservazioni
        </h3>
        <div className="dico-quadro-box">
          {rcee1.osservazioni?.trim() ? (
            <div style={{ whiteSpace: 'pre-wrap' }}>{rcee1.osservazioni}</div>
          ) : (
            <div className="rcee-write-lines">
              <div className="rcee-write-line" />
              <div className="rcee-write-line" />
              <div className="rcee-write-line" />
            </div>
          )}
        </div>

        <h3 className="dico-quadro-title" style={{ marginTop: 10 }}>
          Raccomandazioni (carenze non urgenti / interventi consigliati)
        </h3>
        <div className="dico-quadro-box">
          {rcee1.raccomandazioni?.trim() ? (
            <div style={{ whiteSpace: 'pre-wrap' }}>{rcee1.raccomandazioni}</div>
          ) : (
            <div className="rcee-write-lines">
              <div className="rcee-write-line" />
              <div className="rcee-write-line" />
            </div>
          )}
        </div>

        <h3 className="dico-quadro-title" style={{ marginTop: 10 }}>
          Prescrizioni (carenze gravi — messa fuori servizio e diffida d’uso)
        </h3>
        <div className="dico-quadro-box">
          {rcee1.prescrizioni?.trim() ? (
            <div style={{ whiteSpace: 'pre-wrap' }}>{rcee1.prescrizioni}</div>
          ) : (
            <div className="rcee-write-lines">
              <div className="rcee-write-line" />
              <div className="rcee-write-line" />
            </div>
          )}
        </div>

        {/* ESITO, BOLLINO LAZIO E FIRME */}
        <div className="dico-quadro-box" style={{ marginTop: 12 }}>
          <p style={{ margin: '0 0 8px', fontSize: '8.4pt' }}>
            Il tecnico dichiara, in riferimento ai punti A, B, C, D, E sopra menzionati, che
            l’apparecchio può essere messo in servizio ed usato normalmente ai fini dell’efficienza
            energetica senza compromettere la sicurezza delle persone, degli animali domestici e dei
            beni.
          </p>

          <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <strong>L’impianto può funzionare:</strong>{' '}
              <YesNoCheck value={rcee1.impianto_puo_funzionare} />
            </div>
            <div>
              <strong>Si raccomanda intervento manutentivo entro il:</strong>{' '}
              {rcee1.data_prossimo_controllo ? (
                <strong>{formatDate(rcee1.data_prossimo_controllo)}</strong>
              ) : (
                <span>____ / ____ / ________</span>
              )}
            </div>
          </div>

          <div
            className="dico-quadro-grid"
            style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid #cbd5e1' }}
          >
            <div>
              <strong>Data del presente controllo:</strong>{' '}
              {rcee1.data_controllo ? (
                <strong>{formatDate(rcee1.data_controllo)}</strong>
              ) : (
                <span>____ / ____ / ________</span>
              )}
            </div>
            <div>
              <strong>Orario arrivo / partenza:</strong>{' '}
              <BlankVal value={rcee1.ora_arrivo} width={38} /> /{' '}
              <BlankVal value={rcee1.ora_partenza} width={38} />
            </div>
            <div>
              <strong>Tecnico controllore:</strong>{' '}
              <BlankVal value={rcee1.tecnico_nome} width={110} />
            </div>
            <div>
              <strong>Bollino / Catasto Lazio:</strong>{' '}
              <BlankVal value={rcee1.codice_bollino} width={95} />
              {rcee1.importo_bollino ? ` (€ ${rcee1.importo_bollino})` : ''}
            </div>
          </div>

          <div className="dico-signatures" style={{ marginTop: 22 }}>
            <div className="dico-sign-box">
              <div>Firma leggibile del Tecnico</div>
              <div className="dico-sign-line">
                {rcee1.tecnico_nome || companyName} (timbro e firma)
              </div>
            </div>
            <div className="dico-sign-box">
              <div>Firma per presa visione del Responsabile dell’Impianto</div>
              <div className="dico-sign-line">{respSignLabel}</div>
            </div>
          </div>
        </div>

        <div className="dico-art8-box" style={{ marginTop: 10 }}>
          Il tecnico declina ogni responsabilità per sinistri a persone, animali o cose derivanti da
          manomissioni dell’impianto o dell’apparecchio da parte di terzi, ovvero da carenza di
          manutenzione successiva. Copia del presente rapporto deve essere conservata allegata al
          Libretto di Impianto e trasmessa al Catasto Impianti Termici della Regione Lazio secondo
          le cadenze previste dal R.R. n. 30/2020.
        </div>

        {renderPageFooter('Pag. 3 — Sezione F (Esito e Firme)')}
      </section>
    </div>
  );
}