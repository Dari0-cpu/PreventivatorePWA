// frontend/api/extract-libretto.js
export const config = {
  api: {
    bodyParser: {
      sizeLimit: '4mb',
    },
  },
};

const DEFAULT_MODEL_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
];

const SYSTEM_PROMPT = `Sei un tecnico termotecnico esperto in libretti di impianto di climatizzazione (Regione Lazio R.R. 30/2020 - D.M. 10/02/2014).
Analizza TUTTE le foto di targhette tecniche ricevute. Ogni foto può raffigurare:
- Unità esterna / Pompa di calore / Climatizzatore / Gruppo frigo (type: "macchina_frigo") -> Scheda 4.4
- Unità interna / Split / Ventilconvettore / Canalizzato (type: "unita_interna") -> Scheda 7
- Caldaia / Generatore termico a combustione (type: "caldaia") -> Scheda 4.1

Estrai i dati tecnici con la massima precisione. Se un dato non è leggibile o assente, lascia stringa vuota "".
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

function isFallbackError(status, message) {
  if ([404, 429, 500, 502, 503, 504].includes(status)) return true;
  return /high demand|overload|unavailable|try again|rate limit|resource exhausted|no longer available/i.test(
    String(message || ''),
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callGeminiModel({ model, apiKey, parts }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseMimeType: 'application/json',
        thinkingConfig: {
          thinkingLevel: 'low',
        },
      },
    }),
  });

  const payload = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, payload };
}

const MAX_IMAGES = 8;
const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** Verifica il token Supabase dell'utente chiamando l'endpoint Auth. */
async function verifyUser(req) {
  const header = String(req.headers?.authorization || '');
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return false;

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const anonKey =
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_KEY;
  if (!supabaseUrl || !anonKey) return null; // configurazione mancante

  try {
    const r = await fetch(`${supabaseUrl.replace(/\/$/, '')}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: anonKey },
    });
    return r.ok;
  } catch {
    return false;
  }
}

function validateImages(images) {
  if (!Array.isArray(images) || images.length === 0) return 'Nessuna immagine ricevuta.';
  if (images.length > MAX_IMAGES) return `Massimo ${MAX_IMAGES} immagini per richiesta.`;
  for (const img of images) {
    const mime = img?.mimeType || 'image/jpeg';
    if (!ALLOWED_MIME.has(mime)) return 'Tipo di immagine non supportato.';
    if (typeof img?.base64 !== 'string' || !img.base64) return 'Immagine non valida.';
    if (!/^[A-Za-z0-9+/=]+$/.test(img.base64)) return 'Immagine non valida.';
    if ((img.base64.length * 3) / 4 > MAX_IMAGE_BYTES) {
      return 'Immagine troppo grande (massimo 1,5 MB).';
    }
  }
  return '';
}

function parseModelJson(payload) {
  const rawText =
    payload?.candidates?.[0]?.content?.parts
      ?.filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('')
      .trim() || '';
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const authed = await verifyUser(req);
  if (authed === null) {
    return res.status(500).json({ error: 'Configurazione Supabase mancante sul server.' });
  }
  if (!authed) {
    return res.status(401).json({ error: 'Non autorizzato. Effettua di nuovo il login.' });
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

  const { images } = req.body || {};
  const invalid = validateImages(images);
  if (invalid) {
    return res.status(400).json({ error: invalid });
  }

  // Il nome del file NON entra nel prompt (evita prompt injection).
  const parts = [
    {
      text: `${SYSTEM_PROMPT}\n\nAnalizza queste ${images.length} targhette ed estrai ogni macchina distinta.`,
    },
  ];
  images.forEach((img, idx) => {
    parts.push({ text: `--- FOTO TARGHETTA ${idx + 1} ---` });
    parts.push({
      inlineData: { mimeType: img.mimeType || 'image/jpeg', data: img.base64 },
    });
  });

  const envModel = (process.env.GEMINI_MODEL || '').trim();
  const modelsToTry = envModel
    ? [envModel, ...DEFAULT_MODEL_CHAIN.filter((m) => m !== envModel)]
    : DEFAULT_MODEL_CHAIN;

  let lastErrorMessage = 'Tutti i modelli Gemini sono temporaneamente non disponibili.';

  for (let i = 0; i < modelsToTry.length; i += 1) {
    const model = modelsToTry[i];
    let result;
    try {
      result = await callGeminiModel({ model, apiKey, parts });
    } catch (err) {
      lastErrorMessage = `[${model}] ${err?.message || 'Errore di rete'}`;
      continue;
    }
    const { ok, status, payload } = result;

    if (ok) {
      const parsed = parseModelJson(payload);
      if (parsed) {
        return res.status(200).json({
          model_used: model,
          macchine_frigo: Array.isArray(parsed.macchine_frigo) ? parsed.macchine_frigo : [],
          unita_interne: Array.isArray(parsed.unita_interne) ? parsed.unita_interne : [],
          caldaie: Array.isArray(parsed.caldaie) ? parsed.caldaie : [],
          avvisi: Array.isArray(parsed.avvisi) ? parsed.avvisi : [],
        });
      }
      // JSON non valido: prova il modello successivo
      lastErrorMessage = `[${model}] Risposta non valida dal modello.`;
    } else {
      const msg = payload?.error?.message || `Errore Gemini HTTP ${status}`;
      lastErrorMessage = `[${model}] ${msg}`;
      if (!isFallbackError(status, msg)) {
        return res.status(status).json({ error: lastErrorMessage });
      }
    }

    if (i < modelsToTry.length - 1) await sleep(350);
  }

  console.error('extract-libretto: tutti i modelli falliti:', lastErrorMessage);
  return res.status(502).json({
    error: `${lastErrorMessage} — Riprova tra qualche secondo.`,
  });
}
