const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const SAMPLE_RATE = 24000;
const MAX_CACHE_ENTRIES = 64;

export const NEURAL_VOICE_CATALOG = Object.freeze({
  narrator: [
    { id: 'bm_george', label: 'George (British · Classic Gothic)' },
    { id: 'bm_fable', label: 'Fable (British · Warm Storyteller)' },
    { id: 'bf_emma', label: 'Emma (British · Poised Literary)' },
    { id: 'af_heart', label: 'Heart (American · Intimate Warmth)' },
  ],
  male: [
    { id: 'am_michael', label: 'Michael (American · Smooth Baritone)' },
    { id: 'am_fenrir', label: 'Fenrir (American · Deep & Commanding)' },
    { id: 'bm_george', label: 'George (British · Aristocratic Dark)' },
    { id: 'bm_fable', label: 'Fable (British · Velvet Tension)' },
    { id: 'am_puck', label: 'Puck (American · Sharp & Playful)' },
    { id: 'bm_lewis', label: 'Lewis (British · Low Gravel)' },
    { id: 'am_adam', label: 'Adam (American · Measured Tone)' },
  ],
  female: [
    { id: 'af_heart', label: 'Heart (American · Most Natural)' },
    { id: 'af_bella', label: 'Bella (American · Warm & Expressive)' },
    { id: 'af_nicole', label: 'Nicole (American · Soft & Whispered)' },
    { id: 'bf_emma', label: 'Emma (British · Refined & Emotional)' },
    { id: 'af_sarah', label: 'Sarah (American · Gentle Alto)' },
    { id: 'af_aoede', label: 'Aoede (American · Rich & Lyrical)' },
    { id: 'bf_isabella', label: 'Isabella (British · Velvet Classic)' },
  ],
});

const VOICE_DISPLAY_MAP = Object.freeze({
  af_heart: 'Heart · Natural HD',
  af_bella: 'Bella · Expressive HD',
  af_nicole: 'Nicole · Intimate HD',
  af_sarah: 'Sarah · Gentle HD',
  af_aoede: 'Aoede · Lyrical HD',
  bf_emma: 'Emma · British HD',
  bf_isabella: 'Isabella · British HD',
  bm_george: 'George · Gothic HD',
  bm_fable: 'Fable · Storyteller HD',
  bm_lewis: 'Lewis · British HD',
  am_michael: 'Michael · Baritone HD',
  am_fenrir: 'Fenrir · Commanding HD',
  am_puck: 'Puck · Sharp HD',
  am_adam: 'Adam · Measured HD',
});

const AUTO_MALE_POOL = ['am_michael', 'am_fenrir', 'bm_george', 'bm_fable', 'am_puck'];
const AUTO_FEMALE_POOL = ['af_heart', 'af_bella', 'af_nicole', 'bf_emma', 'af_sarah'];

let ttsInstance = null;
let loadPromise = null;
const progressListeners = new Set();
const audioUrlCache = new Map();
const inFlightSynth = new Map();
const fileProgress = new Map();

let currentStatus = {
  ready: false,
  loading: false,
  percent: 0,
  detail: '',
  error: null,
};

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function notifyProgress(patch) {
  currentStatus = { ...currentStatus, ...patch };
  for (const fn of progressListeners) {
    try {
      fn({ ...currentStatus });
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function getNeuralStatus() {
  return { ...currentStatus };
}

export function hasNeuralEngineLoaded() {
  return Boolean(ttsInstance);
}

export function getNeuralVoiceLabel(voiceId) {
  return VOICE_DISPLAY_MAP[voiceId] || 'Neural HD Voice';
}

export function pickNeuralVoiceForLine(line, neuralPrefs, role) {
  const speaker = String(line?.speaker || 'Narrator').trim().toLowerCase();
  const hash = hashString(speaker);

  let voiceId = '';
  if (role === 'narrator' && neuralPrefs?.narrator) {
    voiceId = neuralPrefs.narrator;
  } else if (role === 'male' && neuralPrefs?.male) {
    voiceId = neuralPrefs.male;
  } else if (role === 'female' && neuralPrefs?.female) {
    voiceId = neuralPrefs.female;
  }

  if (!voiceId || !VOICE_DISPLAY_MAP[voiceId]) {
    if (role === 'male') {
      voiceId = AUTO_MALE_POOL[hash % AUTO_MALE_POOL.length];
    } else if (role === 'female') {
      voiceId = AUTO_FEMALE_POOL[hash % AUTO_FEMALE_POOL.length];
    } else {
      voiceId = 'bm_george';
    }
  }

  // Subtle natural speaking-rate tuning per role
  let baseRate = 0.96;
  if (role === 'male') {
    baseRate = [0.92, 0.95, 0.98][hash % 3];
  } else if (role === 'female') {
    baseRate = [0.96, 0.99, 1.01][hash % 3];
  }

  return {
    voiceId,
    baseRate,
    personaLabel: getNeuralVoiceLabel(voiceId),
  };
}

function handleTransformersProgress(evt) {
  if (!evt || typeof evt !== 'object') return;
  const fileKey = String(evt.file || evt.name || 'model');

  if (evt.status === 'progress' && typeof evt.loaded === 'number' && typeof evt.total === 'number' && evt.total > 0) {
    fileProgress.set(fileKey, { loaded: evt.loaded, total: evt.total });
    let sumLoaded = 0;
    let sumTotal = 0;
    for (const item of fileProgress.values()) {
      sumLoaded += item.loaded;
      sumTotal += item.total;
    }
    const pct = sumTotal > 0 ? Math.min(99, Math.round((sumLoaded / sumTotal) * 100)) : 0;
    const loadedMb = (sumLoaded / 1048576).toFixed(0);
    const totalMb = (sumTotal / 1048576).toFixed(0);
    notifyProgress({
      loading: true,
      ready: false,
      percent: pct,
      detail: totalMb > 0 ? `Downloading human voice model (${loadedMb}/${totalMb} MB)...` : `Downloading human voice model (${pct}%)...`,
      error: null,
    });
  } else if (evt.status === 'done') {
    const existing = fileProgress.get(fileKey);
    if (existing) {
      fileProgress.set(fileKey, { loaded: existing.total, total: existing.total });
    }
  } else if (evt.status === 'ready') {
    notifyProgress({
      loading: false,
      ready: true,
      percent: 100,
      detail: 'Human AI voices ready',
      error: null,
    });
  }
}

export async function loadNeuralEngine(onProgress) {
  if (onProgress) {
    progressListeners.add(onProgress);
    onProgress({ ...currentStatus });
  }

  if (ttsInstance) {
    return ttsInstance;
  }

  if (!loadPromise) {
    fileProgress.clear();
    notifyProgress({
      loading: true,
      ready: false,
      percent: 3,
      detail: 'Preparing free human AI voice engine...',
      error: null,
    });

    loadPromise = (async () => {
      try {
        const mod = await import('kokoro-js');
        const KokoroTTS = mod.KokoroTTS;
        if (!KokoroTTS || typeof KokoroTTS.from_pretrained !== 'function') {
          throw new Error('Neural voice module failed to initialize.');
        }

        const instance = await KokoroTTS.from_pretrained(MODEL_ID, {
          dtype: 'q8',
          device: 'wasm',
          progress_callback: handleTransformersProgress,
        });

        ttsInstance = instance;
        notifyProgress({
          loading: false,
          ready: true,
          percent: 100,
          detail: 'Human AI voices ready (cached in browser)',
          error: null,
        });
        return instance;
      } catch (err) {
        loadPromise = null;
        const msg = err?.message || 'Could not load neural voice model.';
        notifyProgress({
          loading: false,
          ready: false,
          percent: 0,
          detail: '',
          error: msg,
        });
        throw err;
      }
    })();
  }

  try {
    return await loadPromise;
  } finally {
    if (onProgress) {
      progressListeners.delete(onProgress);
    }
  }
}

function splitForNeuralSpeech(text, maxLen = 210) {
  const cleaned = String(text || '')
    .replace(/\u2014/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return [];

  const rawSentences = cleaned.match(/[^.!?]+[.!?…]+|[^.!?]+$/g) || [cleaned];
  const segments = [];

  for (const raw of rawSentences) {
    const s = raw.trim();
    if (!s) continue;
    const pauseAfterMs = /\.\.\.$|…$/.test(s)
      ? 380
      : /[?]$/.test(s)
        ? 300
        : /[!]$/.test(s)
          ? 270
          : 230;

    if (s.length <= maxLen) {
      segments.push({ text: s, pauseAfterMs });
      continue;
    }

    const parts = s.split(/(?<=[,;:])\s+/);
    let current = '';
    for (const part of parts) {
      if ((current + ' ' + part).trim().length <= maxLen) {
        current = (current + ' ' + part).trim();
      } else {
        if (current) segments.push({ text: current, pauseAfterMs: 160 });
        if (part.length <= maxLen) {
          current = part;
        } else {
          const words = part.split(/\s+/);
          current = '';
          for (const w of words) {
            if ((current + ' ' + w).trim().length <= maxLen) {
              current = (current + ' ' + w).trim();
            } else {
              if (current) segments.push({ text: current, pauseAfterMs: 110 });
              current = w;
            }
          }
        }
      }
    }
    if (current) segments.push({ text: current, pauseAfterMs });
  }

  return segments;
}

function encodeWavBlob(floatSamples, sampleRate = SAMPLE_RATE) {
  const len = floatSamples.length;
  const buffer = new ArrayBuffer(44 + len * 2);
  const view = new DataView(buffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + len * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, len * 2, true);

  let offset = 44;
  for (let i = 0; i < len; i += 1) {
    const s = Math.max(-1, Math.min(1, floatSamples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function storeInCache(key, url) {
  if (audioUrlCache.has(key)) {
    const existing = audioUrlCache.get(key);
    audioUrlCache.delete(key);
    audioUrlCache.set(key, existing);
    return existing;
  }
  if (audioUrlCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = audioUrlCache.keys().next().value;
    const oldUrl = audioUrlCache.get(oldestKey);
    audioUrlCache.delete(oldestKey);
    if (oldUrl) {
      try {
        URL.revokeObjectURL(oldUrl);
      } catch {
        // Ignore revoke errors
      }
    }
  }
  audioUrlCache.set(key, url);
  return url;
}

export async function synthesizeLineAudio(text, voiceId, speed = 1.0, onProgress = null) {
  const safeSpeed = Math.max(0.75, Math.min(1.4, Number(speed) || 1.0));
  const cleanText = String(text || '').trim();
  if (!cleanText) return null;

  const cacheKey = `${voiceId}|${safeSpeed.toFixed(2)}|${cleanText}`;
  if (audioUrlCache.has(cacheKey)) {
    const cachedUrl = audioUrlCache.get(cacheKey);
    audioUrlCache.delete(cacheKey);
    audioUrlCache.set(cacheKey, cachedUrl);
    return cachedUrl;
  }

  if (inFlightSynth.has(cacheKey)) {
    return inFlightSynth.get(cacheKey);
  }

  const job = (async () => {
    const tts = await loadNeuralEngine(onProgress);
    const segments = splitForNeuralSpeech(cleanText);
    if (segments.length === 0) return null;

    const pcmParts = [];
    let totalSamples = 0;

    for (let i = 0; i < segments.length; i += 1) {
      const seg = segments[i];
      const result = await tts.generate(seg.text, {
        voice: voiceId,
        speed: safeSpeed,
      });

      const rawSamples = result?.audio;
      if (rawSamples && rawSamples.length > 0) {
        // Trim very small leading/trailing dead air gently while keeping soft decay
        pcmParts.push(rawSamples);
        totalSamples += rawSamples.length;
      }

      if (i < segments.length - 1) {
        const pauseSamples = Math.round((seg.pauseAfterMs / 1000) * SAMPLE_RATE);
        if (pauseSamples > 0) {
          pcmParts.push(new Float32Array(pauseSamples));
          totalSamples += pauseSamples;
        }
      }
    }

    if (totalSamples === 0) return null;

    const merged = new Float32Array(totalSamples);
    let cursor = 0;
    for (const part of pcmParts) {
      merged.set(part, cursor);
      cursor += part.length;
    }

    const blob = encodeWavBlob(merged, SAMPLE_RATE);
    const url = URL.createObjectURL(blob);
    return storeInCache(cacheKey, url);
  })();

  inFlightSynth.set(cacheKey, job);
  try {
    return await job;
  } finally {
    inFlightSynth.delete(cacheKey);
  }
}
