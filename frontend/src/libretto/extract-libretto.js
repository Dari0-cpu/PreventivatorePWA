// frontend/api/extract-libretto.js
export const config = {
  api: {
    bodyParser: {
      sizeLimit: '4mb',
    },
  },
};

const SYSTEM_PROMPT = `Sei un tecnico termotecnico esperto in libretti di impianto di climatizzazione (Regione Lazio R.R. 30/2020 - D.M. 10/02/2014).
Analizza TUTTE le foto di targhette tecniche ricevute. Ogni foto può raffigurare:
- Unità esterna / Pompa di calore / Climatizzatore / Gruppo frigo (type: "macchina_frigo") -> Scheda 4.4
- Unità interna / Split / Ventilconvettore / Canalizzato (type: "unita_interna") -> Scheda 7
- Caldaia / Generatore termico a combustione (type: "caldaia") -> Scheda 4.1

Estrai i dati tecnici con la massima precisione. Se un dato non è leggibile o assente, lascia stringa vuota "".
Se la potenza è espressa in BTU/h, convertila in kW (1 kW = 3412 BTU/h) arrotondando a 2 decimali.

Se la potenza è espressa in BTU/h, convertila in kW (1 kW = 3412 BTU/h) arrotondando a 2 decimali.
Per "potenza_assorbita_frigo_kw" e "potenza_assorbita_risc_kw" inserisci SOLO la potenza elettrica assorbita NOMINALE (Rated / Nominal input), convertita da W a kW se espressa in Watt (es. 1450 W -> "1.45"). NON usare la potenza massima (Max input): se in targhetta compare solo la potenza massima, lascia stringa vuota "".
Nei codici modello e matricole presta massima attenzione a distinguere lo zero "0" dalla lettera "O".

Per il campo "tipologia" in "unita_interne", usa se possibile uno di questi valori esatti:
"Split a parete", "Canalizzato", "Cassetta a soffitto", "Console / Pavimento", "Soffitto / Pavimento", "Ventilconvettore (Fancoil)".
Se dalla targhetta non risulta chiaramente che è canalizzato, cassetta o fancoil, imposta "Split a parete" (non inventare diciture miste come "Canalizzato / Unità interna").

Restituisci ESCLUSIVAMENTE un JSON valido con questa struttura esatta:
{
  "macchine_frigo": [
    {
      "fabbricante": "",
      "modello": "",
      "matricola": "",
      "anno_fabbricazione": "",
      "tipologia_ciclo": "Compressione di vapore a motore elettrico",
      "sorgente_esterna": "Aria",
      "fluido_utenze": "Aria",
      "potenza_frigorifera_kw": "",
      "potenza_termica_kw": "",
      "potenza_assorbita_frigo_kw": "",
      "potenza_assorbita_risc_kw": "",
      "fluido_frigorigeno": "",
      "carica_refrigerante_kg": "",
      "gwp": "",
      "num_circuiti": "1",
      "alimentazione": "",
      "note": ""
    }
  ],
  "unita_interne": [
    {
      "locale": "",
      "tipologia": "Split a parete",
      "fabbricante": "",
      "modello": "",
      "matricola": "",
      "potenza_frigo_kw": "",
      "potenza_termica_kw": ""
    }
  ],
  "caldaie": [
    {
      "fabbricante": "",
      "modello": "",
      "matricola": "",
      "anno_fabbricazione": "",
      "combustibile": "",
      "potenza_termica_utile_kw": "",
      "fluido_termovettore": "Acqua calda"
    }
  ],
  "avvisi": []
}`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey =
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.VITE_GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error:
        'Chiave Gemini non trovata nelle Environment Variables di Vercel (attesa: GEMINI_API_KEY).',
    });
  }

  try {
    const { images = [] } = req.body || {};
    if (!Array.isArray(images) || images.length === 0) {
      return res.status(400).json({ error: 'Nessuna immagine ricevuta.' });
    }

    const parts = [
      {
        text: `${SYSTEM_PROMPT}\n\nAnalizza queste ${images.length} targhette ed estrai ogni macchina distinta.`,
      },
    ];

    images.forEach((img, idx) => {
      if (!img?.base64) return;
      parts.push({ text: `--- FOTO TARGHETTA ${idx + 1} (${img.name || 'immagine'}) ---` });
      parts.push({
        inlineData: {
          mimeType: img.mimeType || 'image/jpeg',
          data: img.base64,
        },
      });
    });

    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      apiKey,
    )}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });

    const payload = await response.json();

    if (!response.ok) {
      const msg = payload?.error?.message || `Errore Gemini HTTP ${response.status}`;
      return res.status(response.status).json({ error: msg });
    }

    const rawText =
      payload?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '{}';

    const cleanedJson = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();

    const parsed = JSON.parse(cleanedJson);

    return res.status(200).json({
      macchine_frigo: Array.isArray(parsed.macchine_frigo) ? parsed.macchine_frigo : [],
      unita_interne: Array.isArray(parsed.unita_interne) ? parsed.unita_interne : [],
      caldaie: Array.isArray(parsed.caldaie) ? parsed.caldaie : [],
      avvisi: Array.isArray(parsed.avvisi) ? parsed.avvisi : [],
    });
  } catch (err) {
    console.error('extract-libretto error:', err);
    return res.status(500).json({
      error: err?.message || 'Errore durante l’analisi delle targhette con Gemini.',
    });
  }
}