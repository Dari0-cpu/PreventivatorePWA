import { describe, expect, it } from 'vitest';
import { computeInterventoTotals } from './interventoModel';

describe('computeInterventoTotals', () => {
  it('calcola manodopera, materiali, imponibile e IVA', () => {
    const t = computeInterventoTotals({
      ore_lavorate_manuali: '2',
      num_tecnici: 2,
      economico: {
        diritto_chiamata: '30',
        tariffa_oraria: '35,50',
        iva_percentuale: '22',
      },
      materiali: [
        { quantita: '2', prezzo_unitario: '10,10' },
        { quantita: '1', prezzo_unitario: '5' },
      ],
    });
    expect(t.oreTotaliUomo).toBe(4);
    expect(t.totManodopera).toBe(142);
    expect(t.totMateriali).toBe(25.2);
    expect(t.imponibile).toBe(197.2);
    expect(t.importoIva).toBe(43.38);
    expect(t.totaleIvato).toBe(240.58);
  });

  it('IVA 22% su 18,25 = 4,02', () => {
    const t = computeInterventoTotals({
      economico: { diritto_chiamata: '18,25', iva_percentuale: '22' },
    });
    expect(t.imponibile).toBe(18.25);
    expect(t.importoIva).toBe(4.02);
    expect(t.totaleIvato).toBe(22.27);
  });

  it('arrotonda ogni riga materiale prima della somma', () => {
    const t = computeInterventoTotals({
      economico: {},
      materiali: [
        { quantita: '3', prezzo_unitario: '1,005' },
        { quantita: '3', prezzo_unitario: '1,005' },
      ],
    });
    expect(t.totMateriali).toBe(6.04);
  });

  it('"1.250" è mille duecentocinquanta', () => {
    const t = computeInterventoTotals({
      economico: { diritto_chiamata: '1.250' },
      materiali: [{ quantita: '1', prezzo_unitario: '1.250,50' }],
    });
    expect(t.chiamata).toBe(1250);
    expect(t.totMateriali).toBe(1250.5);
    expect(t.imponibile).toBe(2500.5);
  });

  it('intervento vuoto = tutto zero', () => {
    const t = computeInterventoTotals({});
    expect(t.imponibile).toBe(0);
    expect(t.totaleIvato).toBe(0);
    expect(t.numTecnici).toBe(1);
  });
});

describe('computeInterventoTotals - ore', () => {
  it('le ore manuali sono una misura: "1.250" = 1,25 h', () => {
    const t = computeInterventoTotals({
      ore_lavorate_manuali: '1.250',
      economico: { tariffa_oraria: '40' },
    });
    expect(t.oreSingoloTecnico).toBe(1.25);
    expect(t.totManodopera).toBe(50);
  });
});
