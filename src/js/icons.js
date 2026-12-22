export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function skullCrestSvg(cls = 'w-6 h-6') {
  return `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true" class="${cls}" style="width:1.25rem;height:1.25rem;flex-shrink:0">
    <path d="M32 8C19.85 8 11 16.5 11 28c0 6.8 3.2 12.2 7.5 15.6V51c0 2.2 1.8 4 4 4h19c2.2 0 4-1.8 4-4v-7.4C49.8 40.2 53 34.8 53 28 53 16.5 44.15 8 32 8Z" stroke="currentColor" stroke-width="2.2"/>
    <circle cx="23.5" cy="29" r="4.5" stroke="currentColor" stroke-width="2"/>
    <circle cx="40.5" cy="29" r="4.5" stroke="currentColor" stroke-width="2"/>
    <path d="M32 34l-2.6 5.2h5.2L32 34Z" stroke="currentColor" stroke-width="1.8"/>
    <path d="M25 46v7M32 46v7M39 46v7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M14 17c-3-2-5.5-1.5-7 1M50 17c3-2 5.5-1.5 7 1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
  </svg>`;
}

export function spiderWebSvg(side) {
  const cls = side === 'right' ? 'spider-web spider-web-right' : 'spider-web spider-web-left';
  return `<svg viewBox="0 0 220 220" fill="none" aria-hidden="true" class="${cls}">
    <g stroke="currentColor" stroke-width="0.9">
      <line x1="0" y1="0" x2="210" y2="30"/><line x1="0" y1="0" x2="185" y2="95"/>
      <line x1="0" y1="0" x2="145" y2="150"/><line x1="0" y1="0" x2="90" y2="190"/>
      <line x1="0" y1="0" x2="28" y2="212"/>
      <path d="M42 6 C38 22, 26 36, 6 42"/>
      <path d="M84 12 C74 44, 52 72, 12 84"/>
      <path d="M128 18 C112 68, 78 106, 18 128"/>
      <path d="M172 24 C150 92, 104 142, 24 172"/>
    </g>
  </svg>`;
}

export function crawlingSpiderSvg() {
  return `<div class="spider-banner-inner">
    <span class="spider-thread"></span>
    <svg viewBox="0 0 64 64" class="spider-svg" fill="none">
      <ellipse cx="32" cy="40" rx="8" ry="11" fill="#1B1014" stroke="#7A1426" stroke-width="1.6"/>
      <path d="M32 34l-2.5 4h5L32 34Z" fill="#9E1B32"/>
      <circle cx="32" cy="24" r="5.5" fill="#120D0F" stroke="#EDE5DC" stroke-width="1.2"/>
      <path d="M27 24L16 14L10 18 M26 27L13 24L7 30 M26 30L14 35L9 43 M28 33L18 45L14 54" stroke="#EDE5DC" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M37 24L48 14L54 18 M38 27L51 24L57 30 M38 30L50 35L55 43 M36 33L46 45L50 54" stroke="#EDE5DC" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  </div>`;
}

export function icon(name, size = 15) {
  const s = `width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0"`;
  switch (name) {
    case 'headphones':
      return `<svg ${s}><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/></svg>`;
    case 'book':
      return `<svg ${s}><path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/></svg>`;
    case 'bookmark':
      return `<svg ${s}><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`;
    case 'bookmark-check':
      return `<svg ${s}><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/><path d="m9 10 2 2 4-4"/></svg>`;
    case 'search':
      return `<svg ${s}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`;
    case 'x':
      return `<svg ${s}><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
    case 'menu':
      return `<svg ${s}><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/></svg>`;
    case 'play':
      return `<svg ${s}><polygon points="6 3 20 12 6 21 6 3" fill="currentColor" stroke="none"/></svg>`;
    case 'pause':
      return `<svg ${s}><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/></svg>`;
    case 'skip-back':
      return `<svg ${s}><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" x2="5" y1="19" y2="5"/></svg>`;
    case 'skip-forward':
      return `<svg ${s}><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/></svg>`;
    case 'chevron-left':
      return `<svg ${s}><path d="m15 18-6-6 6-6"/></svg>`;
    case 'chevron-right':
      return `<svg ${s}><path d="m9 18 6-6-6-6"/></svg>`;
    case 'chevron-down':
      return `<svg ${s}><path d="m6 9 6 6 6-6"/></svg>`;
    case 'maximize':
      return `<svg ${s}><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/></svg>`;
    case 'volume':
      return `<svg ${s}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>`;
    case 'volume-x':
      return `<svg ${s}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>`;
    case 'eye':
      return `<svg ${s}><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`;
    case 'eye-off':
      return `<svg ${s}><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>`;
    case 'users':
      return `<svg ${s}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
    case 'user':
      return `<svg ${s}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
    case 'message':
      return `<svg ${s}><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>`;
    case 'film':
      return `<svg ${s}><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M17 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/></svg>`;
    case 'upload':
      return `<svg ${s}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>`;
    case 'plus':
      return `<svg ${s}><path d="M5 12h14"/><path d="M12 5v14"/></svg>`;
    case 'trash':
      return `<svg ${s}><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`;
    case 'send':
      return `<svg ${s}><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>`;
    case 'grid':
      return `<svg ${s}><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/><path d="M9 3v18"/><path d="M15 3v18"/></svg>`;
    case 'pencil':
      return `<svg ${s}><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>`;
    case 'logout':
      return `<svg ${s}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>`;
    default:
      return '';
  }
}
