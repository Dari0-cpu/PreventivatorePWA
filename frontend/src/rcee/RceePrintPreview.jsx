// frontend/src/rcee/RceePrintPreview.jsx
import React from 'react';
import { formatDate } from '../lib/format';
import {
  CHECKLIST_SEZ_F,
  CONTROLLI_SEZ_B,
  CONTROLLI_SEZ_D,
  QUALIFICHE_RESPONSABILE,
} from './rceeModel';
import logoUrl from '../assets/logo.png';

function Box({ checked }) {
  return (
    <span className={`dico-check-box ${checked ? 'is-checked' : ''}`}>
      {checked ? '✕' : ''}
    </span>
  );
}

/**
 * Stampa il valore inserito oppure uno spazio scrivibile (________) pronto per la penna.
 */
function BlankVal({ value, unit = '', width = 56 }) {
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

export function RceePrintPreview({ rcee, issuer }) {
  const ub = rcee.ubicazione || {};
  const resp = rcee.responsabile || {};
  const docChk = rcee.doc_check || {};
  const acqua = rcee.trattamento_acqua || {};
  const ctrlD = rcee.controlli_impianto || {};
  const chkF = rcee.checklist || {};
  const gruppi = Array.isArray(rcee.gruppi_frigo) ? rcee.gruppi_frigo : [];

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
        RCEE Tipo 2 — R.R. Lazio 30/2020 · <strong>{label}</strong>
      </span>
    </div>
  );

  return (
    <div className="dico-doc rcee-doc" id="documento-rcee">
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
          padding: 5px 7px !important;
          font-size: 8.3pt !important;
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
                RAPPORTO DI CONTROLLO DI EFFICIENZA ENERGETICA TIPO 2
              </div>
              <div className="dico-min-sub">
                <strong>GRUPPI FRIGO / POMPE DI CALORE</strong> — Allegato III (D.M. 10/02/2014 · R.R. Lazio n. 30/2020)
              </div>
            </div>
          </div>
          <div className="dico-min-badge">
            <div>Rapporto N° <strong>{rcee.rcee_number || '—'}</strong></div>
            <div>
              Libretto Rif.: <strong>{rcee.source_libretto_number || '____'}</strong>
            </div>
            <div>
              Cod. Catasto: <strong>{rcee.codice_catasto || '____________'}</strong>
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
              <strong>Scala / Piano / Interno:</strong> {subAddress || <BlankVal value="" width={70} />}
            </div>
            <div>
              <strong>Catasto:</strong> Fg. <BlankVal value={ub.foglio} width={28} /> · Part.{' '}
              <BlankVal value={ub.particella} width={34} /> · Sub.{' '}
              <BlankVal value={ub.subalterno} width={28} />
            </div>
            <div>
              <strong>Potenza frigorifera nom. tot.:</strong>{' '}
              <BlankVal value={rcee.potenza_frigo_tot_kw} unit="kW" width={40} />
            </div>
            <div>
              <strong>Potenza termica nom. tot.:</strong>{' '}
              <BlankVal value={rcee.potenza_termica_tot_kw} unit="kW" width={40} />
            </div>
            <div>
              <strong>Codice POD:</strong> <BlankVal value={ub.pod} width={95} />
            </div>
            <div>
              <strong>Tipo intervento:</strong>{' '}
              <span className="rcee-tri" style={{ gap: 6 }}>
                <span className="dico-check-item">
                  <Box checked={rcee.tipo_controllo === 'prima_messa_in_esercizio'} /> 1ª accensione
                </span>
                <span className="dico-check-item">
                  <Box checked={rcee.tipo_controllo === 'periodico'} /> Periodico
                </span>
              </span>
            </div>
          </div>

          <div style={{ marginTop: 7, paddingTop: 6, borderTop: '1px solid #cbd5e1' }}>
            <div className="dico-check-row" style={{ margin: '0 0 5px' }}>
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
                {resp.ragione_sociale ? <strong>{resp.ragione_sociale}</strong> : <BlankVal value="" width={115} />}
              </div>
              <div>
                <strong>C.F. / P.IVA:</strong>{' '}
                <BlankVal value={resp.p_iva || resp.codice_fiscale} width={95} />
              </div>
              <div>
                <strong>Telefono / PEC:</strong>{' '}
                <BlankVal value={[resp.telefono, resp.email].filter(Boolean).join(' · ')} width={105} />
              </div>
            </div>
          </div>

          <div style={{ marginTop: 7, paddingTop: 6, borderTop: '1px solid #cbd5e1' }}>
            <div className="dico-quadro-grid">
              <div>
                <strong>Impresa manutentrice / installatrice:</strong> <strong>{companyName}</strong>
              </div>
              <div>
                <strong>P.IVA / C.F.:</strong> {companyVat}
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <strong>Sede e recapiti:</strong> {companyAddr} · Tel. {companyPhone} · {companyEmail}
              </div>
            </div>
          </div>
        </div>

        {/* SEZIONE B */}
        <h3 className="dico-quadro-title" style={{ marginTop: 10 }}>
          B. DOCUMENTAZIONE TECNICA A CORREDO
        </h3>
        <table className="dico-mat-table rcee-measure-table">
          <tbody>
            {CONTROLLI_SEZ_B.map((item) => (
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
        <h3 className="dico-quadro-title" style={{ marginTop: 10 }}>
          C. TRATTAMENTO DELL’ACQUA
        </h3>
        <div className="dico-quadro-box">
          <div className="dico-quadro-grid">
            <div>
              <strong>Durezza totale acqua:</strong>{' '}
              <BlankVal value={acqua.durezza_f} unit="°f" width={45} />
            </div>
            <div>
              <strong>Trattamento in raffrescamento:</strong>{' '}
              <BlankVal value={acqua.trattamento_raffr} width={90} />
            </div>
            <div>
              <strong>Trattamento in riscaldamento:</strong>{' '}
              <BlankVal value={acqua.trattamento_risc} width={90} />
            </div>
            <div>
              <strong>Trattamento in ACS:</strong>{' '}
              <BlankVal value={acqua.trattamento_acs} width={90} />
            </div>
            {acqua.note_acqua ? (
              <div style={{ gridColumn: '1 / -1' }}>
                <strong>Note trattamento (da Libretto):</strong> {acqua.note_acqua}
              </div>
            ) : null}
          </div>
        </div>

        {/* SEZIONE D */}
        <h3 className="dico-quadro-title" style={{ marginTop: 10 }}>
          D. CONTROLLO DELL’IMPIANTO (compilare in sede di verifica)
        </h3>
        <table className="dico-mat-table rcee-measure-table">
          <tbody>
            {CONTROLLI_SEZ_D.map((item) => (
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

      {/* ==================== PAGINA 2+: SEZIONE E (GRUPPI FRIGO / MISURE IN CAMPO) ==================== */}
      <section className="dico-page dico-page-break">
        <div className="dico-sub-header">
          <div>
            <strong>E. CONTROLLO E VERIFICA ENERGETICA DEL GRUPPO FRIGO / POMPA DI CALORE</strong>
            <div className="dico-min-sub">
              Dati di targa da Libretto e rilievi strumentali in campo (gli spazi ________ si compilano in loco)
            </div>
          </div>
          <strong>Rapporto N° {rcee.rcee_number || '—'}</strong>
        </div>

        <div className="stack-sm" style={{ gap: 14 }}>
          {gruppi.map((g, idx) => (
            <div key={g.id} className="lib-machine-card" style={{ breakInside: 'avoid' }}>
              <div className="lib-machine-head">
                <strong>
                  Gruppo Frigo / PdC {g.sigla || `GF ${idx + 1}`} — {g.fabbricante || '—'}{' '}
                  {g.modello || ''}
                </strong>
                <span>
                  Matricola: {g.matricola || '—'} · Anno: {g.anno_fabbricazione || '—'}
                </span>
              </div>

              <table className="dico-mat-table rcee-measure-table">
                <tbody>
                  <tr>
                    <th style={{ width: '26%' }}>Tipologia ciclo</th>
                    <td style={{ width: '24%' }}>{g.tipologia_ciclo || '—'}</td>
                    <th style={{ width: '26%' }}>Fluido / Carica F-Gas</th>
                    <td style={{ width: '24%' }}>
                      <strong>{g.fluido_frigorigeno || '—'}</strong>
                      {g.carica_refrigerante_kg ? ` · ${g.carica_refrigerante_kg} kg` : ''}
                    </td>
                  </tr>
                  <tr>
                    <th>Pot. Frigo / Termica nom.</th>
                    <td>
                      {g.potenza_frigorifera_kw ? `${g.potenza_frigorifera_kw} kW` : '—'} /{' '}
                      {g.potenza_termica_kw ? `${g.potenza_termica_kw} kW` : '—'}
                    </td>
                    <th>Pot. Assorbita nom. (F/C)</th>
                    <td>
                      {g.potenza_assorbita_frigo_kw ? `${g.potenza_assorbita_frigo_kw} kW` : '—'} /{' '}
                      {g.potenza_assorbita_risc_kw ? `${g.potenza_assorbita_risc_kw} kW` : '—'}
                    </td>
                  </tr>
                  <tr>
                    <th>Modalità durante la prova</th>
                    <td colSpan={3}>
                      <span className="rcee-tri">
                        <span className="dico-check-item">
                          <Box checked={g.modalita_prova === 'raffrescamento'} /> Raffrescamento
                        </span>
                        <span className="dico-check-item">
                          <Box checked={g.modalita_prova === 'riscaldamento'} /> Riscaldamento
                        </span>
                      </span>
                      <span style={{ marginLeft: 18 }}>
                        <strong>Circuito n°:</strong>{' '}
                        <BlankVal value={g.circuito_controllato} width={28} /> /{' '}
                        {g.num_circuiti || '1'}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <th>Assenza perdite gas refrigerante</th>
                    <td>
                      <YesNoCheck value={g.assenza_perdite_gas} />
                    </td>
                    <th>Filtri / Scambiatori puliti</th>
                    <td>
                      <TriCheck value={g.filtri_puliti} />
                    </td>
                  </tr>
                  <tr>
                    <th>Surriscaldamento</th>
                    <td>
                      <BlankVal value={g.t_surriscaldamento} unit="K / °C" width={54} />
                    </td>
                    <th>Sottoraffreddamento</th>
                    <td>
                      <BlankVal value={g.t_sottoraffreddamento} unit="K / °C" width={54} />
                    </td>
                  </tr>
                  <tr>
                    <th>Temperatura condensazione</th>
                    <td>
                      <BlankVal value={g.t_condensazione} unit="°C" width={54} />
                    </td>
                    <th>Temperatura evaporazione</th>
                    <td>
                      <BlankVal value={g.t_evaporazione} unit="°C" width={54} />
                    </td>
                  </tr>
                  <tr>
                    <th>T ingresso lato esterno</th>
                    <td>
                      <BlankVal value={g.t_ing_esterno} unit="°C" width={54} />
                    </td>
                    <th>T uscita lato esterno</th>
                    <td>
                      <BlankVal value={g.t_usc_esterno} unit="°C" width={54} />
                    </td>
                  </tr>
                  <tr>
                    <th>T ingresso lato utenze</th>
                    <td>
                      <BlankVal value={g.t_ing_utenze} unit="°C" width={54} />
                    </td>
                    <th>T uscita lato utenze</th>
                    <td>
                      <BlankVal value={g.t_usc_utenze} unit="°C" width={54} />
                    </td>
                  </tr>
                  <tr>
                    <th>Potenza elettrica assorbita mis.</th>
                    <td>
                      <BlankVal value={g.potenza_assorbita_misurata_kw} unit="kW" width={54} />
                    </td>
                    <th>Corrente assorbita mis.</th>
                    <td>
                      <BlankVal value={g.corrente_misurata_a} unit="A" width={54} />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ))}
        </div>

        {renderPageFooter('Pag. 2 — Sezione E (Rilievi Strumentali)')}
      </section>

      {/* ==================== PAGINA 3: SEZIONE F — CHECK-LIST, ESITO E FIRME ==================== */}
      <section className="dico-page dico-page-break">
        <div className="dico-sub-header">
          <div>
            <strong>F. CHECK-LIST MIGLIORAMENTO ENERGETICO, ESITO E FIRME</strong>
            <div className="dico-min-sub">
              Rapporto di Controllo di Efficienza Energetica Tipo 2 — Regione Lazio R.R. 30/2020
            </div>
          </div>
          <strong>Rapporto N° {rcee.rcee_number || '—'}</strong>
        </div>

        <h3 className="dico-quadro-title">
          Check-list possibili interventi di miglioramento dell’efficienza energetica
        </h3>
        <div className="dico-quadro-box">
          <div className="stack-sm" style={{ gap: 5 }}>
            {CHECKLIST_SEZ_F.map((item) => (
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
          {rcee.osservazioni?.trim() ? (
            <div style={{ whiteSpace: 'pre-wrap' }}>{rcee.osservazioni}</div>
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
          {rcee.raccomandazioni?.trim() ? (
            <div style={{ whiteSpace: 'pre-wrap' }}>{rcee.raccomandazioni}</div>
          ) : (
            <div className="rcee-write-lines">
              <div className="rcee-write-line" />
              <div className="rcee-write-line" />
            </div>
          )}
        </div>

        <h3 className="dico-quadro-title" style={{ marginTop: 10 }}>
          Prescrizioni (carenze gravi / messa fuori servizio)
        </h3>
        <div className="dico-quadro-box">
          {rcee.prescrizioni?.trim() ? (
            <div style={{ whiteSpace: 'pre-wrap' }}>{rcee.prescrizioni}</div>
          ) : (
            <div className="rcee-write-lines">
              <div className="rcee-write-line" />
              <div className="rcee-write-line" />
            </div>
          )}
        </div>

        {/* DICHIARAZIONE ESITO */}
        <div className="dico-quadro-box" style={{ marginTop: 12 }}>
          <p style={{ margin: '0 0 8px', fontSize: '8.5pt' }}>
            Il tecnico dichiara, in riferimento ai punti A, B, C, D, E sopra menzionati, che
            l’apparecchio può essere messo in servizio ed usato normalmente ai fini dell’efficienza
            energetica senza compromettere la sicurezza delle persone, degli animali e dei beni.
          </p>
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <strong>L’impianto può funzionare:</strong>{' '}
              <YesNoCheck value={rcee.impianto_puo_funzionare} />
            </div>
            <div>
              <strong>Prossimo controllo / manutenzione entro:</strong>{' '}
              {rcee.data_prossimo_controllo ? (
                <strong>{formatDate(rcee.data_prossimo_controllo)}</strong>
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
              {rcee.data_controllo ? (
                <strong>{formatDate(rcee.data_controllo)}</strong>
              ) : (
                <span>____ / ____ / ________</span>
              )}
            </div>
            <div>
              <strong>Orario arrivo / partenza:</strong>{' '}
              <BlankVal value={rcee.ora_arrivo} width={38} /> /{' '}
              <BlankVal value={rcee.ora_partenza} width={38} />
            </div>
            <div>
              <strong>Tecnico controllore:</strong>{' '}
              <BlankVal value={rcee.tecnico_nome} width={110} />
            </div>
            <div>
              <strong>Certificato / Patentino F-Gas:</strong>{' '}
              <BlankVal value={rcee.patentino_fgas} width={95} />
            </div>
          </div>

          <div className="dico-signatures" style={{ marginTop: 22 }}>
            <div className="dico-sign-box">
              <div>Firma leggibile del Tecnico</div>
              <div className="dico-sign-line">
                {rcee.tecnico_nome || companyName} (timbro e firma)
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
          Libretto di Impianto e trasmessa al catasto regionale secondo la normativa vigente.
        </div>

        {renderPageFooter('Pag. 3 — Sezione F (Esito e Firme)')}
      </section>
    </div>
  );
}