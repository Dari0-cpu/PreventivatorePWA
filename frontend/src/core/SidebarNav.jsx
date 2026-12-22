import React, { useState } from 'react';
import { NAV_GROUPS, NAV_ITEMS } from './navigation';
import { useStored } from './ui/useStored';

const toggle = (list, id) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);

/** Menu laterale: preferiti in alto e gruppi richiudibili, ricordati sul dispositivo. */
export function SidebarNav({ activeView, icons, counts, onSwitch }) {
  const [favorites, setFavorites] = useStored('crima_nav_favorites', []);
  const [closed, setClosed] = useStored('crima_nav_closed', []);
  const [editing, setEditing] = useState(false);

  const groups = [
    { id: 'preferiti', label: 'Preferiti', items: NAV_ITEMS.filter((item) => favorites.includes(item.id)) },
    ...NAV_GROUPS.map((group) => ({
      ...group,
      items: NAV_ITEMS.filter((item) => item.group === group.id && !favorites.includes(item.id)),
    })),
  ].filter((group) => group.items.length > 0);

  const renderItem = (item) => {
    const Icon = icons[item.icon];
    const count = item.badge ? counts[item.badge] : null;
    const isToday = item.badge === 'today';
    const accent = item.accent ? counts[item.accent] > 0 : isToday && count > 0;
    const favorite = favorites.includes(item.id);
    return (
      <div key={item.id} className="nav-row">
        <button
          type="button"
          className={`nav-item ${activeView === item.id ? 'is-active' : ''}`}
          aria-current={activeView === item.id ? 'page' : undefined}
          onClick={() => onSwitch(item.id)}
        >
          <Icon />
          <span>{item.label}</span>
          {item.badge && !(isToday && !count) ? (
            <span className={`nav-badge ${accent ? 'nav-badge-accent' : ''}`}>{count}</span>
          ) : null}
        </button>
        {editing ? (
          <button
            type="button"
            className="nav-star"
            aria-pressed={favorite}
            aria-label={`${favorite ? 'Togli dai' : 'Metti nei'} preferiti: ${item.label}`}
            onClick={() => setFavorites(toggle(favorites, item.id))}
          >
            {favorite ? '★' : '☆'}
          </button>
        ) : null}
      </div>
    );
  };

  return (
    <nav className="sidebar-nav">
      {groups.map((group) => {
        // Il gruppo della schermata aperta resta visibile anche se richiuso
        const open = editing || !closed.includes(group.id);
        const items = open ? group.items : group.items.filter((item) => item.id === activeView);
        return (
          <div key={group.id} role="group" aria-label={group.label}>
            <button
              type="button"
              className="sidebar-section-label"
              aria-expanded={open}
              onClick={() => setClosed(toggle(closed, group.id))}
            >
              {group.label}
              <span aria-hidden="true">{open ? '▾' : '▸'}</span>
            </button>
            {items.map(renderItem)}
          </div>
        );
      })}
      <button type="button" className="nav-edit" aria-pressed={editing} onClick={() => setEditing((v) => !v)}>
        {editing ? 'Fine' : '☆ Scegli i preferiti'}
      </button>
    </nav>
  );
}
