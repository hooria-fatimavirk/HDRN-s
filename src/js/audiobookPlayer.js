import { escapeHtml, icon, skullCrestSvg } from './icons.js';
import {
  NEURAL_VOICE_CATALOG,
  getNeuralStatus,
  hasNeuralEngineLoaded,
  loadNeuralEngine,
  pickNeuralVoiceForLine,
  synthesizeLineAudio,
} from './neuralVoiceEngine.js';

const SPEEDS = [0.85, 1.0, 1.15, 1.35];
const VOICE_PREFS_KEY = 'hdrns_voice_prefs';

const FEMALE_NAME_HINT =
  /(samantha|serena|karen|moira|aria|jenny|sonia|libby|ava|emma|zira|victoria|tessa|allison|susan|fiona|veena|kate|martha|hazel|heera|kalpana|eva|maya|clara|female|woman|girl|uk english female|us english female)/i;
const MALE_NAME_HINT =
  /(daniel|oliver|arthur|ryan|guy|davis|christopher|andrew|brian|eric|david|mark|aaron|george|james|richard|ravi|hemant|prabhat|alex|tom|lee|malcolm|gordon|male|man|boy|uk english male|us english male)/i;
const QUALITY_HINT =
  /(natural|neural|online|enhanced|premium|wavenet|studio|multilingual|siri|google)/i;
const ROBOTIC_VOICE_BLACKLIST =
  /(espeak|festival|mbrola|compact|albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|\bfred\b|good news|hysterical|jester|junior|kathy|organ|ralph|superstar|trinoids|whisper|wobble|zarvox|\beddy\b|\bflo\b|grandma|grandpa|\breed\b|rocko|sandy|shelley)/i;

function loadVoicePrefs() {
  const defaults = {
    mode: 'neural', // 'neural' (free local AI HD voices) or 'instant' (tuned browser voices)
    narrator: '',
    male: '',
    female: '',
    neuralNarrator: '',
    neuralMale: '',
    neuralFemale: '',
  };
  try {
    const raw = localStorage.getItem(VOICE_PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const mode = parsed?.mode === 'instant' ? 'instant' : 'neural';
    return {
      mode,
      narrator: String(parsed?.narrator || ''),
      male: String(parsed?.male || ''),
      female: String(parsed?.female || ''),
      neuralNarrator: String(parsed?.neuralNarrator || ''),
      neuralMale: String(parsed?.neuralMale || ''),
      neuralFemale: String(parsed?.neuralFemale || ''),
    };
  } catch {
    return defaults;
  }
}

function saveVoicePrefs(prefs) {
  try {
    localStorage.setItem(
      VOICE_PREFS_KEY,
      JSON.stringify({
        mode: prefs.mode === 'instant' ? 'instant' : 'neural',
        narrator: prefs.narrator || '',
        male: prefs.male || '',
        female: prefs.female || '',
        neuralNarrator: prefs.neuralNarrator || '',
        neuralMale: prefs.neuralMale || '',
        neuralFemale: prefs.neuralFemale || '',
      }),
    );
  } catch {
    // Ignore storage restrictions
  }
}

function inferVoiceRole(line) {
  if (line?.voiceRole) return line.voiceRole;
  const s = String(line?.speaker || '').toLowerCase();
  if (s.includes('narrator') || s.includes('prologue')) return 'narrator';
  if (
    /(glyndon|adeline|addie|stella|aly|cecily|elena|morana|sloane|isabella|erika|blakely|aria|ava|mia|annika|elsa|lia|bridget|jules|vivian|alessandra|sawyer|sibby|banks|winter|emory|tiernan|sin|avery|ashtyn|gianna|mila|valentina|leona|aida|nessa|corvina|lark|livvie|tess|bennett|claire|nina|heroine|she)/i.test(
      s,
    )
  ) {
    return 'female';
  }
  return 'male';
}

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function isHighQualityBrowserVoice(v) {
  if (!v) return false;
  return QUALITY_HINT.test(String(v.name || ''));
}

function rankVoice(v) {
  let score = 0;
  const lang = String(v.lang || '').toLowerCase();
  const name = String(v.name || '');

  if (ROBOTIC_VOICE_BLACKLIST.test(name)) {
    score -= 100;
  }

  if (lang.startsWith('en-gb')) score += 40;
  else if (lang.startsWith('en-us')) score += 38;
  else if (lang.startsWith('en')) score += 32;

  if (/natural|neural|online/i.test(name)) score += 45;
  if (/enhanced|premium|siri/i.test(name)) score += 32;
  if (/google/i.test(name) && /uk english|us english/i.test(name)) score += 28;
  if (/aria|ryan|sonia|davis|guy|libby|andrew|brian|emma|ava|samantha|daniel|serena|oliver|moira/i.test(name)) {
    score += 20;
  }
  if (QUALITY_HINT.test(name)) score += 16;
  if (v.default) score += 2;
  return score;
}

function getSortedVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const raw = window.speechSynthesis.getVoices() || [];
  const en = raw.filter((v) => String(v.lang || '').toLowerCase().startsWith('en'));
  const pool = en.length > 0 ? en : raw;
  const clean = pool.filter((v) => !ROBOTIC_VOICE_BLACKLIST.test(String(v.name || '')));
  const finalPool = clean.length > 0 ? clean : pool;
  return [...finalPool].sort((a, b) => rankVoice(b) - rankVoice(a));
}

function shortVoiceLabel(voice) {
  if (!voice) return 'Default System Voice';
  return String(voice.name || voice.voiceURI || 'Voice')
    .replace(/Microsoft\s+/i, '')
    .replace(/Online \(Natural\)\s*-?\s*/i, '')
    .replace(/Google\s+/i, '')
    .replace(/\s*\(United States\)|\s*\(United Kingdom\)/gi, '')
    .trim();
}

function pickBrowserVoiceForLine(line, voices, prefs) {
  const role = inferVoiceRole(line);
  const cleanSpeaker = String(line?.speaker || 'Narrator').trim();
  const hash = hashString(cleanSpeaker.toLowerCase());

  const findByUri = (uri) =>
    uri ? voices.find((v) => v.voiceURI === uri || v.name === uri) : null;

  let chosen = null;
  if (role === 'narrator' && prefs.narrator) {
    chosen = findByUri(prefs.narrator);
  } else if (role === 'male' && prefs.male) {
    chosen = findByUri(prefs.male);
  } else if (role === 'female' && prefs.female) {
    chosen = findByUri(prefs.female);
  }

  const males = voices.filter(
    (v) => MALE_NAME_HINT.test(v.name) && !FEMALE_NAME_HINT.test(v.name),
  );
  const females = voices.filter((v) => FEMALE_NAME_HINT.test(v.name));

  if (!chosen && voices.length > 0) {
    if (role === 'male') {
      const pool = males.length > 0 ? males : voices;
      chosen = pool[hash % pool.length];
    } else if (role === 'female') {
      const pool = females.length > 0 ? females : voices;
      chosen = pool[hash % pool.length];
    } else {
      chosen = voices[0];
    }
  }

  const hasNaturalQuality = isHighQualityBrowserVoice(chosen);
  const hasSeparateGenderVoices = males.length > 0 && females.length > 0;

  // Keep pitch close to 1.0 so natural voices NEVER sound warped or robotic.
  let baseRate = 0.94;
  let pitch = 0.99;
  let styleTag = 'Gothic Narrator';

  if (role === 'male') {
    const maleRates = [0.91, 0.94, 0.96];
    baseRate = maleRates[hash % maleRates.length];
    if (hasNaturalQuality || hasSeparateGenderVoices) {
      pitch = [0.95, 0.97, 0.98][hash % 3];
    } else {
      pitch = [0.89, 0.91, 0.93][hash % 3];
    }
    styleTag = hash % 2 === 0 ? 'Brooding Baritone' : 'Low Nocturne';
  } else if (role === 'female') {
    const femaleRates = [0.95, 0.98, 1.0];
    baseRate = femaleRates[hash % femaleRates.length];
    if (hasNaturalQuality || hasSeparateGenderVoices) {
      pitch = [1.0, 1.02, 1.03][hash % 3];
    } else {
      pitch = [1.04, 1.06, 1.08][hash % 3];
    }
    styleTag = hash % 2 === 0 ? 'Intimate Alto' : 'Velvet Soprano';
  } else if (!hasNaturalQuality) {
    pitch = 0.97;
  }

  return {
    voice: chosen || null,
    baseRate,
    pitch,
    personaLabel: chosen ? `${shortVoiceLabel(chosen)} · ${styleTag}` : styleTag,
  };
}

function splitIntoNaturalSegments(text, maxLen = 190) {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  // Break at sentences, ellipses, and em-dashes so speech breathes naturally
  const rough = cleaned
    .split(/(?<=[.!?…])\s+|\s*(?:—|--)\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  const segments = [];
  for (const part of rough) {
    if (part.length <= maxLen) {
      const isEllipsis = /(\.\.\.|…)$/.test(part);
      const isQuestion = /\?$/.test(part);
      const isExclaim = /!$/.test(part);
      const isSoftClause = /[,;:]$/.test(part);
      const pauseAfterMs = isEllipsis
        ? 380
        : isQuestion
          ? 300
          : isExclaim
            ? 260
            : isSoftClause
              ? 180
              : 240;
      const rateDelta = isEllipsis ? -0.04 : isExclaim ? 0.03 : 0;
      const pitchDelta = isQuestion ? 0.025 : isEllipsis ? -0.015 : 0;
      segments.push({ text: part, pauseAfterMs, rateDelta, pitchDelta });
      continue;
    }

    const clauses = part.split(/(?<=[,;:])\s+/);
    let current = '';
    for (const c of clauses) {
      if ((current + ' ' + c).trim().length <= maxLen) {
        current = (current + ' ' + c).trim();
      } else {
        if (current) {
          segments.push({ text: current, pauseAfterMs: 170, rateDelta: 0, pitchDelta: 0 });
        }
        current = c;
      }
    }
    if (current) {
      segments.push({ text: current, pauseAfterMs: 220, rateDelta: 0, pitchDelta: 0 });
    }
  }
  return segments;
}

export function renderBookCoverHtml(novel, extraClass = '') {
  const styleClass = `book-cover--${novel.coverStyle || 'crimson-leather'}`;
  if (novel.coverImage) {
    return `<div class="book-cover ${styleClass} ${extraClass}">
      <img src="${escapeHtml(novel.coverImage)}" alt="${escapeHtml(novel.title)} by ${escapeHtml(novel.author)} cover" referrerpolicy="no-referrer" class="book-cover-img" />
      <div class="book-cover-scrim"></div>
      <div class="book-cover-caption">
        <p style="font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#c7b7b0">${escapeHtml(novel.author)}</p>
        <h3 class="font-serif" style="font-size:1.25rem;font-weight:600;color:#f4ece4;line-height:1.2;margin-top:2px">${escapeHtml(novel.title)}</h3>
      </div>
    </div>`;
  }

  return `<div class="book-cover ${styleClass} ${extraClass}">
    <div class="book-cover-frame"></div>
    <div class="book-cover-top">
      <span>Edition</span>
      <span style="color:var(--cover-accent)">${skullCrestSvg()}</span>
    </div>
    <div class="book-cover-center">
      <div class="book-cover-divider"></div>
      <h3 class="book-cover-title">${escapeHtml(novel.title)}</h3>
      <div class="book-cover-divider"></div>
    </div>
    <p class="book-cover-author">${escapeHtml(novel.author)}</p>
  </div>`;
}

export function createAudiobookController({ rootEl, onProgressChange, onStateChange }) {
  const speechSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window;

  const prefs = loadVoicePrefs();
  saveVoicePrefs(prefs);

  const audioEl = new Audio();
  audioEl.preload = 'auto';

  let pauseTimer = null;

  const state = {
    novel: null,
    chapterIndex: 0,
    lineIndex: 0,
    isPlaying: false,
    isSynthesizing: false,
    audioError: null,
    activePersonaLabel: null,
    isMuted: false,
    speed: 1.0,
    minimized: false,
    requestSeq: 0,
    voices: getSortedVoices(),
    neuralStatus: getNeuralStatus(),
  };

  function getNeuralPrefsMap() {
    return {
      narrator: prefs.neuralNarrator,
      male: prefs.neuralMale,
      female: prefs.neuralFemale,
    };
  }

  function refreshVoices() {
    if (!speechSupported) return;
    const loaded = getSortedVoices();
    if (loaded.length > 0) {
      state.voices = loaded;
      if (state.novel && !state.minimized && prefs.mode === 'instant') {
        render();
      }
    }
  }

  if (speechSupported) {
    window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
  }

  function updateNeuralProgress(status) {
    const prevPct = state.neuralStatus?.percent;
    const prevReady = state.neuralStatus?.ready;
    const prevLoading = state.neuralStatus?.loading;
    const prevDetail = state.neuralStatus?.detail;
    state.neuralStatus = status;

    if (
      state.novel &&
      !state.minimized &&
      (prevPct !== status.percent ||
        prevReady !== status.ready ||
        prevLoading !== status.loading ||
        prevDetail !== status.detail)
    ) {
      const wrap = rootEl.querySelector('[data-neural-progress-box]');
      if (wrap) {
        const labelEl = wrap.querySelector('[data-neural-progress-label]');
        const pctEl = wrap.querySelector('[data-neural-progress-pct]');
        const fillEl = wrap.querySelector('[data-neural-progress-fill]');
        if (labelEl) labelEl.textContent = status.detail || 'Preparing human voices...';
        if (pctEl) pctEl.textContent = `${status.percent}%`;
        if (fillEl) fillEl.style.width = `${status.percent}%`;
        if (status.ready && !prevReady) {
          render();
        }
      } else {
        render();
      }
    }
  }

  function clearPauseTimer() {
    if (pauseTimer !== null) {
      clearTimeout(pauseTimer);
      pauseTimer = null;
    }
  }

  function stopAudioPlayback() {
    state.requestSeq += 1;
    state.isSynthesizing = false;
    clearPauseTimer();
    audioEl.onended = null;
    audioEl.onerror = null;
    try {
      audioEl.pause();
      audioEl.removeAttribute('src');
    } catch {
      // Ignore audio pause errors
    }
    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
  }

  function getLineVoiceInfo(line) {
    const role = inferVoiceRole(line);
    if (prefs.mode === 'neural') {
      return pickNeuralVoiceForLine(line, getNeuralPrefsMap(), role);
    }
    const voices = state.voices.length > 0 ? state.voices : getSortedVoices();
    return pickBrowserVoiceForLine(line, voices, prefs);
  }

  function getNextLineObject() {
    if (!state.novel) return null;
    const ch = state.novel.chapters[state.chapterIndex];
    if (!ch) return null;
    if (state.lineIndex < ch.lines.length - 1) {
      return ch.lines[state.lineIndex + 1];
    }
    const nextCh = state.novel.chapters[state.chapterIndex + 1];
    return nextCh?.lines?.[0] || null;
  }

  function prefetchNextNeuralLine() {
    if (prefs.mode !== 'neural' || !hasNeuralEngineLoaded()) return;
    const nextLine = getNextLineObject();
    if (!nextLine || !nextLine.text) return;
    const role = inferVoiceRole(nextLine);
    const spec = pickNeuralVoiceForLine(nextLine, getNeuralPrefsMap(), role);
    const targetSpeed = Math.max(0.78, Math.min(1.38, spec.baseRate * state.speed));
    synthesizeLineAudio(nextLine.text, spec.voiceId, targetSpeed).catch(() => {
      // Silent background prefetch
    });
  }

  function advanceToNextLine() {
    if (!state.novel || !state.isPlaying) return;
    const currentChapter = state.novel.chapters[state.chapterIndex] || state.novel.chapters[0];
    const lines = currentChapter?.lines || [];

    if (state.lineIndex < lines.length - 1) {
      state.lineIndex += 1;
    } else if (state.chapterIndex < state.novel.chapters.length - 1) {
      state.chapterIndex += 1;
      state.lineIndex = 0;
    } else {
      state.isPlaying = false;
      render();
      return;
    }

    onProgressChange?.(state.novel.id, state.chapterIndex, state.lineIndex);
    render();
    playCurrentLine();
  }

  function playLineWithBrowserSpeech(line, mySeq) {
    if (!speechSupported) {
      state.isPlaying = false;
      state.audioError =
        'Your browser does not support built-in voice narration. Please try Chrome, Edge, or Safari.';
      render();
      return;
    }

    const voices = state.voices.length > 0 ? state.voices : getSortedVoices();
    const spec = pickBrowserVoiceForLine(line, voices, prefs);
    state.activePersonaLabel = spec.personaLabel;
    state.isSynthesizing = false;
    render();

    const segments = splitIntoNaturalSegments(line.text);
    if (segments.length === 0) {
      advanceToNextLine();
      return;
    }

    const speakSegment = (segIdx) => {
      if (mySeq !== state.requestSeq || !state.isPlaying) return;
      const seg = segments[segIdx];
      const utterance = new SpeechSynthesisUtterance(seg.text);
      if (spec.voice) {
        utterance.voice = spec.voice;
        utterance.lang = spec.voice.lang || 'en-US';
      } else {
        utterance.lang = 'en-US';
      }
      utterance.rate = Math.max(
        0.65,
        Math.min(1.55, (spec.baseRate + seg.rateDelta) * state.speed),
      );
      utterance.pitch = Math.max(0.85, Math.min(1.12, spec.pitch + seg.pitchDelta));
      utterance.volume = state.isMuted ? 0 : 1;

      utterance.onend = () => {
        if (mySeq !== state.requestSeq || !state.isPlaying) return;
        if (segIdx < segments.length - 1) {
          pauseTimer = setTimeout(() => speakSegment(segIdx + 1), seg.pauseAfterMs);
        } else {
          pauseTimer = setTimeout(() => advanceToNextLine(), 260);
        }
      };

      utterance.onerror = (event) => {
        if (mySeq !== state.requestSeq) return;
        if (event.error === 'canceled' || event.error === 'interrupted') return;
        state.isPlaying = false;
        state.audioError = `Voice playback interrupted (${event.error || 'unknown'}). Click Play to resume.`;
        render();
      };

      window.speechSynthesis.speak(utterance);
    };

    speakSegment(0);
  }

  async function playLineWithNeuralVoice(line, mySeq) {
    const role = inferVoiceRole(line);
    const spec = pickNeuralVoiceForLine(line, getNeuralPrefsMap(), role);
    state.activePersonaLabel = spec.personaLabel;
    state.isSynthesizing = true;
    state.audioError = null;
    render();

    try {
      const targetSpeed = Math.max(0.78, Math.min(1.38, spec.baseRate * state.speed));
      const url = await synthesizeLineAudio(
        line.text,
        spec.voiceId,
        targetSpeed,
        updateNeuralProgress,
      );
      if (mySeq !== state.requestSeq || !state.isPlaying) return;
      if (!url) {
        advanceToNextLine();
        return;
      }

      state.isSynthesizing = false;
      render();

      audioEl.src = url;
      audioEl.volume = state.isMuted ? 0 : 1;
      audioEl.onended = () => {
        if (mySeq !== state.requestSeq || !state.isPlaying) return;
        pauseTimer = setTimeout(() => advanceToNextLine(), 240);
      };
      audioEl.onerror = () => {
        if (mySeq !== state.requestSeq) return;
        state.isPlaying = false;
        state.audioError = 'Could not play neural voice audio. Click Retry or switch to Instant Voice.';
        render();
      };

      await audioEl.play();
      prefetchNextNeuralLine();
    } catch (err) {
      if (mySeq !== state.requestSeq) return;
      console.warn('Human AI voice fallback to instant browser voice:', err);
      state.isSynthesizing = false;
      prefs.mode = 'instant';
      saveVoicePrefs(prefs);
      state.audioError =
        'Human AI voice download was unavailable right now — switched seamlessly to Instant Natural Voices.';
      playLineWithBrowserSpeech(line, mySeq);
    }
  }

  function playCurrentLine() {
    stopAudioPlayback();
    if (!state.novel || !state.isPlaying) return;

    const mySeq = state.requestSeq;
    const line = state.novel.chapters[state.chapterIndex]?.lines?.[state.lineIndex];
    if (!line) return;

    state.audioError = null;
    if (prefs.mode === 'neural') {
      playLineWithNeuralVoice(line, mySeq);
    } else {
      playLineWithBrowserSpeech(line, mySeq);
    }
  }

  async function previewRoleVoice(role) {
    stopAudioPlayback();
    state.isPlaying = false;
    state.audioError = null;

    const samples = {
      narrator: {
        speaker: 'Narrator',
        voiceRole: 'narrator',
        text: 'Candlelight trembled against the dark marble hall... as midnight finally struck.',
      },
      male: {
        speaker: 'Hero',
        voiceRole: 'male',
        text: 'You really thought you could run from me in the dark, little dove?',
      },
      female: {
        speaker: 'Heroine',
        voiceRole: 'female',
        text: 'I was never afraid of the shadows—only of how much I wanted to stay.',
      },
    };
    const sample = samples[role] || samples.narrator;
    const mySeq = state.requestSeq;

    if (prefs.mode === 'neural') {
      const spec = pickNeuralVoiceForLine(sample, getNeuralPrefsMap(), role);
      state.activePersonaLabel = spec.personaLabel;
      state.isSynthesizing = true;
      render();
      try {
        const targetSpeed = Math.max(0.78, Math.min(1.38, spec.baseRate * state.speed));
        const url = await synthesizeLineAudio(
          sample.text,
          spec.voiceId,
          targetSpeed,
          updateNeuralProgress,
        );
        if (mySeq !== state.requestSeq || !url) return;
        state.isSynthesizing = false;
        render();
        audioEl.src = url;
        audioEl.volume = state.isMuted ? 0 : 1;
        await audioEl.play();
      } catch (err) {
        if (mySeq !== state.requestSeq) return;
        console.warn('Preview fallback to instant voice:', err);
        state.isSynthesizing = false;
        state.audioError =
          'Human AI preview unavailable right now — playing Instant Natural Voice preview.';
        render();
        if (speechSupported) {
          const voices = state.voices.length > 0 ? state.voices : getSortedVoices();
          const fallbackSpec = pickBrowserVoiceForLine(sample, voices, prefs);
          const u = new SpeechSynthesisUtterance(sample.text);
          if (fallbackSpec.voice) u.voice = fallbackSpec.voice;
          u.rate = Math.max(0.65, Math.min(1.55, fallbackSpec.baseRate * state.speed));
          u.pitch = fallbackSpec.pitch;
          u.volume = state.isMuted ? 0 : 1;
          window.speechSynthesis.speak(u);
        }
      }
      return;
    }

    if (!speechSupported) return;
    const voices = state.voices.length > 0 ? state.voices : getSortedVoices();
    const spec = pickBrowserVoiceForLine(sample, voices, prefs);
    const segments = splitIntoNaturalSegments(sample.text);
    const speakSeg = (idx) => {
      if (mySeq !== state.requestSeq || idx >= segments.length) return;
      const seg = segments[idx];
      const utterance = new SpeechSynthesisUtterance(seg.text);
      if (spec.voice) {
        utterance.voice = spec.voice;
        utterance.lang = spec.voice.lang || 'en-US';
      } else {
        utterance.lang = 'en-US';
      }
      utterance.rate = Math.max(
        0.65,
        Math.min(1.55, (spec.baseRate + seg.rateDelta) * state.speed),
      );
      utterance.pitch = Math.max(0.85, Math.min(1.12, spec.pitch + seg.pitchDelta));
      utterance.volume = state.isMuted ? 0 : 1;
      utterance.onend = () => {
        if (mySeq !== state.requestSeq) return;
        pauseTimer = setTimeout(() => speakSeg(idx + 1), seg.pauseAfterMs);
      };
      window.speechSynthesis.speak(utterance);
    };
    speakSeg(0);
  }

  function open(novel, { startAudio = true, chapterIndex = 0, lineIndex = 0 } = {}) {
    stopAudioPlayback();
    if (speechSupported) {
      state.voices = getSortedVoices();
    }
    state.neuralStatus = getNeuralStatus();
    state.novel = novel;
    state.chapterIndex = Math.min(
      Math.max(0, chapterIndex),
      Math.max(0, novel.chapters.length - 1),
    );
    state.lineIndex = Math.max(0, lineIndex);
    state.isPlaying = Boolean(startAudio);
    state.audioError = null;
    state.activePersonaLabel = null;
    state.minimized = false;
    onProgressChange?.(novel.id, state.chapterIndex, state.lineIndex);
    onStateChange?.(true);
    render();
    if (state.isPlaying) {
      playCurrentLine();
    }
  }

  function close() {
    stopAudioPlayback();
    state.isPlaying = false;
    state.novel = null;
    state.audioError = null;
    rootEl.innerHTML = '';
    onStateChange?.(false);
  }

  function renderBrowserVoiceOptions(selectedUri) {
    if (state.voices.length === 0) {
      return '<option value="">System Default Voice</option>';
    }
    return [
      `<option value="" ${!selectedUri ? 'selected' : ''}>Auto-Cast (Best Match)</option>`,
      ...state.voices.map((v) => {
        const val = v.voiceURI || v.name;
        const sel = selectedUri === val ? 'selected' : '';
        return `<option value="${escapeHtml(val)}" ${sel}>${escapeHtml(shortVoiceLabel(v))}</option>`;
      }),
    ].join('');
  }

  function renderNeuralVoiceOptions(role, selectedId) {
    const list = NEURAL_VOICE_CATALOG[role] || NEURAL_VOICE_CATALOG.narrator;
    return [
      `<option value="" ${!selectedId ? 'selected' : ''}>Auto-Cast (Unique per Character)</option>`,
      ...list.map((item) => {
        const sel = selectedId === item.id ? 'selected' : '';
        return `<option value="${escapeHtml(item.id)}" ${sel}>${escapeHtml(item.label)}</option>`;
      }),
    ].join('');
  }

  function renderVoiceCastPanel() {
    const isNeural = prefs.mode === 'neural';
    const ns = state.neuralStatus;
    const ready = hasNeuralEngineLoaded() || ns.ready;
    const hasQualityBrowser = state.voices.some((v) => isHighQualityBrowserVoice(v));

    const statusBlock = isNeural
      ? ns.loading
        ? `<div class="voice-progress-wrap" data-neural-progress-box>
            <div class="flex-between" style="font-size:11px;color:#ede5dc">
              <span data-neural-progress-label class="truncate">${escapeHtml(ns.detail || 'Downloading human voice model...')}</span>
              <span data-neural-progress-pct class="font-mono" style="flex-shrink:0;margin-left:0.5rem">${ns.percent}%</span>
            </div>
            <div class="voice-progress-bar">
              <div data-neural-progress-fill class="voice-progress-fill" style="width:${ns.percent}%"></div>
            </div>
            <p class="voice-hint">One-time free browser download (~86 MB). Cached permanently for future listens.</p>
          </div>`
        : ready
          ? `<p class="voice-hint" style="color:#d6b7be">Realistic AI human voices active &amp; cached in your browser.</p>`
          : `<div class="voice-hint" style="display:flex;flex-direction:column;gap:0.4rem">
              <span>Free studio-grade human AI voices run privately in your browser (zero API key, ~86 MB downloaded once).</span>
              <button type="button" data-voice-action="preload-neural" class="btn-secondary" style="font-size:11px;padding:0.35rem 0.65rem;align-self:flex-start">Download HD Voices Now</button>
            </div>`
      : hasQualityBrowser
        ? `<p class="voice-hint">Using your browser’s natural voice with breath pauses and balanced human pitch.</p>`
        : `<p class="voice-hint">Tip: Your browser only has basic robotic voices installed. Switch to <strong>Human AI (HD)</strong> above for real human voices.</p>`;

    const narratorSel = isNeural
      ? renderNeuralVoiceOptions('narrator', prefs.neuralNarrator)
      : renderBrowserVoiceOptions(prefs.narrator);
    const maleSel = isNeural
      ? renderNeuralVoiceOptions('male', prefs.neuralMale)
      : renderBrowserVoiceOptions(prefs.male);
    const femaleSel = isNeural
      ? renderNeuralVoiceOptions('female', prefs.neuralFemale)
      : renderBrowserVoiceOptions(prefs.female);

    return `<div class="panel-card" style="display:flex;flex-direction:column;gap:0.65rem">
      <h3 style="font-size:0.75rem;font-weight:600;text-transform:uppercase;letter-spacing:0.16em;color:#ede5dc">
        Character Voice Cast
      </h3>

      <div class="voice-mode-group" role="group" aria-label="Voice quality mode">
        <button type="button" data-voice-mode="neural" class="voice-mode-btn ${isNeural ? 'is-active' : ''}">Human AI (HD)</button>
        <button type="button" data-voice-mode="instant" class="voice-mode-btn ${!isNeural ? 'is-active' : ''}">Instant Voice</button>
      </div>

      ${statusBlock}

      <div>
        <div class="flex-between" style="margin-bottom:0.2rem">
          <label class="field-label" for="voice-select-narrator" style="font-size:11px;margin-bottom:0">Narrator Voice</label>
          <button type="button" data-voice-preview="narrator" style="background:none;border:none;color:#d69ba4;font-size:11px;text-decoration:underline;cursor:pointer">Test</button>
        </div>
        <select id="voice-select-narrator" data-voice-role-select="narrator" class="field-select" style="font-size:0.75rem;padding:0.4rem 0.6rem">
          ${narratorSel}
        </select>
      </div>
      <div>
        <div class="flex-between" style="margin-bottom:0.2rem">
          <label class="field-label" for="voice-select-male" style="font-size:11px;margin-bottom:0">Male Hero Voice</label>
          <button type="button" data-voice-preview="male" style="background:none;border:none;color:#d69ba4;font-size:11px;text-decoration:underline;cursor:pointer">Test</button>
        </div>
        <select id="voice-select-male" data-voice-role-select="male" class="field-select" style="font-size:0.75rem;padding:0.4rem 0.6rem">
          ${maleSel}
        </select>
      </div>
      <div>
        <div class="flex-between" style="margin-bottom:0.2rem">
          <label class="field-label" for="voice-select-female" style="font-size:11px;margin-bottom:0">Female Heroine Voice</label>
          <button type="button" data-voice-preview="female" style="background:none;border:none;color:#d69ba4;font-size:11px;text-decoration:underline;cursor:pointer">Test</button>
        </div>
        <select id="voice-select-female" data-voice-role-select="female" class="field-select" style="font-size:0.75rem;padding:0.4rem 0.6rem">
          ${femaleSel}
        </select>
      </div>
    </div>`;
  }

  function render() {
    if (!state.novel) {
      rootEl.innerHTML = '';
      return;
    }

    const novel = state.novel;
    const currentChapter = novel.chapters[state.chapterIndex] || novel.chapters[0];
    const lines = currentChapter?.lines || [];
    const activeLine = lines[state.lineIndex] || lines[0];
    const progressPct =
      lines.length > 0 ? Math.round(((state.lineIndex + 1) / lines.length) * 100) : 0;
    const activeVoiceLabel =
      state.activePersonaLabel || (activeLine ? getLineVoiceInfo(activeLine).personaLabel : '');

    if (state.minimized) {
      rootEl.innerHTML = `<div class="mini-player-bar">
        <div class="container flex-between gap-4">
          <div class="flex-row gap-3" style="min-width:0">
            <div style="width:2.3rem;height:2.8rem;flex-shrink:0">${renderBookCoverHtml(novel, 'is-compact')}</div>
            <div style="min-width:0">
              <p class="font-serif truncate" style="font-size:1rem;font-weight:600;color:#f4ece4">${escapeHtml(novel.title)}</p>
              <p class="truncate" style="font-size:0.75rem;color:#a59a95">
                ${escapeHtml(currentChapter?.title || '')} · ${escapeHtml(activeVoiceLabel)}${state.isSynthesizing ? ' · Voicing...' : ''}
              </p>
            </div>
          </div>
          <div class="flex-row gap-2" style="flex-shrink:0">
            <button type="button" data-audio-action="prev-line" aria-label="Previous line" class="btn-icon" style="border:none;background:transparent">${icon('skip-back', 16)}</button>
            <button type="button" data-audio-action="toggle-play" aria-label="${state.isPlaying ? 'Pause audiobook' : 'Play audiobook'}" class="play-circle-btn" style="width:2.25rem;height:2.25rem">${state.isPlaying ? icon('pause', 16) : icon('play', 16)}</button>
            <button type="button" data-audio-action="next-line" aria-label="Next line" class="btn-icon" style="border:none;background:transparent">${icon('skip-forward', 16)}</button>
            <button type="button" data-audio-action="expand" aria-label="Expand audiobook studio" class="btn-icon">${icon('maximize', 16)}</button>
            <button type="button" data-audio-action="close" aria-label="Close audiobook player" class="btn-icon" style="border:none;background:transparent">${icon('x', 16)}</button>
          </div>
        </div>
      </div>`;
      return;
    }

    rootEl.innerHTML = `<div class="audiobook-dialog" role="dialog" aria-modal="true" aria-label="${escapeHtml(novel.title)} Audiobook & Reader">
      <div class="studio-topbar">
        <div class="flex-row gap-3" style="min-width:0">
          <span style="color:#c74357">${icon('headphones', 20)}</span>
          <div style="min-width:0">
            <p style="font-size:11px;text-transform:uppercase;letter-spacing:0.16em;color:#a59a95">HDRN's Character Voice Audiobook Studio</p>
            <h2 class="font-serif truncate" style="font-size:1.35rem;font-weight:600;color:#f4ece4">${escapeHtml(novel.title)} · ${escapeHtml(novel.author)}</h2>
          </div>
        </div>
        <div class="flex-row gap-2" style="flex-shrink:0">
          <button type="button" data-audio-action="minimize" class="btn-secondary">${icon('chevron-down', 15)}<span>Minimize</span></button>
          <button type="button" data-audio-action="close" aria-label="Close studio" class="btn-icon">${icon('x', 16)}</button>
        </div>
      </div>

      <div class="studio-scroll">
        <div class="studio-grid">
          <aside class="col-span-4" style="display:flex;flex-direction:column;gap:1.25rem">
            <div class="panel-card">
              <div style="aspect-ratio:3/4;max-width:230px;margin:0 auto">
                ${renderBookCoverHtml(novel)}
              </div>
              <div style="margin-top:1rem;text-align:center">
                <p style="font-size:0.75rem;color:#c78d96">${escapeHtml(currentChapter?.narratorVoice || '')}</p>
                <p style="font-size:0.75rem;color:#a59a95;margin-top:0.25rem">${escapeHtml(novel.tropes)}</p>
              </div>
            </div>

            ${renderVoiceCastPanel()}

            <div class="panel-card">
              <h3 style="font-size:0.75rem;font-weight:600;text-transform:uppercase;letter-spacing:0.16em;color:#ede5dc;padding:0 0.5rem;margin-bottom:0.75rem">
                Select Chapter (${novel.chapters.length})
              </h3>
              <div style="display:flex;flex-direction:column;gap:0.35rem">
                ${novel.chapters
                  .map(
                    (ch, idx) => `<button type="button" data-audio-chapter="${idx}" class="chapter-btn ${idx === state.chapterIndex ? 'is-active' : ''}">
                      <div style="min-width:0">
                        <p class="truncate" style="font-size:0.75rem;font-weight:500">${escapeHtml(ch.title)}</p>
                        <p class="truncate" style="font-size:11px;opacity:0.75">${escapeHtml(ch.narratorVoice)}</p>
                      </div>
                      <span class="font-mono" style="font-size:11px;opacity:0.8;flex-shrink:0">${escapeHtml(ch.durationLabel)}</span>
                    </button>`,
                  )
                  .join('')}
              </div>
            </div>
          </aside>

          <main class="col-span-8 panel-card" style="background:#100a0c;padding:1.5rem">
            <div class="flex-between gap-3" style="flex-wrap:wrap;padding-bottom:1rem;border-bottom:1px solid #241619">
              <div>
                <p style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.14em;color:#c78d96">${escapeHtml(currentChapter?.title || '')}</p>
                <p style="font-size:0.75rem;color:#a59a95;margin-top:0.25rem">
                  ${prefs.mode === 'neural' ? 'Realistic human AI cast · ' : 'Natural breath-paced voices · '}Click any line to hear it spoken
                </p>
              </div>
              <span class="font-mono" style="font-size:0.75rem;color:#a59a95">Line ${state.lineIndex + 1} / ${lines.length}</span>
            </div>

            ${
              state.audioError
                ? `<div class="notice-bar" style="margin-top:1rem;flex-wrap:wrap">
                    <span>${escapeHtml(state.audioError)}</span>
                    <button type="button" data-audio-action="retry-line" class="btn-primary" style="padding:0.35rem 0.75rem">Retry</button>
                  </div>`
                : ''
            }

            <div style="margin-top:1.5rem;display:flex;flex-direction:column;gap:0.75rem;max-width:42rem">
              ${lines
                .map((line, idx) => {
                  const active = idx === state.lineIndex;
                  const role = inferVoiceRole(line);
                  const voiceLabel = getLineVoiceInfo(line).personaLabel;
                  const accentColor = active
                    ? '#f09aa8'
                    : role === 'male'
                      ? '#d66876'
                      : role === 'female'
                        ? '#e3a9b2'
                        : '#9e908b';
                  const statusSuffix =
                    active && state.isSynthesizing
                      ? state.neuralStatus.loading
                        ? ` · Loading HD Voices (${state.neuralStatus.percent}%)`
                        : ' · Voicing line...'
                      : active && state.isPlaying
                        ? ' · Speaking'
                        : '';
                  return `<button type="button" data-audio-line="${idx}" ${active ? 'id="active-story-line"' : ''} class="story-line-btn ${active ? 'is-active' : ''}">
                    <span style="display:block;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.14em;margin-bottom:0.25rem;color:${accentColor}">
                      ${escapeHtml(line.speaker)} · ${escapeHtml(voiceLabel)}${escapeHtml(statusSuffix)}
                    </span>
                    <span class="font-serif" style="display:block;font-size:1.3rem;line-height:1.6">
                      ${escapeHtml(line.text)}
                    </span>
                  </button>`;
                })
                .join('')}
            </div>
          </main>
        </div>
      </div>

      <div class="studio-deck">
        <div class="container" style="display:flex;flex-direction:column;gap:0.75rem">
          <div class="flex-row gap-3">
            <span class="font-mono" style="font-size:11px;color:#a59a95">${progressPct}%</span>
            <input type="range" min="0" max="${Math.max(0, lines.length - 1)}" value="${state.lineIndex}" data-audio-range="true" aria-label="Seek chapter line" style="flex:1;accent-color:#9e1b32;cursor:pointer" />
            <span class="font-mono" style="font-size:11px;color:#a59a95">${escapeHtml(currentChapter?.durationLabel || '')}</span>
          </div>

          <div class="flex-between gap-4" style="flex-wrap:wrap">
            <div style="min-width:0">
              <p class="truncate" style="font-size:0.75rem;font-weight:500;color:#ede5dc">
                ${escapeHtml(activeLine?.speaker || '')} · ${escapeHtml(activeVoiceLabel)}${state.isSynthesizing ? ' · Preparing audio...' : ''}
              </p>
              <p class="truncate" style="font-size:11px;color:#a59a95">${escapeHtml(currentChapter?.title || '')}</p>
            </div>

            <div class="flex-row gap-3">
              <button type="button" data-audio-action="prev-chapter" ${state.chapterIndex === 0 ? 'disabled' : ''} aria-label="Previous chapter" class="btn-icon" style="border:none;background:transparent">${icon('chevron-left', 18)}</button>
              <button type="button" data-audio-action="prev-line" aria-label="Previous line" class="btn-icon" style="border:none;background:transparent">${icon('skip-back', 16)}</button>
              <button type="button" data-audio-action="toggle-play" aria-label="${state.isPlaying ? 'Pause' : 'Play'}" class="play-circle-btn">${state.isPlaying ? icon('pause', 20) : icon('play', 20)}</button>
              <button type="button" data-audio-action="next-line" aria-label="Next line" class="btn-icon" style="border:none;background:transparent">${icon('skip-forward', 16)}</button>
              <button type="button" data-audio-action="next-chapter" ${state.chapterIndex >= novel.chapters.length - 1 ? 'disabled' : ''} aria-label="Next chapter" class="btn-icon" style="border:none;background:transparent">${icon('chevron-right', 18)}</button>
            </div>

            <div class="flex-row gap-2">
              ${SPEEDS.map(
                (spd) => `<button type="button" data-audio-speed="${spd}" class="filter-tab font-mono ${state.speed === spd ? 'is-active' : ''}" style="padding:0.25rem 0.5rem;font-size:11px">${spd}x</button>`,
              ).join('')}
              <button type="button" data-audio-action="toggle-mute" aria-label="${state.isMuted ? 'Unmute voice' : 'Mute voice'}" class="btn-icon">${state.isMuted ? icon('volume-x', 16) : icon('volume', 16)}</button>
            </div>
          </div>
        </div>
      </div>
    </div>`;

    const activeBtn = document.getElementById('active-story-line');
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  rootEl.addEventListener('change', (e) => {
    const target = e.target;
    if (!(target instanceof HTMLSelectElement)) return;
    const role = target.getAttribute('data-voice-role-select');
    if (!role || !['narrator', 'male', 'female'].includes(role)) return;

    if (prefs.mode === 'neural') {
      if (role === 'narrator') prefs.neuralNarrator = target.value;
      else if (role === 'male') prefs.neuralMale = target.value;
      else if (role === 'female') prefs.neuralFemale = target.value;
    } else {
      prefs[role] = target.value;
    }
    saveVoicePrefs(prefs);
    state.activePersonaLabel = null;
    if (state.isPlaying) {
      playCurrentLine();
    } else {
      render();
    }
  });

  rootEl.addEventListener('click', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;

    const modeBtn = target.closest('[data-voice-mode]');
    if (modeBtn) {
      const nextMode = modeBtn.getAttribute('data-voice-mode') === 'instant' ? 'instant' : 'neural';
      if (prefs.mode !== nextMode) {
        prefs.mode = nextMode;
        saveVoicePrefs(prefs);
        state.activePersonaLabel = null;
        state.audioError = null;
        if (state.isPlaying) {
          playCurrentLine();
        } else {
          render();
        }
      }
      return;
    }

    const voiceActionEl = target.closest('[data-voice-action]');
    if (voiceActionEl) {
      const vAction = voiceActionEl.getAttribute('data-voice-action');
      if (vAction === 'preload-neural') {
        loadNeuralEngine(updateNeuralProgress)
          .then(() => {
            if (state.novel) render();
          })
          .catch((err) => {
            state.audioError = err?.message || 'Could not download HD voice model.';
            if (state.novel) render();
          });
      }
      return;
    }

    const previewEl = target.closest('[data-voice-preview]');
    if (previewEl) {
      previewRoleVoice(previewEl.getAttribute('data-voice-preview'));
      return;
    }

    const actionEl = target.closest('[data-audio-action]');
    if (actionEl && state.novel) {
      const action = actionEl.getAttribute('data-audio-action');
      const lines = state.novel.chapters[state.chapterIndex]?.lines || [];
      if (action === 'close') {
        close();
      } else if (action === 'minimize') {
        state.minimized = true;
        render();
      } else if (action === 'expand') {
        state.minimized = false;
        render();
      } else if (action === 'retry-line') {
        state.isPlaying = true;
        state.audioError = null;
        playCurrentLine();
      } else if (action === 'toggle-play') {
        state.isPlaying = !state.isPlaying;
        if (state.isPlaying) {
          playCurrentLine();
        } else {
          stopAudioPlayback();
          render();
        }
      } else if (action === 'toggle-mute') {
        state.isMuted = !state.isMuted;
        audioEl.volume = state.isMuted ? 0 : 1;
        if (prefs.mode === 'instant' && state.isPlaying) {
          playCurrentLine();
        } else {
          render();
        }
      } else if (action === 'prev-line') {
        if (state.lineIndex > 0) {
          state.lineIndex -= 1;
        } else if (state.chapterIndex > 0) {
          state.chapterIndex -= 1;
          const prevLen = state.novel.chapters[state.chapterIndex]?.lines.length || 1;
          state.lineIndex = Math.max(0, prevLen - 1);
        }
        state.activePersonaLabel = null;
        onProgressChange?.(state.novel.id, state.chapterIndex, state.lineIndex);
        render();
        if (state.isPlaying) playCurrentLine();
      } else if (action === 'next-line') {
        if (state.lineIndex < lines.length - 1) {
          state.lineIndex += 1;
        } else if (state.chapterIndex < state.novel.chapters.length - 1) {
          state.chapterIndex += 1;
          state.lineIndex = 0;
        }
        state.activePersonaLabel = null;
        onProgressChange?.(state.novel.id, state.chapterIndex, state.lineIndex);
        render();
        if (state.isPlaying) playCurrentLine();
      } else if (action === 'prev-chapter' && state.chapterIndex > 0) {
        state.chapterIndex -= 1;
        state.lineIndex = 0;
        state.isPlaying = true;
        state.activePersonaLabel = null;
        onProgressChange?.(state.novel.id, state.chapterIndex, state.lineIndex);
        render();
        playCurrentLine();
      } else if (
        action === 'next-chapter' &&
        state.chapterIndex < state.novel.chapters.length - 1
      ) {
        state.chapterIndex += 1;
        state.lineIndex = 0;
        state.isPlaying = true;
        state.activePersonaLabel = null;
        onProgressChange?.(state.novel.id, state.chapterIndex, state.lineIndex);
        render();
        playCurrentLine();
      }
      return;
    }

    const chapterEl = target.closest('[data-audio-chapter]');
    if (chapterEl && state.novel) {
      state.chapterIndex = Number(chapterEl.getAttribute('data-audio-chapter')) || 0;
      state.lineIndex = 0;
      state.isPlaying = true;
      state.activePersonaLabel = null;
      onProgressChange?.(state.novel.id, state.chapterIndex, state.lineIndex);
      render();
      playCurrentLine();
      return;
    }

    const lineEl = target.closest('[data-audio-line]');
    if (lineEl && state.novel) {
      state.lineIndex = Number(lineEl.getAttribute('data-audio-line')) || 0;
      state.isPlaying = true;
      state.activePersonaLabel = null;
      onProgressChange?.(state.novel.id, state.chapterIndex, state.lineIndex);
      render();
      playCurrentLine();
      return;
    }

    const speedEl = target.closest('[data-audio-speed]');
    if (speedEl) {
      state.speed = Number(speedEl.getAttribute('data-audio-speed')) || 1.0;
      if (state.isPlaying) {
        playCurrentLine();
      } else {
        render();
      }
    }
  });

  rootEl.addEventListener('input', (e) => {
    const target = e.target;
    if (target instanceof HTMLInputElement && target.hasAttribute('data-audio-range')) {
      state.lineIndex = Number(target.value) || 0;
      state.activePersonaLabel = null;
      render();
      if (state.isPlaying) playCurrentLine();
    }
  });

  return { open, close };
}
