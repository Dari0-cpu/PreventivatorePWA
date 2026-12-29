// Registro delle voci di menu: gruppi e ordine. Icone e contatori li fornisce AppShell.
export const NAV_GROUPS = [
  { id: 'oggi', label: 'Oggi' },
  { id: 'commerciale', label: 'Commerciale' },
  { id: 'cantiere', label: 'Cantiere' },
  { id: 'impianti', label: 'Impianti' },
  { id: 'adempimenti', label: 'Adempimenti' },
];

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', group: 'oggi', icon: 'dashboard' },
  { id: 'calendar', label: 'Calendario', group: 'oggi', icon: 'calendar', badge: 'today' },
  { id: 'notes', label: 'Note', group: 'oggi', icon: 'notes', badge: 'notes' },
  { id: 'editor', label: 'Preventivo nuovo', group: 'commerciale', icon: 'file' },
  { id: 'archive', label: 'Archivio', group: 'commerciale', icon: 'archive', badge: 'quotes' },
  { id: 'clienti', label: 'Clienti', group: 'commerciale', icon: 'users', badge: 'clienti' },
  { id: 'contratti', label: 'Contratti Manut.', group: 'commerciale', icon: 'contract', badge: 'contratti' },
  { id: 'firma', label: 'Firma Documenti', group: 'commerciale', icon: 'signature' },
  { id: 'interventi', label: 'Rapporti Interv.', group: 'cantiere', icon: 'wrench', badge: 'interventi' },
  { id: 'verbali', label: 'Verbali Rapidi', group: 'cantiere', icon: 'fileCheck', badge: 'verbali' },
  { id: 'toolbox', label: 'Toolbox Calcoli', group: 'cantiere', icon: 'calculator' },
  { id: 'libretto', label: 'Libretto Impianto', group: 'impianti', icon: 'book', badge: 'libretti' },
  { id: 'rcee1', label: 'RCEE Tipo 1', group: 'impianti', icon: 'flame', badge: 'rcee1' },
  { id: 'rcee', label: 'RCEE Tipo 2', group: 'impianti', icon: 'clipboard', badge: 'rcee' },
  { id: 'dico', label: 'DiCo 37/08', group: 'adempimenti', icon: 'shield', badge: 'dico' },
  { id: 'fgas', label: 'Banca Dati F-Gas', group: 'adempimenti', icon: 'snowflake', badge: 'fgas', accent: 'pendingFgas' },
  { id: 'raee', label: 'RAEE & RENTRI', group: 'adempimenti', icon: 'recycle', badge: 'raee', accent: 'openRaee' },
];
