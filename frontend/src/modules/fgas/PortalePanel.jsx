import React, { useId, useMemo, useReducer, useRef, useState } from 'react';
import { useToast } from '../../core/feedback';
import { getPath, setPath } from '../../core/forms/schema';
import { StatusBadge } from '../../core/ui/StatusBadge';
import { formatDate, todayIso } from '../../lib/format';
import {
  DESTINAZIONI_USO_PORTALE,
  TIPI_INTERVENTO_FGAS,
  computeFgasDeadlineInfo,
  certificatoFinto,
  createFgasFromLibretto,
  getFgasLocationDisplay,
  getFgasOperatorDisplay,
  isFgasBlank,
  loadFgasCertDefaults,
  saveFgasCertDefaults,
} from './model';
import { applicaRisposta, campiModifica, conCertificati, creaXmlInterventi, daComunicare, indicizzaMatricole, leggiRispostaPortale, problemiInvio } from './portale';
import './portale.css';

const PORTALE_URL = 'https://interventi.fgas.it/';
const TONI = { overdue: 'danger', urgent: 'warn' };
const plurale = (n, uno, tanti) => `${n} ${n === 1 ? uno : tanti}`;

function scaricaXml(xml) {
  const url = URL.createObjectURL(new Blob([xml], { type: 'application/xml' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `FGas_interventi_${todayIso()}_${new Date().toTimeString().slice(0, 5).replace(':', '')}.xml`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** Un dato da scrivere o correggere: si conferma uscendo dal campo o con Invio. */
function CampoDato({ problema, onFix }) {
  const id = useId();
  if (!problema.path) return <p className="portale-blocco">{problema.label}</p>;
  const conferma = (value) => {
    if (value.trim() !== problema.value) onFix(problema.path, value.trim());
  };
  return (
    <div className="portale-campo">
      <label htmlFor={id}>{problema.label}</label>
      {problema.options ? (
        <select id={id} className="select" value={problema.value} onChange={(e) => conferma(e.target.value)}>
          <option value="">Scegli…</option>
          {problema.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          key={problema.value}
          className="input"
          type={problema.type || 'text'}
          defaultValue={problema.value}
          autoComplete="off"
          onBlur={(e) => conferma(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      )}
    </div>
  );
}

function Riga({ riga, scelta, modifica, onScegli, onModifica, onFix }) {
  const { doc, problemi } = riga;
  const propri = problemi.filter((p) => !p.impresa);
  const daScrivere = new Set(propri.map((p) => p.path));
  const campi = [...(scelta || modifica ? propri : []), ...(modifica ? campiModifica(doc).filter((c) => !daScrivere.has(c.path)) : [])];
  const uso = DESTINAZIONI_USO_PORTALE.find((d) => d.value === doc.destinazione_uso)?.label;
  const scadenza = computeFgasDeadlineInfo(doc.data_intervento, false);
  const macchine = daComunicare(doc).map((a) => [a.fabbricante, a.modello, a.fluido_frigorigeno, a.kg_presenti && `${a.kg_presenti} kg`].filter(Boolean).join(' '));
  const tipo = TIPI_INTERVENTO_FGAS.find((t) => t.id === doc.tipo_intervento)?.label;
  return (
    <li className="portale-riga">
      <label className="check">
        <input type="checkbox" checked={scelta} onChange={(e) => onScegli(e.target.checked)} />
        <span>
          <strong>{`${riga.titolo} · ${getFgasOperatorDisplay(doc.operatore) || 'Senza cliente'}`}</strong>
          <small className="muted">{[tipo, formatDate(doc.data_intervento), getFgasLocationDisplay(doc), uso, ...macchine].filter(Boolean).join(' · ')}</small>
        </span>
      </label>
      <span className="portale-stato">
        {doc.esportata_il ? <StatusBadge tone="info">{`Nel file del ${formatDate(doc.esportata_il)}`}</StatusBadge> : null}
        {TONI[scadenza.status] ? <StatusBadge tone={TONI[scadenza.status]}>{scadenza.daysLeft < 0 ? 'Scaduta' : `Scade tra ${scadenza.daysLeft} gg`}</StatusBadge> : null}
        {problemi.length ? (
          <StatusBadge tone="warn">{propri.length ? plurale(propri.length, 'dato da sistemare', 'dati da sistemare') : 'Mancano i dati dell’impresa'}</StatusBadge>
        ) : (
          <StatusBadge tone="ok">Pronta</StatusBadge>
        )}
        <button type="button" className="btn btn-ghost btn-sm" aria-expanded={modifica} aria-label={`Modifica ${riga.titolo}`} onClick={onModifica}>
          {modifica ? 'Chiudi' : 'Modifica'}
        </button>
      </span>
      {campi.length ? (
        <div className="portale-campi">
          {campi.map((p) => (
            <CampoDato key={p.path || p.label} problema={p} onFix={onFix} />
          ))}
        </div>
      ) : null}
    </li>
  );
}

/** Dal libretto al portale: si scelgono libretti e schede, si scarica un solo file XML e lo si carica là. */
export function PortalePanel({ state, libretti = [] }) {
  const toast = useToast();
  const { docs, doc, setDoc, save, patch, add, dirty } = state;
  const [scelte, setScelte] = useState({});
  const [inModifica, setInModifica] = useState({});
  const [occupato, setOccupato] = useState(false);
  const [, rileggiPredefiniti] = useReducer((n) => n + 1, 0);
  const fileRef = useRef(null);

  const indice = useMemo(() => indicizzaMatricole(docs), [docs]);
  const bozzeLibretti = useMemo(() => {
    const usati = new Set(docs.map((d) => d.source_libretto_id).filter(Boolean));
    return libretti
      .filter((l) => !usati.has(l.id))
      .map((l) => ({ key: `lib:${l.id}`, titolo: `Libretto N° ${l.libretto_number || '—'}`, libretto: l.id, doc: createFgasFromLibretto(l) }))
      .filter((r) => (r.doc.apparecchi || []).some((a) => a.matricola || a.fabbricante || a.modello) && daComunicare(r.doc).length)
      .sort((a, b) => String(b.doc.data_intervento).localeCompare(String(a.doc.data_intervento)));
  }, [libretti, docs]);

  // La scheda aperta vale com'è sullo schermo, anche se non ancora salvata
  const schede = [
    ...(!doc.id && !isFgasBlank(doc) ? [{ key: 'aperta', titolo: 'Scheda aperta', doc }] : []),
    ...docs.map((d) => ({ key: d.id, titolo: `Scheda N° ${d.scheda_number || '—'}`, doc: d.id === doc.id ? doc : d })),
  ].filter((r) => !r.doc.trasmessa);
  const daLibretto = bozzeLibretti.filter((r) => doc.id || r.libretto !== doc.source_libretto_id);

  const scelta = (r) => scelte[r.key] ?? (!r.libretto && !r.doc.esportata_il);
  const righe = [...schede, ...daLibretto].map((r) => ({ ...r, problemi: problemiInvio(r.doc, indice) }));
  const scelteOra = righe.filter(scelta);
  const pronte = scelteOra.filter((r) => !r.problemi.length);
  const predefiniti = loadFgasCertDefaults();
  const problemiImpresa = new Map(righe.flatMap((r) => r.problemi.filter((p) => p.impresa)).map((p) => [p.path, p]));
  const trasmesse = docs.filter((d) => d.trasmessa);
  const inAttesa = schede.map((r) => r.doc).filter((d) => d.esportata_il);

  const provaA = async (azione) => {
    setOccupato(true);
    try {
      await azione();
    } catch (err) {
      toast.error(`Operazione non riuscita: ${err?.message || 'errore'}`);
    } finally {
      setOccupato(false);
    }
  };

  // Vale per tutte le schede non trasmesse che hanno il numero vecchio, vuoto o finto.
  // Una scheda corretta dopo lo scarico torna fra quelle da mettere nel prossimo file.
  const correggiImpresa = (path, value) =>
    provaA(async () => {
      if (!value) return;
      const numero = path === 'certificato_impresa' || path === 'patentino_tecnico';
      if (numero && certificatoFinto(value)) throw new Error('questo è un numero di esempio, serve quello vero del certificato');
      const stessoTecnico = (d) => !d.tecnico_nome || d.tecnico_nome === predefiniti.tecnico_nome;
      const daCambiare = (d) =>
        !d.trasmessa &&
        (path === 'certificato_impresa' || stessoTecnico(d)) &&
        (!d[path] || d[path] === predefiniti[path] || (numero && certificatoFinto(d[path])));
      for (const d of docs.filter((x) => x.id !== doc.id && daCambiare(x))) await patch(d.id, { [path]: value, esportata_il: '' });
      if (daCambiare(doc)) setDoc((corrente) => ({ ...corrente, [path]: value, esportata_il: '' }));
      saveFgasCertDefaults({ ...predefiniti, [path]: value });
      rileggiPredefiniti();
    });

  const correggi = (riga) => (path, value) =>
    provaA(async () => {
      if (riga.doc === doc) {
        setDoc((corrente) => ({ ...setPath(corrente, path, value), esportata_il: '' }));
        return;
      }
      const nuovo = setPath(riga.doc, path, value);
      if (riga.libretto) {
        const { id } = await add(nuovo); // dal primo dato corretto il libretto diventa una scheda in archivio
        setInModifica((m) => ({ ...m, [id]: m[riga.key] }));
        return;
      }
      const campo = path.split('.')[0];
      await patch(riga.doc.id, { [campo]: getPath(nuovo, campo), esportata_il: '' });
    });

  const rimetti = (lista) =>
    provaA(async () => {
      for (const scheda of lista) await patch(scheda.id, { esportata_il: '', trasmessa: false, data_trasmissione: '' });
    });

  const scarica = () =>
    provaA(async () => {
      const inviate = [];
      for (const riga of pronte) {
        if (riga.libretto) inviate.push(await add(conCertificati(riga.doc)));
        else if (riga.doc === doc && (dirty || !doc.id)) inviate.push(await save());
        else inviate.push(riga.doc);
      }
      scaricaXml(creaXmlInterventi(inviate, indice));
      for (const scheda of inviate) {
        const { certificato_impresa, patentino_tecnico, tecnico_nome, tecnico_cf } = conCertificati(scheda);
        await patch(scheda.id, { certificato_impresa, patentino_tecnico, tecnico_nome, tecnico_cf, esportata_il: todayIso() });
      }
      setScelte({});
      toast.success(`File scaricato con ${plurale(inviate.length, 'scheda', 'schede')}. Ora caricalo sul portale.`);
    });

  const segnaTrasmesse = () =>
    provaA(async () => {
      for (const scheda of inAttesa) await patch(scheda.id, { trasmessa: true, data_trasmissione: todayIso() });
      toast.success(`${plurale(inAttesa.length, 'scheda segnata trasmessa', 'schede segnate trasmesse')}.`);
    });

  const leggiFile = (file) =>
    provaA(async () => {
      const modifiche = applicaRisposta(docs, leggiRispostaPortale(await file.text()));
      for (const { id, fields } of modifiche) await patch(id, fields);
      const trasmesse = modifiche.filter((m) => m.fields.trasmessa).length;
      toast.success(
        modifiche.length
          ? `Codici del portale salvati su ${plurale(modifiche.length, 'scheda', 'schede')}${trasmesse ? `, ${trasmesse} segnate trasmesse` : ''}.`
          : 'Nessuna novità: i codici erano già salvati o le matricole non sono in archivio.',
      );
    });

  const elenco = (lista) => (
    <ul className="portale-lista">
      {lista.map((r) => (
        <Riga
          key={r.key}
          riga={r}
          scelta={scelta(r)}
          modifica={Boolean(inModifica[r.key])}
          onScegli={(v) => setScelte((s) => ({ ...s, [r.key]: v }))}
          onModifica={() => setInModifica((m) => ({ ...m, [r.key]: !m[r.key] }))}
          onFix={correggi(r)}
        />
      ))}
    </ul>
  );
  const righeSchede = righe.filter((r) => !r.libretto);
  const righeLibretti = righe.filter((r) => r.libretto);

  return (
    <section className="panel portale" aria-labelledby="portale-titolo">
      <div className="row-between portale-testa">
        <div>
          <h2 id="portale-titolo" className="panel-title">Invia al portale F-Gas</h2>
          <p className="small muted">Scegli libretti e schede, scarica il file e caricalo su interventi.fgas.it → Inserimento massivo.</p>
        </div>
        <button type="button" className="btn btn-primary" disabled={occupato || !pronte.length} onClick={scarica}>
          {`Scarica file per il portale (${pronte.length})`}
        </button>
      </div>

      <details open={problemiImpresa.size > 0}>
        <summary>{`Dati della vostra impresa: certificato ${predefiniti.certificato_impresa || 'mancante'} · patentino ${predefiniti.patentino_tecnico || 'mancante'}`}</summary>
        <div className="portale-campi">
          <p className="portale-blocco">Valgono per tutte le schede. I numeri devono essere identici a quelli del Registro F-Gas.</p>
          {[
            ['certificato_impresa', 'N° certificato F-Gas dell’impresa'],
            ['patentino_tecnico', 'N° patentino F-Gas del tecnico'],
            ['tecnico_nome', 'Nome e cognome del tecnico'],
            ['tecnico_cf', 'Codice fiscale del tecnico'],
          ].map(([path, label]) => (
            <CampoDato key={path} problema={{ path, label: problemiImpresa.get(path)?.label || label, value: predefiniti[path] }} onFix={correggiImpresa} />
          ))}
        </div>
      </details>

      {righeSchede.length ? elenco(righeSchede) : <p className="small muted">Nessuna scheda da inviare.</p>}

      {righeLibretti.length ? (
        <details open={!righeSchede.length || righeLibretti.some(scelta)}>
          <summary>{`Libretti senza scheda F-Gas (${righeLibretti.length})`}</summary>
          {elenco(righeLibretti)}
        </details>
      ) : null}

      {trasmesse.length ? (
        <details>
          <summary>{`Già segnate trasmesse (${trasmesse.length})`}</summary>
          <ul className="portale-lista">
            {trasmesse.map((d) => (
              <li key={d.id} className="portale-riga">
                <span>{`Scheda N° ${d.scheda_number || '—'} · ${getFgasOperatorDisplay(d.operatore)} · ${formatDate(d.data_intervento)}`}</span>
                <button type="button" className="btn btn-ghost btn-sm" disabled={occupato} aria-label={`Rimetti da inviare Scheda N° ${d.scheda_number}`} onClick={() => rimetti([d])}>
                  Rimetti da inviare
                </button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {scelteOra.length > pronte.length ? (
        <p className="small portale-avviso">{`${plurale(scelteOra.length - pronte.length, 'riga scelta resta', 'righe scelte restano')} fuori dal file finché mancano dati.`}</p>
      ) : null}

      <div className="portale-dopo">
        <a href={PORTALE_URL} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
          Apri il portale ↗
        </a>
        {inAttesa.length ? (
          <button type="button" className="btn btn-ghost btn-sm" disabled={occupato} onClick={segnaTrasmesse}>
            {`Ho comunicato: segna trasmesse (${inAttesa.length})`}
          </button>
        ) : null}
        {inAttesa.length ? (
          <button type="button" className="btn btn-ghost btn-sm" disabled={occupato} onClick={() => rimetti(inAttesa)}>
            {`Il portale ha rifiutato: rimetti in lista (${inAttesa.length})`}
          </button>
        ) : null}
        <button type="button" className="btn btn-ghost btn-sm" disabled={occupato} onClick={() => fileRef.current?.click()}>
          Leggi file ricevuto dal portale
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".xml,application/xml,text/xml"
          hidden
          aria-label="File XML ricevuto dal portale"
          onChange={(e) => {
            const [file] = e.target.files;
            e.target.value = '';
            if (file) leggiFile(file);
          }}
        />
        <small className="muted">Il file ricevuto dal portale contiene i codici delle macchine: servono per i prossimi interventi.</small>
      </div>
    </section>
  );
}
