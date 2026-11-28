import React from 'react';
import QuoteBuilder from './quote/QuoteBuilder';

onConvertToDico={(libretto) => {
  const nextNum = computeNextDicoNumber(dicos);
  const newDico = createDicoFromLibretto(libretto, nextNum);
  setActiveDico(newDico);
  setActiveSection('dico'); // usa il nome del tuo state/route per aprire la tab Di.Co.
}}

export default function App() {
  return (
    <div className="tp-shell">
      <QuoteBuilder />
    </div>
  );
}
