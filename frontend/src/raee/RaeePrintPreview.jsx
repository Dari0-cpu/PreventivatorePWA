// frontend/src/raee/RaeePrintPreview.jsx
import React from 'react';
import { formatDate } from '../lib/format';
import {
  FASI_TRASPORTO_RAEE,
  computeArchiveDepositSummary,
  computeRaeeTotals,
  getRaeeDestinationLocation,
  getRaeeOriginLocation,
} from './raeeModel';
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
      <span className="raee-val-wrap">
        <span className="raee-blank" style={{ minWidth: width }}>
          &nbsp;
        </span>
        {unit ? <span className="raee-unit">{unit}</span> : null}
      </span>
    );
  }
  return (
    <span className="raee-val-wrap">
      <strong>{clean}</strong>
      {unit ? <span className="raee-unit">{unit}</span> : null}
    </span>
  );
}

export function RaeePrintPreview({ raee, raees = [], printMode = 'ddt', issuer }) {
  const companyName = issuer?.name || 'CRI.MA. IMPIANTI S.R.L.';
  const companyVat = issuer?.vat || '17953441007';
  const companyAddr = issuer?.address || 'Via Gabrio Casati 15, 00012 Guidonia Montecelio (RM)';
  const companyPhone = issuer?.phone || '+39 348 3352372';
  const companyEmail = issuer?.email || 'info.crimaimpianti@gmail.com';

  const cli = raee?.cliente || {};
  const dest = raee?.destinatario || {};
  const tr = raee?.trasporto || {};
  const ren = raee?.rentri || {};
  const items = Array.isArray(raee?.items) ? raee.items : [];
  const totals = computeRaeeTotals(raee);
  const originLocation = getRaeeOriginLocation(raee);
  const destLocation = getRaeeDestinationLocation(raee);

  const archiveSummary = computeArchiveDepositSummary(raees);
  const sortedForLedger = [...(raees || [])].sort((a, b) =>
    String(a.date || '').localeCompare(String(b.date || '')),
  );

  const renderFooter = (label) => (
    <div className="dico-page-footer">
      <span>
        {companyName} · P.IVA {companyVat} · CdC RAEE D6: {raee?.codice_cdc_d6 || '—'}
      </span>
      <span>
        <strong>{label}</strong> · Conservare per 3 anni
      </span>
    </div>
  );

  return (
    <div className="dico-doc raee-doc" id="documento-raee">
      <style>{`
        .raee-blank {
          display: inline-block;
          border-bottom: 1px solid #334155;
          line-height: 1.1;
          vertical-align: baseline;
          margin: 0 2px;
        }
        .raee-val-wrap {
          white-space: nowrap;
        }
        .raee-unit {
          font-size: 7.7pt;
          color: #475569;
          margin-left: 2px;
        }
        .raee-doc .dico-quadro-box {
          padding: 7px 10px;
          font-size: 8.1pt;
        }
        .raee-doc .dico-quadro-title {
          margin-top: 8px;
          margin-bottom: 3px;
          font-size: 8.4pt;
        }
        .raee-doc .dico-mat-table th,
        .raee-doc .dico-mat-table td {
          padding: 4.5px 6px;
          font-size: 7.9pt;
        }
        .raee-regime-banner {
          margin-top: 7px;
          padding: 6px 10px;
          border-radius: 5px;
          font-size: 8pt;
          border: 1px solid #86efac;
          background: #f0fdf4;
          color: #14532d;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
        }
        .raee-regime-banner.is-rentri {
          border-color: #fde68a;
          background: #fffbeb;
          color: #92400e;
        }
        .raee-write-line {
          border-bottom: 1px dotted #64748b;
          height: 13px;
          margin-top: 5px;
        }
        .raee-kpi-row {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 8px;
          margin: 8px 0;
        }
        .raee-kpi-box {
          border: 1px solid #cbd5e1;
          border-radius: 5px;
          padding: 6px 8px;
          background: #f8fafc;
          font-size: 8pt;
        }
        .raee-kpi-box strong {
          display: block;
          font-size: 10.5pt;
          color: #0f172a;
        }
        @page {
          size: A4 portrait;
          margin: 10mm 10mm;
        }
      `}</style>

      {/* ==================== MODALITÀ A: DDT RAEE (1 PAGINA A4) ==================== */}
      {printMode !== 'schedario' ? (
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
                <div className="dico-min-company">
                  DOCUMENTO DI TRASPORTO RAEE (DDT “1 CONTRO 1”)
                </div>
                <div className="dico-min-sub">
                  Art. 11, c. 8 D.Lgs. 49/2014 (agg. L. 166/2024 e L. 147/2025) · Modello conforme
                  ex Allegato II D.M. 65/2010
                </div>
                <div className="dico-min-sub">
                  {companyName} · {companyAddr} · P.IVA {companyVat} · {companyPhone}
                </div>
              </div>
            </div>

            <div className="dico-min-badge">
              <div>
                DDT RAEE N° <strong>{raee?.ddt_number || '—'}</strong>
              </div>
              <div>
                Data: <strong>{formatDate(raee?.date) || '____/____/________'}</strong>
              </div>
              <div>
                Ora partenza: <BlankVal value={raee?.ora_inizio_trasporto} width={38} />
              </div>
            </div>
          </div>

          {/* FASCIA REGIME NORMATIVO */}
          <div
            className={`raee-regime-banner ${
              raee?.regime === 'ordinario_rentri' ? 'is-rentri' : ''
            }`}
          >
            <span>
              {raee?.regime === 'ordinario_rentri' ? (
                <>
                  <strong>REGIME ORDINARIO RENTRI (D.M. 59/2023):</strong> abbinare obbligatoriamente
                  a Formulario Digitale <strong>xFIR</strong>.
                </>
              ) : (
                <>
                  <strong>REGIME SEMPLIFICATO “1 CONTRO 1” (Art. 11 D.Lgs. 49/2014):</strong>{' '}
                  sostituisce il FIR · Esonero RENTRI e MUD.
                </>
              )}
            </span>
            <span>
              Origine:{' '}
              <strong>
                {raee?.origine === 'professionale' ? 'RAEE PROFESSIONALE' : 'RAEE DOMESTICO'}
              </strong>
            </span>
          </div>

          {/* 1. TRATTA, INSTALLATORE / DISTRIBUTORE E CREDENZIALI CDC RAEE */}
          <h3 className="dico-quadro-title">
            1. Installatore / Distributore, Fase di Trasporto e Iscrizione CdC RAEE
          </h3>
          <div className="dico-quadro-box">
            <div className="dico-check-row" style={{ margin: '0 0 6px' }}>
              <strong>Tratta trasporto:</strong>
              {FASI_TRASPORTO_RAEE.map((f) => (
                <span key={f.id} className="dico-check-item">
                  <Box checked={raee?.fase_trasporto === f.id} /> {f.short}
                </span>
              ))}
            </div>
            <div className="dico-quadro-grid">
              <div>
                <strong>Impresa installatrice / distributore:</strong> <strong>{companyName}</strong>
              </div>
              <div>
                <strong>Codice Iscrizione CdC RAEE (D6):</strong>{' '}
                <BlankVal value={raee?.codice_cdc_d6} width={95} />
              </div>
              <div>
                <strong>Rif. documento fornitura nuovo AEE:</strong>{' '}
                <BlankVal value={raee?.rif_fattura_nuovo} width={95} />
              </div>
              <div>
                <strong>Rif. interni:</strong>{' '}
                {[
                  raee?.source_libretto_number ? `Libretto N° ${raee.source_libretto_number}` : '',
                  raee?.source_intervento_number ? `Rapporto N° ${raee.source_intervento_number}` : '',
                  raee?.rif_scheda_fgas ? `Scheda F-Gas N° ${raee.rif_scheda_fgas}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </div>
            </div>
          </div>

          {/* 2. LUOGO DI PRODUZIONE (ORIGINE) E LUOGO DI DESTINAZIONE */}
          <h3 className="dico-quadro-title">
            2. Luogo di Produzione / Ritiro (Origine) e Luogo di Destinazione
          </h3>
          <div className="dico-quadro-box">
            <div className="dico-quadro-grid">
              <div>
                <strong>Mittente / Detentore (Cliente):</strong>{' '}
                <BlankVal value={cli.nome} width={125} />
              </div>
              <div>
                <strong>C.F. / P.IVA / Tel.:</strong>{' '}
                <BlankVal value={[cli.p_iva_cf, cli.telefono].filter(Boolean).join(' · ')} width={115} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <strong>Luogo di produzione / carico del rifiuto:</strong>{' '}
                <BlankVal value={originLocation} width={220} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <strong>Luogo di destinazione:</strong> <BlankVal value={destLocation} width={220} />
                {raee?.fase_trasporto !== 'cliente_to_d6' && dest.autorizzazione
                  ? ` (Aut. ${dest.autorizzazione})`
                  : ''}
              </div>
            </div>
          </div>

          {/* 3. ELENCO APPARECCHIATURE RAEE RITIRATE */}
          <h3 className="dico-quadro-title">
            3. Tipologia di Materiale, Codici EER e Quantitativi RAEE
          </h3>
          <table className="dico-mat-table">
            <thead>
              <tr>
                <th style={{ width: '7%' }}>Ragg.</th>
                <th style={{ width: '13%' }}>Codice EER</th>
                <th style={{ width: '34%' }}>Descrizione Apparecchiatura RAEE</th>
                <th style={{ width: '21%' }}>Marca / Modello / S/N</th>
                <th style={{ width: '8%', textAlign: 'center' }}>Pezzi</th>
                <th style={{ width: '10%', textAlign: 'right' }}>Peso (kg)</th>
                <th style={{ width: '7%', textAlign: 'center' }}>Int.</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id}>
                  <td>
                    <strong>{it.raggruppamento}</strong>
                  </td>
                  <td>
                    <strong>{it.codice_eer}</strong>
                    {it.caratteristica_hp ? (
                      <div style={{ fontSize: '6.8pt', color: '#991b1b' }}>{it.caratteristica_hp}</div>
                    ) : null}
                  </td>
                  <td>
                    {it.descrizione || <span className="raee-blank" style={{ minWidth: 110 }}>&nbsp;</span>}
                    {it.apparecchio_nuovo_rif ? (
                      <div style={{ fontSize: '7pt', color: '#475569' }}>
                        In sost. con: {it.apparecchio_nuovo_rif}
                      </div>
                    ) : null}
                  </td>
                  <td>
                    {[it.marca_modello, it.matricola ? `S/N ${it.matricola}` : '']
                      .filter(Boolean)
                      .join(' · ') || '—'}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <BlankVal value={it.quantita} width={22} />
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <BlankVal value={it.peso_kg} width={30} />
                  </td>
                  <td style={{ textAlign: 'center' }}>{it.integro ? 'Sì' : 'No'}</td>
                </tr>
              ))}
              <tr style={{ background: '#f8fafc', fontWeight: 700 }}>
                <td colSpan={4} style={{ textAlign: 'right' }}>
                  TOTALE CARICO RAEE
                </td>
                <td style={{ textAlign: 'center' }}>{totals.totalQty || '—'}</td>
                <td style={{ textAlign: 'right' }}>
                  {totals.totalKg > 0 ? `${totals.totalKg} kg` : '____ kg'}
                </td>
                <td />
              </tr>
            </tbody>
          </table>

          {/* 4. DATI TRASPORTO + EVENTUALE SEZIONE RENTRI */}
          <h3 className="dico-quadro-title">
            4. Estremi del Trasporto{raee?.regime === 'ordinario_rentri' ? ' e Riferimenti RENTRI' : ''}
          </h3>
          <div className="dico-quadro-box">
            <div className="dico-quadro-grid">
              <div>
                <strong>Trasporto eseguito da:</strong>{' '}
                {tr.eseguito_da === 'terzi'
                  ? tr.trasportatore_terzo || 'Trasportatore terzo incaricato'
                  : `${companyName} (mezzo proprio)`}
              </div>
              <div>
                <strong>Targa automezzo:</strong> <BlankVal value={tr.targa_automezzo} width={72} />
              </div>
              <div>
                <strong>Conducente:</strong> <BlankVal value={tr.conducente} width={110} />
              </div>
              <div>
                <strong>Data conferimento finale:</strong>{' '}
                {raee?.data_conferimento_finale ? (
                  <strong>{formatDate(raee.data_conferimento_finale)}</strong>
                ) : (
                  <span>____ / ____ / ________</span>
                )}
              </div>
            </div>

            {raee?.regime === 'ordinario_rentri' ? (
              <div
                className="dico-quadro-grid"
                style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed #cbd5e1' }}
              >
                <div>
                  <strong>Codice Iscrizione RENTRI:</strong>{' '}
                  <BlankVal value={raee?.codice_rentri} width={90} />
                </div>
                <div>
                  <strong>Numero xFIR Digitale:</strong>{' '}
                  <BlankVal value={ren.numero_xfir} width={95} />
                </div>
                <div>
                  <strong>N° Reg. Cronologico RENTRI:</strong>{' '}
                  <BlankVal value={ren.numero_registro_cronologico} width={85} />
                </div>
                <div>
                  <strong>4ª Copia / Esito chiusura:</strong>{' '}
                  <span className="dico-check-item">
                    <Box checked={Boolean(ren.quarta_copia_ricevuta)} /> Ricevuta
                    {ren.data_quarta_copia ? ` il ${formatDate(ren.data_quarta_copia)}` : ''}
                  </span>
                </div>
              </div>
            ) : null}

            <div style={{ marginTop: 6 }}>
              <strong>Note / Stato di integrità / F-Gas:</strong>{' '}
              {raee?.note?.trim() ? (
                <span>{raee.note}</span>
              ) : (
                <span className="raee-blank" style={{ minWidth: 260 }}>
                  &nbsp;
                </span>
              )}
            </div>
          </div>

          {/* 5. FIRME (MITTENTE / TRASPORTATORE / DESTINATARIO) */}
          <div className="dico-quadro-box" style={{ marginTop: 9, breakInside: 'avoid' }}>
            <div className="dico-signatures" style={{ marginTop: 6 }}>
              <div className="dico-sign-box">
                <div>Firma Cliente / Produttore (presa consegna)</div>
                <div className="dico-sign-line">{cli.nome || 'Firma leggibile'}</div>
              </div>
              <div className="dico-sign-box">
                <div>Firma Installatore / Conducente</div>
                <div className="dico-sign-line">
                  {tr.conducente || companyName} (timbro e firma)
                </div>
              </div>
              <div className="dico-sign-box">
                <div>Timbro e Firma Accettazione CdR / Impianto</div>
                <div className="dico-sign-line">Data, ora arrivo e peso verificato</div>
              </div>
            </div>
          </div>

          <div className="dico-art8-box" style={{ marginTop: 7 }}>
            <strong>Note normative (D.Lgs. 49/2014 art. 11 · L. 166/2024 · L. 147/2025):</strong>{' '}
            Il ritiro “1 contro 1” in modalità semplificata richiede la registrazione del luogo di
            deposito preliminare sul portale <strong>CdC RAEE (D6)</strong>. I RAEE stoccati nel
            deposito preliminare devono essere avviati a CdR/impianto ogni <strong>3 mesi</strong> o
            al raggiungimento di <strong>3.500 kg</strong> per raggruppamento (e comunque entro{' '}
            <strong>1 anno</strong>). I RAEE professionali non possono essere conferiti ai CdR
            comunali. Per i RAEE R1 con recupero di gas fluorurati effettuare comunicazione alla
            Banca Dati F-Gas entro 30 giorni.
          </div>

          {renderFooter(`DDT RAEE N° ${raee?.ddt_number || '—'}`)}
        </section>
      ) : (
        /* ==================== MODALITÀ B: SCHEDARIO CARICO / SCARICO COMPLETO ==================== */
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
                  SCHEDARIO DI CARICO E SCARICO RAEE &amp; RENDICONTAZIONE CdC RAEE
                </div>
                <div className="dico-min-sub">
                  Registro interno tracciabilità ritiri “1 contro 1” (ex All. I D.M. 65/2010 · Art. 11
                  D.Lgs. 49/2014) e pratiche RENTRI
                </div>
                <div className="dico-min-sub">
                  {companyName} · P.IVA {companyVat} · Deposito D6:{' '}
                  {raee?.deposito_d6_indirizzo || companyAddr}
                </div>
              </div>
            </div>
            <div className="dico-min-badge">
              <div>
                Anno: <strong>{archiveSummary.currentYear}</strong>
              </div>
              <div>
                Cod. D6: <strong>{raee?.codice_cdc_d6 || '—'}</strong>
              </div>
              <div>
                Pratiche: <strong>{sortedForLedger.length}</strong>
              </div>
            </div>
          </div>

          {/* RIEPILOGO KG ANNUALE & GIACENZA D6 */}
          <div className="raee-kpi-row">
            <div className="raee-kpi-box">
              <span>R1 (Clima/PdC) anno {archiveSummary.currentYear}</span>
              <strong>{archiveSummary.yearTotals.R1} kg</strong>
              <span>In deposito D6: {archiveSummary.inDeposit.R1} / 3.500 kg</span>
            </div>
            <div className="raee-kpi-box">
              <span>R2 (Grandi Bianchi) anno</span>
              <strong>{archiveSummary.yearTotals.R2} kg</strong>
              <span>In deposito D6: {archiveSummary.inDeposit.R2} / 3.500 kg</span>
            </div>
            <div className="raee-kpi-box">
              <span>R4 (Caldaie/PED) anno</span>
              <strong>{archiveSummary.yearTotals.R4} kg</strong>
              <span>In deposito D6: {archiveSummary.inDeposit.R4} / 3.500 kg</span>
            </div>
            <div className="raee-kpi-box">
              <span>Totale {archiveSummary.currentYear}</span>
              <strong>
                {archiveSummary.yearTotals.totalKg} kg ({archiveSummary.yearTotals.totalPieces} pz)
              </strong>
              <span>Pratiche aperte in D6: {archiveSummary.inDeposit.count}</span>
            </div>
          </div>

          <h3 className="dico-quadro-title">Registro Cronologico Movimenti RAEE</h3>
          <table className="dico-mat-table">
            <thead>
              <tr>
                <th style={{ width: '7%' }}>N° DDT</th>
                <th style={{ width: '10%' }}>Data Ritiro</th>
                <th style={{ width: '21%' }}>Cliente / Luogo Produzione</th>
                <th style={{ width: '11%' }}>Ragg. / EER</th>
                <th style={{ width: '23%' }}>Apparecchiature</th>
                <th style={{ width: '8%', textAlign: 'right' }}>Kg / Pz</th>
                <th style={{ width: '20%' }}>Stato / Scarico / xFIR</th>
              </tr>
            </thead>
            <tbody>
              {sortedForLedger.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 14 }}>
                    Nessun movimento RAEE registrato.
                  </td>
                </tr>
              ) : (
                sortedForLedger.map((r) => {
                  const t = computeRaeeTotals(r);
                  const groupsStr = Array.from(
                    new Set((r.items || []).map((i) => `${i.raggruppamento} (${i.codice_eer})`)),
                  ).join(', ');
                  const descStr = (r.items || [])
                    .map((i) => i.descrizione || i.marca_modello || 'RAEE')
                    .join('; ');
                  return (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.ddt_number || '—'}</strong>
                      </td>
                      <td>{formatDate(r.date) || '—'}</td>
                      <td>
                        <strong>{r.cliente?.nome || '—'}</strong>
                        <div style={{ fontSize: '7pt', color: '#475569' }}>
                          {r.origine === 'professionale' ? 'Prof.' : 'Dom.'} ·{' '}
                          {r.luogo_ritiro?.comune || r.cliente?.comune || ''}
                        </div>
                      </td>
                      <td>{groupsStr || '—'}</td>
                      <td>{descStr}</td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <strong>{t.totalKg} kg</strong>
                        <div style={{ fontSize: '7pt', color: '#475569' }}>{t.totalQty} pz</div>
                      </td>
                      <td>
                        {r.regime === 'ordinario_rentri' ? (
                          <>
                            <strong>RENTRI</strong> {r.rentri?.numero_xfir || 'xFIR da emettere'}
                            <div style={{ fontSize: '7pt', color: '#475569' }}>
                              {r.rentri?.quarta_copia_ricevuta ? '4ª copia ricevuta ✓' : 'In attesa 4ª copia'}
                            </div>
                          </>
                        ) : r.stato === 'conferito' || r.data_conferimento_finale ? (
                          <>
                            <strong>Conferito ✓</strong>{' '}
                            {r.data_conferimento_finale ? formatDate(r.data_conferimento_finale) : ''}
                            <div style={{ fontSize: '7pt', color: '#475569' }}>
                              {r.destinatario?.nome || 'CdR / Impianto'}
                            </div>
                          </>
                        ) : (
                          <strong>In Deposito D6</strong>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          <div className="dico-quadro-box" style={{ marginTop: 10 }}>
            <div className="dico-quadro-grid">
              <div>
                <strong>Sede / Email:</strong> {companyAddr} · {companyEmail}
              </div>
              <div>
                <strong>Data stampa registro:</strong> {formatDate(new Date().toISOString().slice(0, 10))}
              </div>
            </div>
          </div>

          {renderFooter('Schedario Carico/Scarico RAEE')}
        </section>
      )}
    </div>
  );
}