// Registro dei moduli documento: intestazione della barra in alto e componente di stampa.
// Chiave = id della vista in AppShell. Il menu è in core/navigation.js.
import {
  ContrattoPrint,
  DicoPrint,
  InterventoPrint,
  LibrettoPrint,
  PreventivoPrint,
} from '../core/router';
import { getFgasOperatorDisplay } from './fgas/model';
import { fgasSchema } from './fgas/schema';
import { raeeSchema } from './raee/schema';
import { rcee1Schema } from './rcee1/schema';
import { rcee2Schema } from './rcee2/schema';
import { verbaliSchema } from './verbali/schema';

const numbered = (label, field) => (doc, fallback) =>
  doc?.[field] ? `${label} N° ${doc[field]}` : fallback;

export const MODULES = {
  editor: {
    PrintComponent: PreventivoPrint,
    title: (d) => (d.quote_number ? `Preventivo N° ${d.quote_number}` : 'Preventivo nuovo'),
    sub: (d) => d.client?.name?.trim() || 'Compila i campi per generare il documento',
  },
  dico: {
    PrintComponent: DicoPrint,
    title: (d) => numbered('DiCo 37/08', 'dico_number')(d, 'Dichiarazione di Conformità'),
    sub: (d) => d.client?.name?.trim() || 'Allegato I, Disegno CAD, Materiali e Foto',
  },
  libretto: {
    PrintComponent: LibrettoPrint,
    title: (d) => numbered('Libretto Impianto', 'libretto_number')(d, 'Libretto Impianto (Lazio)'),
    sub: (d) =>
      d.committente_nome?.trim() || 'Regione Lazio R.R. 30/2020 · Compilazione AI da targhette',
  },
  rcee1: {
    printSchema: rcee1Schema,
    title: (d) => numbered('RCEE Tipo 1', 'rcee_number')(d, 'Rapporto RCEE Tipo 1'),
    sub: (d) =>
      d.responsabile?.ragione_sociale ||
      d.ubicazione?.indirizzo ||
      'Allegato II (Caldaie / Gruppi Termici) · Compilabile in loco',
  },
  rcee: {
    printSchema: rcee2Schema,
    title: (d) => numbered('RCEE Tipo 2', 'rcee_number')(d, 'Rapporto RCEE Tipo 2'),
    sub: (d) =>
      d.responsabile?.ragione_sociale ||
      d.ubicazione?.indirizzo ||
      'Allegato III (Gruppi Frigo / PdC) · Compilabile in loco',
  },
  contratti: {
    PrintComponent: ContrattoPrint,
    title: (d) =>
      numbered('Contratto Manutenzione', 'contratto_number')(d, 'Contratto di Manutenzione'),
    sub: (d) =>
      d.committente?.ragione_sociale ||
      d.ubicazione?.indirizzo ||
      'Piano di manutenzione programmata D.P.R. 74/2013 & R.R. Lazio 30/2020',
  },
  interventi: {
    PrintComponent: InterventoPrint,
    title: (d) => numbered('Rapporto Intervento', 'rapporto_number')(d, 'Rapporto di Intervento'),
    sub: (d) =>
      d.committente?.nome?.trim() ||
      'Foglio di lavoro da cantiere con firma su schermo · R.R. Lazio 30/2020',
  },
  fgas: {
    printSchema: fgasSchema,
    title: (d) => numbered('Scheda F-Gas', 'scheda_number')(d, 'Scheda Banca Dati F-Gas'),
    sub: (d) =>
      getFgasOperatorDisplay(d.operatore || {}) ||
      'D.P.R. 146/2018 · Trasmissione bancadati.fgas.it entro 30 gg',
  },
  verbali: {
    printSchema: verbaliSchema,
    title: (d) => numbered('Verbale Rapido', 'verbale_number')(d, 'Verbali Tecnici Rapidi'),
    sub: (d) =>
      d.committente?.nome?.trim() ||
      'Prova Tenuta Gas · Allegato I/40 ARERA · Collaudo e Fine Lavori',
  },
  raee: {
    printSchema: raeeSchema,
    title: (d) => (d.ddt_number ? `RAEE & RENTRI — DDT N° ${d.ddt_number}` : 'RAEE 1 contro 1 & RENTRI'),
    sub: (d) =>
      d.cliente?.nome?.trim() ||
      'D.Lgs. 49/2014 (L. 166/2024) · DDT CdC RAEE D6, Schedario e xFIR RENTRI',
  },
};
