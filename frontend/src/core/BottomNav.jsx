import React from 'react';
import { NAV_ITEMS } from './navigation';

// Voci principali in basso su telefono; etichette brevi per stare su una riga.
const BOTTOM_IDS = [
  ['dashboard', 'Dashboard'],
  ['archive', 'Preventivi'],
  ['interventi', 'Rapporti'],
  ['calendar', 'Calendario'],
];

const IconMore = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="5" cy="12" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="19" cy="12" r="1.8" />
  </svg>
);

/**
 * Barra di navigazione inferiore (solo telefono/tablet, via CSS).
 * `icons` e' la mappa icona->componente di AppShell; "Altro" apre il drawer laterale.
 */
export function BottomNav({ activeView, icons = {}, onSwitch, onMore, moreOpen = false }) {
  const items = BOTTOM_IDS.map(([id, label]) => {
    const entry = NAV_ITEMS.find((item) => item.id === id);
    return entry ? { id, label, icon: entry.icon } : null;
  }).filter(Boolean);
  const inBar = items.some((item) => item.id === activeView);

  return (
    <nav className="bottom-nav no-print" aria-label="Navigazione rapida">
      {items.map((item) => {
        const Icon = icons[item.icon];
        const active = activeView === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`bottom-nav-item ${active ? 'is-active' : ''}`}
            aria-current={active ? 'page' : undefined}
            onClick={() => onSwitch(item.id)}
          >
            {Icon ? <Icon /> : null}
            <span>{item.label}</span>
          </button>
        );
      })}
      <button
        type="button"
        className={`bottom-nav-item ${!inBar ? 'is-active' : ''}`}
        aria-haspopup="true"
        aria-expanded={moreOpen}
        onClick={onMore}
      >
        <IconMore />
        <span>Altro</span>
      </button>
    </nav>
  );
}
