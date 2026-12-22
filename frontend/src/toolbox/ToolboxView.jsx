// frontend/src/toolbox/ToolboxView.jsx
import React, { useMemo, useState } from 'react';
import { GWP_FGAS_MAP, computeLeakCheckRule } from '../modules/fgas/model';

const TOOL_TABS = [
  { id: 'btu', label: '1. BTU/h ↔ kW' },
  { id: 'split', label: '2. Stima Split (m³)' },
  { id: 'vaso', label: '3. Vaso Espansione' },
  { id: 'fgas', label: '4. Calcolatore F-Gas' },
];

const BTU_PER_KW = 3412.14;
const SPLIT_SIZES_BTU = [7000, 9000, 12000, 15000, 18000, 21000, 24000, 30000, 36000];
const VESSEL_SIZES_RISC = [8, 12, 18, 24, 35, 50, 80, 100, 150, 200, 250, 300, 500];
const VESSEL_SIZES_ACS = [2, 5, 8, 12, 18, 24, 35, 50, 80, 100];

const EXPANSION_COEFFS_RISC = [
  { temp: '60', label: '60 °C (bassa temp. / radiatori sovradim.)', e: 0.0169 },
  { temp: '70', label: '70 °C (caldaia condensazione standard)', e: 0.0227 },
  { temp: '80', label: '80 °C (alta temperatura radiatori)', e: 0.029 },
  { temp: '85', label: '85 °C (impianto tradizionale)', e: 0.0324 },
  { temp: '90', label: '90 °C (limite sicurezza)', e: 0.0359 },
];

const EXPANSION_COEFFS_ACS = [
  { temp: '55', label: '55 °C (PdC ACS / bollitore standard)', e: 0.0145 },
  { temp: '60', label: '60 °C (standard antilegionella)', e: 0.0171 },
  { temp: '65', label: '65 °C', e: 0.02 },
  { temp: '70', label: '70 °C (accumulo alta temp.)', e: 0.0227 },
];

function num(v) {
  const n = Number.parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

function fmt(n, dec = 2) {
  return Number(n || 0).toFixed(dec).replace('.', ',');
}

function nextCommercialSize(minVal, sizes) {
  if (!minVal || minVal <= 0) return sizes[0];
  return sizes.find((s) => s >= minVal) || sizes[sizes.length - 1];
}

export function ToolboxView() {
  const [activeTab, setActiveTab] = useState('btu');

  // --- 1. Convertitore BTU <-> kW ---
  const [kwInput, setKwInput] = useState('3.52');
  const [btuInput, setBtuInput] = useState('12000');

  const handleKwChange = (val) => {
    setKwInput(val);
    const n = num(val);
    setBtuInput(n > 0 ? String(Math.round(n * BTU_PER_KW)) : '');
  };

  const handleBtuChange = (val) => {
    setBtuInput(val);
    const n = num(val);
    setKwInput(n > 0 ? (n / BTU_PER_KW).toFixed(2) : '');
  };

  // --- 2. Stima potenza Split ---
  const [mq, setMq] = useState('25');
  const [altezza, setAltezza] = useState('2.7');
  const [isolamento, setIsolamento] = useState('35'); // W/m3
  const [esposizione, setEsposizione] = useState('1.08');
  const [piano, setPiano] = useState('1.00');
  const [persone, setPersone] = useState('2');
  const [vetrateGrandi, setVetrateGrandi] = useState(false);

  const splitResult = useMemo(() => {
    const vol = num(mq) * num(altezza);
    if (vol <= 0) return null;
    const baseW = vol * num(isolamento);
    const extraPeopleW = Math.max(0, (parseInt(persone, 10) || 0) - 2) * 120;
    const glassMult = vetrateGrandi ? 1.1 : 1.0;
    const totalW = (baseW * num(esposizione) * num(piano) + extraPeopleW) * glassMult;
    const kw = totalW / 1000;
    const btu = kw * BTU_PER_KW;
    const taglia = nextCommercialSize(btu * 0.96, SPLIT_SIZES_BTU);
    return {
      vol,
      totalW,
      kw,
      btu,
      taglia,
      tagliaKw: taglia / BTU_PER_KW,
    };
  }, [mq, altezza, isolamento, esposizione, piano, persone, vetrateGrandi]);

  // --- 3. Vaso di Espansione ---
  const [vasoMode, setVasoMode] = useState('risc'); // 'risc' | 'acs'
  const [volumeAcqua, setVolumeAcqua] = useState('120');
  const [tempRisc, setTempRisc] = useState('80');
  const [p0Risc, setP0Risc] = useState('1.2');
  const [pValvRisc, setPValvRisc] = useState('3.0');
  const [kwStimaImpianto, setKwStimaImpianto] = useState('24');

  const [volumeBollitore, setVolumeBollitore] = useState('200');
  const [tempAcs, setTempAcs] = useState('60');
  const [p0Acs, setP0Acs] = useState('3.0');
  const [pValvAcs, setPValvAcs] = useState('6.0');

  const vasoResult = useMemo(() => {
    if (vasoMode === 'risc') {
      const Va = num(volumeAcqua);
      const p0 = num(p0Risc);
      const pValv = num(pValvRisc);
      const coeffObj =
        EXPANSION_COEFFS_RISC.find((c) => c.temp === tempRisc) || EXPANSION_COEFFS_RISC[2];
      const pMaxEff = pValv - 0.3; // margine sicurezza valvola UNI EN 12828
      if (Va <= 0 || pMaxEff <= p0) {
        return {
          error:
            'Verifica i dati: la pressione della valvola di sicurezza deve superare la precarica di almeno 0,5 bar.',
        };
      }
      const p0Abs = p0 + 1;
      const pMaxAbs = pMaxEff + 1;
      const Ve = Va * coeffObj.e;
      const rendimento = 1 - p0Abs / pMaxAbs;
      const vMin = (Ve / rendimento) * 1.1; // +10% margine riserva idrica
      const taglia = nextCommercialSize(vMin, VESSEL_SIZES_RISC);
      return {
        Ve,
        e: coeffObj.e,
        rendimento,
        vMin,
        taglia,
        pMaxEff,
      };
    }

    // Sanitario ACS
    const Vb = num(volumeBollitore);
    const p0 = num(p0Acs);
    const pValv = num(pValvAcs);
    const coeffObj =
      EXPANSION_COEFFS_ACS.find((c) => c.temp === tempAcs) || EXPANSION_COEFFS_ACS[1];
    const pMaxEff = pValv - 0.5;
    if (Vb <= 0 || pMaxEff <= p0) {
      return {
        error:
          'Verifica i dati: la valvola di sicurezza ACS deve superare la pressione di rete di almeno 0,6 bar.',
      };
    }
    const p0Abs = p0 + 1;
    const pMaxAbs = pMaxEff + 1;
    const Ve = Vb * coeffObj.e;
    const rendimento = 1 - p0Abs / pMaxAbs;
    const vMin = Ve / rendimento;
    const taglia = nextCommercialSize(vMin, VESSEL_SIZES_ACS);
    return {
      Ve,
      e: coeffObj.e,
      rendimento,
      vMin,
      taglia,
      pMaxEff,
    };
  }, [vasoMode, volumeAcqua, tempRisc, p0Risc, pValvRisc, volumeBollitore, tempAcs, p0Acs, pValvAcs]);

  // --- 4. Calcolatore F-Gas + Carica Extra Tubazioni ---
  const [fgasGas, setFgasGas] = useState('R32');
  const [fgasKg, setFgasKg] = useState('1.45');
  const [fgasErmetica, setFgasErmetica] = useState(false);
  const [fgasLeakDet, setFgasLeakDet] = useState(false);

  const [lenPrecarica, setLenPrecarica] = useState('7.5');
  const [lenReale, setLenReale] = useState('15');
  const [grammiMetro, setGrammiMetro] = useState('20');

  const fgasCalc = useMemo(() => {
    const gwp = GWP_FGAS_MAP[fgasGas] || 0;
    const baseKg = num(fgasKg);
    const extraMeters = Math.max(0, num(lenReale) - num(lenPrecarica));
    const extraGrams = Math.round(extraMeters * num(grammiMetro));
    const extraKg = extraGrams / 1000;
    const totalKg = baseKg + extraKg;
    const tco2Base = (baseKg * gwp) / 1000;
    const tco2Total = (totalKg * gwp) / 1000;
    const rule = computeLeakCheckRule(tco2Total, fgasErmetica, fgasLeakDet);
    return {
      gwp,
      baseKg,
      extraMeters,
      extraGrams,
      extraKg,
      totalKg,
      tco2Base,
      tco2Total,
      rule,
    };
  }, [fgasGas, fgasKg, fgasErmetica, fgasLeakDet, lenPrecarica, lenReale, grammiMetro]);

  return (
    <div className="dico-workspace">
      <div className="panel dico-header-bar">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div>
            <div className="eyebrow">Utility 100% Offline · Nessun salvataggio richiesto</div>
            <h2 className="panel-title" style={{ margin: 0 }}>
              Toolbox &amp; Dimensionamento Rapido da Cantiere
            </h2>
          </div>
          <span className="status-pill">Calcolo istantaneo</span>
        </div>

        <div className="dico-tabs">
          {TOOL_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`dico-tab ${activeTab === t.id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* ==================== 1. CONVERTITORE BTU <-> kW ==================== */}
      {activeTab === 'btu' ? (
        <div className="panel">
          <div className="panel-head">
            <div>
              <div className="eyebrow">Conversione Potenza Frigorifera / Termica</div>
              <h2 className="panel-title">Convertitore Bidirezionale BTU/h ↔ kW</h2>
              <p className="panel-sub">1 kW = 3.412,14 BTU/h · Clicca una taglia commerciale o scrivi un valore.</p>
            </div>
          </div>

          <div className="grid-2">
            <div className="field">
              <label className="field-label" htmlFor="tb-kw">
                Potenza in kW
              </label>
              <input
                id="tb-kw"
                className="input amount-input"
                inputMode="decimal"
                value={kwInput}
                onChange={(e) => handleKwChange(e.target.value)}
                placeholder="Es. 3.52"
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="tb-btu">
                Potenza in BTU/h
              </label>
              <input
                id="tb-btu"
                className="input amount-input"
                inputMode="numeric"
                value={btuInput}
                onChange={(e) => handleBtuChange(e.target.value)}
                placeholder="Es. 12000"
              />
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <span className="field-label">Taglie commerciali rapide</span>
            <div className="chip-row" style={{ marginTop: 6 }}>
              {SPLIT_SIZES_BTU.map((btu) => (
                <button
                  key={btu}
                  type="button"
                  className={`chip ${Number(btuInput) === btu ? 'is-chip-selected' : ''}`}
                  onClick={() => handleBtuChange(String(btu))}
                >
                  {btu / 1000}.000 BTU ({fmt(btu / BTU_PER_KW, 2)} kW)
                </button>
              ))}
            </div>
          </div>

          {num(kwInput) > 0 ? (
            <div className="section-card" style={{ marginTop: 16 }}>
              <div className="grid-3">
                <div>
                  <div className="eyebrow">Potenza termica / frigo</div>
                  <strong style={{ fontSize: 18 }}>{fmt(num(kwInput), 2)} kW</strong>
                </div>
                <div>
                  <div className="eyebrow">Equivalente BTU/h</div>
                  <strong style={{ fontSize: 18 }}>
                    {Math.round(num(kwInput) * BTU_PER_KW).toLocaleString('it-IT')} BTU/h
                  </strong>
                </div>
                <div>
                  <div className="eyebrow">Taglia commerciale consigliata</div>
                  <strong style={{ fontSize: 18, color: 'var(--acc-text)' }}>
                    {(nextCommercialSize(num(kwInput) * BTU_PER_KW * 0.96, SPLIT_SIZES_BTU) / 1000).toFixed(0)}
                    .000 BTU/h
                  </strong>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* ==================== 2. STIMA POTENZA SPLIT ==================== */}
      {activeTab === 'split' ? (
        <div className="panel">
          <div className="panel-head">
            <div>
              <div className="eyebrow">Dimensionamento di Massima Climatizzazione</div>
              <h2 className="panel-title">Stima Potenza Split da Volume, Esposizione e Piano</h2>
            </div>
          </div>

          <div className="grid-3">
            <div className="field">
              <label className="field-label" htmlFor="tb-mq">
                Superficie stanza (m²)
              </label>
              <input
                id="tb-mq"
                className="input"
                inputMode="decimal"
                value={mq}
                onChange={(e) => setMq(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="tb-h">
                Altezza soffitto (m)
              </label>
              <input
                id="tb-h"
                className="input"
                inputMode="decimal"
                value={altezza}
                onChange={(e) => setAltezza(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="tb-pers">
                Persone abituali nel locale
              </label>
              <input
                id="tb-pers"
                className="input"
                inputMode="numeric"
                value={persone}
                onChange={(e) => setPersone(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="tb-iso">
                Isolamento edificio
              </label>
              <select
                id="tb-iso"
                className="select"
                value={isolamento}
                onChange={(e) => setIsolamento(e.target.value)}
              >
                <option value="28">Ottimo / Nuova costruzione (28 W/m³)</option>
                <option value="35">Medio / Standard (35 W/m³)</option>
                <option value="44">Scarso / Edificio datato (44 W/m³)</option>
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="tb-esp">
                Esposizione solare prevalente
              </label>
              <select
                id="tb-esp"
                className="select"
                value={esposizione}
                onChange={(e) => setEsposizione(e.target.value)}
              >
                <option value="0.95">Nord / Ombreggiato (−5%)</option>
                <option value="1.00">Est (Standard)</option>
                <option value="1.08">Sud (+8%)</option>
                <option value="1.15">Ovest / Sud-Ovest sole pomeridiano (+15%)</option>
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="tb-piano">
                Posizione piano
              </label>
              <select
                id="tb-piano"
                className="select"
                value={piano}
                onChange={(e) => setPiano(e.target.value)}
              >
                <option value="1.00">Piano intermedio (Standard)</option>
                <option value="1.05">Piano terra / Piloty (+5%)</option>
                <option value="1.20">Ultimo piano / Mansarda / Sottotetto (+20%)</option>
              </select>
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            <label className="check">
              <input
                type="checkbox"
                checked={vetrateGrandi}
                onChange={(e) => setVetrateGrandi(e.target.checked)}
              />
              Presenza di grandi vetrate / lucernari (+10%)
            </label>
          </div>

          {splitResult ? (
            <div
              className="section-card"
              style={{ marginTop: 16, background: 'var(--acc-soft)', borderColor: 'var(--acc-border)' }}
            >
              <div className="grid-3">
                <div>
                  <div className="eyebrow">Volume locale</div>
                  <strong style={{ fontSize: 18 }}>{fmt(splitResult.vol, 1)} m³</strong>
                </div>
                <div>
                  <div className="eyebrow">Fabbisogno stimato</div>
                  <strong style={{ fontSize: 18 }}>
                    {fmt(splitResult.kw, 2)} kW ({Math.round(splitResult.btu).toLocaleString('it-IT')}{' '}
                    BTU/h)
                  </strong>
                </div>
                <div>
                  <div className="eyebrow">Taglia Split consigliata</div>
                  <strong style={{ fontSize: 20, color: 'var(--acc-text)' }}>
                    {(splitResult.taglia / 1000).toFixed(0)}.000 BTU/h ({fmt(splitResult.tagliaKw, 2)} kW)
                  </strong>
                </div>
              </div>
              <div className="small muted" style={{ marginTop: 8 }}>
                Stima rapida da sopralluogo (zona climatica Centro Italia / Lazio). Per locali
                commerciali con elevati carichi interni (cucine, server, fari) aumentare di una taglia.
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* ==================== 3. VASO DI ESPANSIONE CHIUSO ==================== */}
      {activeTab === 'vaso' ? (
        <div className="panel">
          <div className="panel-head">
            <div>
              <div className="eyebrow">UNI EN 12828 · Idraulica &amp; Termotecnica</div>
              <h2 className="panel-title">Dimensionamento Rapido Vaso di Espansione Chiuso</h2>
            </div>
          </div>

          <div className="chip-row" style={{ marginBottom: 14 }}>
            <button
              type="button"
              className={`chip ${vasoMode === 'risc' ? 'is-chip-selected' : ''}`}
              onClick={() => setVasoMode('risc')}
            >
              Circuito Riscaldamento (Vaso rosso/grigio)
            </button>
            <button
              type="button"
              className={`chip ${vasoMode === 'acs' ? 'is-chip-selected' : ''}`}
              onClick={() => setVasoMode('acs')}
            >
              Acqua Calda Sanitaria — Bollitore ACS (Vaso blu/bianco)
            </button>
          </div>

          {vasoMode === 'risc' ? (
            <>
              <div className="grid-2">
                <div className="field">
                  <label className="field-label" htmlFor="tb-va">
                    Volume totale acqua impianto (Litri)
                  </label>
                  <input
                    id="tb-va"
                    className="input"
                    inputMode="decimal"
                    value={volumeAcqua}
                    onChange={(e) => setVolumeAcqua(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="tb-tr">
                    Temperatura massima di progetto
                  </label>
                  <select
                    id="tb-tr"
                    className="select"
                    value={tempRisc}
                    onChange={(e) => setTempRisc(e.target.value)}
                  >
                    {EXPANSION_COEFFS_RISC.map((c) => (
                      <option key={c.temp} value={c.temp}>
                        {c.label} (e = {c.e})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="tb-p0r">
                    Pressione precarica vaso P₀ (bar)
                  </label>
                  <input
                    id="tb-p0r"
                    className="input"
                    inputMode="decimal"
                    value={p0Risc}
                    onChange={(e) => setP0Risc(e.target.value)}
                  />
                  <span className="small muted">Di solito H(m)/10 + 0,3 bar (min. 1,0–1,2 bar)</span>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="tb-pvr">
                    Taratura valvola di sicurezza (bar)
                  </label>
                  <input
                    id="tb-pvr"
                    className="input"
                    inputMode="decimal"
                    value={pValvRisc}
                    onChange={(e) => setPValvRisc(e.target.value)}
                  />
                  <span className="small muted">Standard caldaie domestiche: 3,0 bar</span>
                </div>
              </div>

              {/* Helper stima litri da potenza kW */}
              <div className="section-card" style={{ marginTop: 12 }}>
                <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="small" style={{ fontWeight: 600 }}>
                      Non conosci i litri? Stima da kW caldaia/PdC:
                    </span>
                    <input
                      className="input"
                      style={{ width: 72 }}
                      inputMode="decimal"
                      value={kwStimaImpianto}
                      onChange={(e) => setKwStimaImpianto(e.target.value)}
                    />
                    <span className="small muted">kW</span>
                  </div>
                  <div className="chip-row" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="chip"
                      onClick={() => setVolumeAcqua(String(Math.round(num(kwStimaImpianto) * 7)))}
                    >
                      Fan coil (~7 L/kW)
                    </button>
                    <button
                      type="button"
                      className="chip"
                      onClick={() => setVolumeAcqua(String(Math.round(num(kwStimaImpianto) * 11)))}
                    >
                      Radiatori (~11 L/kW)
                    </button>
                    <button
                      type="button"
                      className="chip"
                      onClick={() => setVolumeAcqua(String(Math.round(num(kwStimaImpianto) * 16)))}
                    >
                      Pavimento radiante (~16 L/kW)
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="grid-2">
              <div className="field">
                <label className="field-label" htmlFor="tb-vb">
                  Capacità bollitore / accumulo ACS (Litri)
                </label>
                <input
                  id="tb-vb"
                  className="input"
                  inputMode="decimal"
                  value={volumeBollitore}
                  onChange={(e) => setVolumeBollitore(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="tb-ta">
                  Temperatura accumulo ACS
                </label>
                <select
                  id="tb-ta"
                  className="select"
                  value={tempAcs}
                  onChange={(e) => setTempAcs(e.target.value)}
                >
                  {EXPANSION_COEFFS_ACS.map((c) => (
                    <option key={c.temp} value={c.temp}>
                      {c.label} (e = {c.e})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="tb-p0a">
                  Pressione rete idrica fredda P₀ (bar)
                </label>
                <input
                  id="tb-p0a"
                  className="input"
                  inputMode="decimal"
                  value={p0Acs}
                  onChange={(e) => setP0Acs(e.target.value)}
                />
                <span className="small muted">Precaricare il vaso ACS a P₀ + 0,2 bar</span>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="tb-pva">
                  Taratura valvola di sicurezza ACS (bar)
                </label>
                <input
                  id="tb-pva"
                  className="input"
                  inputMode="decimal"
                  value={pValvAcs}
                  onChange={(e) => setPValvAcs(e.target.value)}
                />
                <span className="small muted">Standard bollitori: 6,0 o 7,0 bar</span>
              </div>
            </div>
          )}

          {vasoResult?.error ? (
            <div className="note-alert" style={{ marginTop: 14 }}>
              {vasoResult.error}
            </div>
          ) : vasoResult ? (
            <div
              className="section-card"
              style={{ marginTop: 16, background: 'var(--acc-soft)', borderColor: 'var(--acc-border)' }}
            >
              <div className="grid-3">
                <div>
                  <div className="eyebrow">Volume espansione Ve</div>
                  <strong style={{ fontSize: 17 }}>{fmt(vasoResult.Ve, 2)} L</strong>
                  <div className="small muted">Rendimento vaso: {fmt(vasoResult.rendimento * 100, 1)}%</div>
                </div>
                <div>
                  <div className="eyebrow">Volume minimo calcolato</div>
                  <strong style={{ fontSize: 17 }}>{fmt(vasoResult.vMin, 1)} L</strong>
                  <div className="small muted">P max esercizio: {fmt(vasoResult.pMaxEff, 1)} bar</div>
                </div>
                <div>
                  <div className="eyebrow">Taglia vaso consigliata</div>
                  <strong style={{ fontSize: 20, color: 'var(--acc-text)' }}>
                    {vasoResult.taglia} Litri
                  </strong>
                  <div className="small muted">
                    {vasoMode === 'acs' ? 'Vaso sanitario certificato potabile' : 'Vaso chiuso riscaldamento'}
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* ==================== 4. CALCOLATORE F-GAS + CARICA EXTRA ==================== */}
      {activeTab === 'fgas' ? (
        <div className="stack-md">
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Regolamento (UE) 2024/573 · Soglie Controlli Perdite</div>
                <h2 className="panel-title">Calcolatore F-Gas (tCO₂eq) e Carica Extra Tubazioni</h2>
              </div>
            </div>

            <div className="grid-3">
              <div className="field">
                <label className="field-label" htmlFor="tb-gas">
                  Fluido refrigerante
                </label>
                <select
                  id="tb-gas"
                  className="select"
                  value={fgasGas}
                  onChange={(e) => setFgasGas(e.target.value)}
                >
                  {Object.entries(GWP_FGAS_MAP).map(([gas, gwp]) => (
                    <option key={gas} value={gas}>
                      {gas} (GWP {gwp})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="tb-kg">
                  Carica di fabbrica / targa (kg)
                </label>
                <input
                  id="tb-kg"
                  className="input"
                  inputMode="decimal"
                  value={fgasKg}
                  onChange={(e) => setFgasKg(e.target.value)}
                />
              </div>
              <div className="field" style={{ justifyContent: 'center' }}>
                <label className="check" style={{ marginBottom: 6 }}>
                  <input
                    type="checkbox"
                    checked={fgasErmetica}
                    onChange={(e) => setFgasErmetica(e.target.checked)}
                  />
                  Ermeticamente sigillata (soglia 10 tCO₂eq)
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={fgasLeakDet}
                    onChange={(e) => setFgasLeakDet(e.target.checked)}
                  />
                  Sistema leak detector (raddoppia intervallo)
                </label>
              </div>
            </div>

            {/* CARICA AGGIUNTIVA PER METRI DI TUBO */}
            <div
              style={{
                marginTop: 14,
                paddingTop: 12,
                borderTop: '1px dashed var(--line-strong)',
              }}
            >
              <div className="eyebrow" style={{ marginBottom: 8 }}>
                Calcolo carica aggiuntiva per lunghezza linea frigorifera (opzionale)
              </div>
              <div className="grid-3">
                <div className="field">
                  <label className="field-label" htmlFor="tb-lpre">
                    Lunghezza max precaricata (m)
                  </label>
                  <input
                    id="tb-lpre"
                    className="input"
                    inputMode="decimal"
                    value={lenPrecarica}
                    onChange={(e) => setLenPrecarica(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="tb-lreal">
                    Lunghezza reale linea posata (m)
                  </label>
                  <input
                    id="tb-lreal"
                    className="input"
                    inputMode="decimal"
                    value={lenReale}
                    onChange={(e) => setLenReale(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="tb-gm">
                    Carica extra da manuale (g/m)
                  </label>
                  <input
                    id="tb-gm"
                    className="input"
                    inputMode="decimal"
                    value={grammiMetro}
                    onChange={(e) => setGrammiMetro(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* RISULTATO */}
            <div
              className="section-card"
              style={{
                marginTop: 16,
                background: fgasCalc.rule.required ? 'var(--warn-soft)' : 'var(--acc-soft)',
                borderColor: fgasCalc.rule.required ? 'var(--warn-border)' : 'var(--acc-border)',
              }}
            >
              <div className="grid-3">
                <div>
                  <div className="eyebrow">Carica aggiuntiva linea</div>
                  <strong style={{ fontSize: 18 }}>
                    +{fgasCalc.extraGrams} g ({fmt(fgasCalc.extraKg, 3)} kg)
                  </strong>
                  <div className="small muted">
                    Su {fmt(fgasCalc.extraMeters, 1)} m eccedenti
                  </div>
                </div>
                <div>
                  <div className="eyebrow">Carica totale impianto</div>
                  <strong style={{ fontSize: 18 }}>{fmt(fgasCalc.totalKg, 3)} kg</strong>
                  <div className="small muted">
                    {fgasGas} · GWP {fgasCalc.gwp}
                  </div>
                </div>
                <div>
                  <div className="eyebrow">Tonnellate CO₂ equivalente</div>
                  <strong
                    style={{
                      fontSize: 20,
                      color: fgasCalc.rule.required ? 'var(--warn)' : 'var(--acc-text)',
                    }}
                  >
                    {fmt(fgasCalc.tco2Total, 2)} tCO₂eq
                  </strong>
                  <div className="small muted">Base targa: {fmt(fgasCalc.tco2Base, 2)} tCO₂eq</div>
                </div>
              </div>

              <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid rgba(0,0,0,0.08)' }}>
                <strong>Obbligo normativo controlli perdite:</strong> {fgasCalc.rule.label}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}