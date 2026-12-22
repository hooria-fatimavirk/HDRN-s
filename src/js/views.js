import { CURATED_NOVELS, FEATURED_AUTHORS } from './curatedNovels.js';
import {
  ALLOWED_AVATAR_ACCENTS,
  ALLOWED_CATEGORIES,
  ALLOWED_COVER_STYLES,
  ALLOWED_PRIORITIES,
  ALLOWED_STATUSES,
  BOOTSTRAP_ADMIN_EMAIL,
  sanitizeVideoUrl,
} from './firestoreService.js';
import {
  crawlingSpiderSvg,
  escapeHtml,
  icon,
  skullCrestSvg,
  spiderWebSvg,
} from './icons.js';
import { SUPABASE_SCHEMA_SQL } from './portalSchemaSql.js';

const HERO_IMG = '/src/assets/images/hero_gothic_library_1796712959453.jpg';
const WITCH_IMG = '/src/assets/images/witch_corner_portrait_1796712958533.jpg';

const COVER_PRESETS = [
  { label: 'Default Gothic Library', value: HERO_IMG },
  { label: 'Twisted Love (Alex & Ava)', value: '/src/assets/images/canon_twisted_love_1797889036532.jpg' },
  { label: 'Twisted Games (Rhys & Bridget)', value: '/src/assets/images/char_twisted_games_1797888126010.jpg' },
  { label: 'Twisted Hate (Josh & Jules)', value: '/src/assets/images/char_twisted_hate_1797888128425.jpg' },
  { label: 'Twisted Lies (Christian & Stella)', value: '/src/assets/images/canon_twisted_lies_1797889036926.jpg' },
  { label: 'King of Wrath (Dante & Vivian)', value: '/src/assets/images/canon_king_wrath_1797889037464.jpg' },
  { label: 'King of Pride (Kai & Isabella)', value: '/src/assets/images/canon_king_pride_1797889039044.jpg' },
  { label: 'King of Envy (Vuk & Ayana)', value: '/src/assets/images/canon_king_envy_1797889040204.jpg' },
  { label: 'King of Gluttony (Sebastian & Maya)', value: '/src/assets/images/canon_king_gluttony_1797889039621.jpg' },
  { label: 'The Striker (Asher & Scarlett)', value: '/src/assets/images/canon_striker_1797889227697.jpg' },
  { label: 'The Defender (Vincent & Brooklyn)', value: '/src/assets/images/canon_defender_1797889227485.jpg' },
  { label: 'The Keeper (Noah & Carina)', value: '/src/assets/images/canon_keeper_1797889227416.jpg' },
  { label: 'Haunting Adeline (Zade & Addie)', value: '/src/assets/images/char_haunting_adeline_1797888148316.jpg' },
  { label: 'Hunting Adeline (Safe House)', value: '/src/assets/images/canon_hunting_adeline_1797889228302.jpg' },
  { label: 'Phantom (1944 Seattle)', value: '/src/assets/images/char_phantom_1944_1797888146471.jpg' },
  { label: 'God of Wrath (Gothic Cloisters)', value: '/src/assets/images/char_god_of_wrath_1797889302544.jpg' },
];

const COVER_STYLE_LABELS = {
  'crimson-leather': 'Crimson Leather',
  'burgundy-silk': 'Burgundy Silk',
  'obsidian-thorns': 'Obsidian Thorns',
  'maroon-velvet': 'Maroon Velvet',
};

const READER_NAV_ITEMS = [
  { key: 'explore', label: 'Explore' },
  { key: 'audiobooks', label: 'Audiobooks' },
  { key: 'saved', label: 'My List' },
  { key: 'personal-novel', label: 'My Personal Novel' },
  { key: 'search', label: 'Search' },
  { key: 'shorts', label: 'Shorts' },
  { key: 'chats', label: 'Chats' },
  { key: 'profile', label: 'My Profile' },
];

export function formatTimestamp(ts) {
  if (!ts) return 'Just now';
  let date = null;
  if (typeof ts.toDate === 'function') date = ts.toDate();
  else if (ts instanceof Date) date = ts;
  else if (typeof ts === 'string' || typeof ts === 'number') date = new Date(ts);
  if (!date || Number.isNaN(date.getTime())) return 'Just now';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function statusLabel(status) {
  if (status === 'pending') return 'Draft';
  if (status === 'archived') return 'Archived';
  return 'Published';
}

function statusClass(status) {
  if (status === 'pending') return 'status-pending';
  if (status === 'archived') return 'status-archived';
  return 'status-active';
}

function priorityLabel(priority) {
  if (priority === 'high') return 'Featured';
  if (priority === 'low') return 'Low';
  return 'Standard';
}

function googleSvg() {
  return '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"/></svg>';
}

function codeSvg() {
  return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>';
}

function externalSvg() {
  return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>';
}

function initialsOf(name) {
  const clean = String(name || 'H').trim();
  return (clean[0] || 'H').toUpperCase();
}

function avatarAccentClass(accent) {
  if (ALLOWED_AVATAR_ACCENTS.includes(accent)) return `accent-${accent}`;
  return 'accent-crimson';
}

// =========================================================================
// GOTHIC ATMOSPHERE: Spider Webs, Left->Right Spider Crawl & Bottom-Right Witch
// =========================================================================
function renderAtmosphere(state) {
  return `
    <div class="atmosphere-layer" aria-hidden="true">
      ${spiderWebSvg('left')}
      ${spiderWebSvg('right')}
    </div>
    ${
      state.spiderVisible
        ? `<div class="spider-crawl-overlay" aria-hidden="true">${crawlingSpiderSvg()}</div>`
        : ''
    }
    <aside class="witch-guardian-wrap" aria-label="HDRN's Midnight Witch">
      ${
        state.witchMinimized
          ? `<button type="button" class="witch-restore-btn" data-action="toggle-witch">
              ${skullCrestSvg('w-4 h-4')}<span>Guardian</span>
            </button>`
          : `<div class="witch-portrait-card">
              <img src="${WITCH_IMG}" alt="Witch in black gown and black veil holding a dark romance book" referrerpolicy="no-referrer" />
              <div class="witch-portrait-scrim"></div>
              <button type="button" class="witch-close-btn" data-action="toggle-witch" aria-label="Minimize witch portrait">
                ${icon('x', 13)}
              </button>
              <div class="witch-portrait-caption">Keeper of HDRN’s Grimoire</div>
            </div>`
      }
    </aside>
  `;
}

function renderFooter() {
  return `
    <footer class="hdrn-footer">
      <div class="footer-inner">
        <div>
          <a href="/" class="brand-mark" data-nav="/" style="margin-bottom:10px;display:inline-flex;">
            ${skullCrestSvg()}
            <span>HDRN's</span>
          </a>
          <p style="margin:0;max-width:360px;font-size:13.5px;color:var(--text-secondary);line-height:1.6;">
            Dark romance novels, multi-voice character audiobooks with live line highlighting, community profiles, personal novel publishing, and real-time admin-synced drops.
          </p>
        </div>

        <div>
          <h3 class="footer-heading">Developer &amp; Owner</h3>
          <div class="footer-contact-list">
            <div><strong style="color:var(--text-ivory);">Hooria Fatima Virk</strong></div>
            <div>Phone: <a href="tel:03279502136">03279502136</a></div>
            <div>Address: Lahore, Pakistan</div>
            <div>Email: <a href="mailto:arlink491@gmail.com">arlink491@gmail.com</a></div>
          </div>
        </div>

        <div>
          <h3 class="footer-heading">Quick Links</h3>
          <div class="footer-contact-list">
            <a href="/" data-action="user-tab" data-tab="explore">Explore Library (60 Novels)</a>
            <a href="/" data-action="user-tab" data-tab="audiobooks">Audiobooks Studio</a>
            <a href="/" data-action="user-tab" data-tab="personal-novel">My Personal Novel</a>
            <a href="/" data-action="user-tab" data-tab="shorts">Reader Shorts</a>
            <a href="/" data-action="user-tab" data-tab="chats">Chats Lounge</a>
            <a href="/login" data-nav="/login">Login (/admin &amp; /user)</a>
          </div>
        </div>
      </div>

      <div class="footer-bottom">
        <span>© ${new Date().getFullYear()} HDRN's · Created &amp; Owned by Hooria Fatima Virk</span>
        <span>Lahore, Pakistan · 03279502136 · arlink491@gmail.com</span>
      </div>
    </footer>
  `;
}

export function renderBootScreen() {
  return `
    <div class="boot-screen">
      <div class="boot-spinner" aria-hidden="true"></div>
      <div>Opening HDRN's Velvet Archive…</div>
    </div>
  `;
}

export function renderLoginPage(state) {
  return `
    ${renderAtmosphere(state)}
    <div class="login-shell">
      <section class="login-left">
        <header>
          <a href="/" class="brand-mark" data-nav="/">
            ${skullCrestSvg()}
            <span>HDRN's</span>
          </a>
        </header>

        <div class="login-card-body">
          <h1 class="login-title">Enter the midnight archive</h1>
          <p class="login-subtitle">
            Sign in with Google to access HDRN's dark romance audiobooks, Instagram-style profiles, chats, shorts, personal novels, and real-time updates. Admins route directly to <span class="mono">/admin</span>; readers route to <span class="mono">/user</span>.
          </p>

          ${
            state.authError
              ? `<div class="alert alert-error" role="alert" style="margin-bottom: 18px;">${escapeHtml(state.authError)}</div>`
              : ''
          }

          <button type="button" class="btn btn-google" data-action="sign-in" ${state.signingIn ? 'disabled' : ''}>
            ${googleSvg()}
            <span>${state.signingIn ? 'Signing in…' : 'Continue with Google'}</span>
          </button>

          <div class="login-routes-note">
            <div class="route-row">
              <span>Admin role redirect</span>
              <span class="mono">/admin</span>
            </div>
            <div class="route-row">
              <span>User role redirect</span>
              <span class="mono">/user</span>
            </div>
            <div class="route-row">
              <span>Browse library as guest</span>
              <a href="/" data-nav="/" style="color:var(--crimson-bright);text-decoration:none;font-weight:600;">Explore HDRN's</a>
            </div>
          </div>
        </div>

        <footer style="font-size:12px;color:var(--text-muted);">
          Hooria Fatima Virk · 03279502136 · Lahore, Pakistan · arlink491@gmail.com
        </footer>
      </section>

      <aside class="login-right" aria-label="HDRN's atmospheric preview">
        <img class="login-right-img" src="${HERO_IMG}" alt="Candlelit gothic library" referrerpolicy="no-referrer" />
        <div class="login-right-scrim"></div>
        <div class="login-right-content">
          <p class="login-preview-quote">“Some stories are meant to be read in velvet shadow and heard in every breath.”</p>
          <div style="font-size:13px;color:var(--text-secondary);">
            60 curated novels · Unique character portraits · Multi-voice HD narration · Real-time Admin/User sync
          </div>
        </div>
      </aside>
    </div>
    ${renderToasts(state)}
  `;
}

// =========================================================================
// NAVBAR: Explore, Audiobooks, My List, My Personal Novel, Search, Shorts, Chats, My Profile --space-- Login
// =========================================================================
function renderTopNavbar(state) {
  const isSignedIn = Boolean(state.userProfile);
  const isAdmin = state.userProfile?.role === 'admin';
  const activeTab = state.userTab === 'community-profile' ? 'profile' : state.userTab;

  return `
    <header class="hdrn-header">
      <div class="hdrn-header-inner">
        <a href="${isSignedIn ? '/user' : '/'}" class="brand-mark" data-nav="${isSignedIn ? '/user' : '/'}">
          ${skullCrestSvg()}
          <span>HDRN's</span>
        </a>

        <nav class="hdrn-nav" aria-label="Primary navigation">
          ${READER_NAV_ITEMS.map((item) => {
            const label = item.key === 'saved' ? `My List (${state.savedIds.size})` : item.label;
            return `<button
              type="button"
              class="hdrn-nav-link ${activeTab === item.key ? 'active' : ''}"
              data-action="user-tab"
              data-tab="${item.key}"
            >${escapeHtml(label)}</button>`;
          }).join('')}
          <span class="hdrn-nav-spacer" aria-hidden="true"></span>
        </nav>

        <div class="hdrn-header-actions">
          ${
            isSignedIn
              ? `${
                  isAdmin
                    ? `<a href="/admin" class="btn btn-primary btn-sm" data-nav="/admin">Admin Panel</a>`
                    : `<a href="/user" class="btn btn-secondary btn-sm" data-nav="/user">User Panel</a>`
                }
                <button type="button" class="btn btn-secondary btn-sm" data-action="sign-out">Sign Out</button>`
              : `<a href="/login" class="btn btn-primary btn-sm" data-nav="/login">Login</a>`
          }
          <button type="button" class="btn btn-ghost reader-mobile-menu-btn" data-action="open-reader-menu" aria-label="Open navigation menu">
            ${icon('menu', 20)}
          </button>
        </div>
      </div>
    </header>

    ${
      state.readerMobileMenuOpen
        ? `<div class="reader-mobile-drawer" data-action="close-reader-menu-backdrop">
            <div class="reader-mobile-sheet" role="dialog" aria-label="Navigation menu">
              <div class="flex-between" style="margin-bottom:8px;">
                <span class="brand-mark">${skullCrestSvg()}<span>HDRN's</span></span>
                <button type="button" class="btn btn-ghost" data-action="close-reader-menu" aria-label="Close menu">${icon('x', 18)}</button>
              </div>
              ${READER_NAV_ITEMS.map(
                (item) => `<button
                  type="button"
                  class="nav-item ${activeTab === item.key ? 'active' : ''}"
                  data-action="user-tab"
                  data-tab="${item.key}"
                >${escapeHtml(item.key === 'saved' ? `My List (${state.savedIds.size})` : item.label)}</button>`,
              ).join('')}
              <div style="margin-top:auto;padding-top:12px;border-top:1px solid var(--border);display:grid;gap:8px;">
                ${
                  isSignedIn
                    ? `${isAdmin ? `<a href="/admin" class="btn btn-primary btn-sm" data-nav="/admin">Admin Panel</a>` : ''}
                       <button type="button" class="btn btn-secondary btn-sm" data-action="sign-out">Sign Out</button>`
                    : `<a href="/login" class="btn btn-primary btn-sm" data-nav="/login">Login</a>`
                }
              </div>
            </div>
          </div>`
        : ''
    }
  `;
}

// =========================================================================
// REUSABLE CARD HELPERS
// =========================================================================
function renderNovelCard(novel, isSaved) {
  return `
    <article class="novel-card">
      <div class="book-cover-frame">
        <img
          class="book-cover-img"
          src="${escapeHtml(novel.coverImage || HERO_IMG)}"
          alt="${escapeHtml(novel.title)} cover portrait"
          loading="lazy"
          referrerpolicy="no-referrer"
          onerror="this.src='${HERO_IMG}'"
        />
        <div class="book-cover-scrim"></div>
        <div class="book-cover-caption">
          <div class="book-cover-title">${escapeHtml(novel.title)}</div>
          <div class="book-cover-author">${escapeHtml(novel.author)}</div>
        </div>
      </div>
      <div class="novel-card-body">
        <div class="novel-card-meta">${escapeHtml(novel.series || 'Standalone')} · ${novel.chapters.length} chapters</div>
        <p class="novel-card-synopsis">${escapeHtml(novel.synopsis)}</p>
      </div>
      <div class="novel-card-actions">
        <button type="button" class="btn btn-primary btn-sm" style="flex:1;" data-action="play-novel" data-id="${escapeHtml(novel.id)}">
          ${icon('headphones', 14)}<span>Listen</span>
        </button>
        <button
          type="button"
          class="btn btn-icon btn-sm"
          aria-label="${isSaved ? 'Remove from My List' : 'Save to My List'}"
          data-action="toggle-save"
          data-id="${escapeHtml(novel.id)}"
        >
          ${icon(isSaved ? 'bookmark-check' : 'bookmark', 15)}
        </button>
      </div>
    </article>
  `;
}

function renderLiveReleasesSection(state) {
  const isSignedIn = Boolean(state.userProfile);
  if (!isSignedIn) {
    return `
      <section id="live-releases">
        <div class="section-header">
          <div>
            <h2 class="section-title">Live releases &amp; drops</h2>
            <p class="section-subtitle">Sign in to receive real-time novel drops and updates published straight from the Admin Panel.</p>
          </div>
          <a href="/login" class="btn btn-primary btn-sm" data-nav="/login">Login for live sync</a>
        </div>
      </section>
    `;
  }

  const visibleReleases = state.records.filter((r) => r.status !== 'archived');

  return `
    <section id="live-releases">
      <div class="section-header">
        <div>
          <h2 class="section-title">Live releases &amp; updates</h2>
          <p class="section-subtitle">
            Read-only real-time feed · Every create, edit, or delete in <span class="mono">/admin</span> syncs here instantly.
          </p>
        </div>
        ${
          state.userProfile?.role === 'admin'
            ? `<a href="/admin" class="btn btn-secondary btn-sm" data-nav="/admin">Manage in /admin</a>`
            : `<span class="text-muted" style="font-size:12.5px;">Read-only reader view</span>`
        }
      </div>

      ${state.recordsError ? `<div class="alert alert-error" style="margin-bottom:14px;">${escapeHtml(state.recordsError)}</div>` : ''}

      ${
        state.recordsLoading
          ? `<div class="surface-card" style="padding:28px;color:var(--text-secondary);">Syncing live releases…</div>`
          : visibleReleases.length === 0
            ? `<div class="surface-card">
                <div class="empty-state">
                  <h3>No live releases published yet</h3>
                  <p>${
                    state.userProfile?.role === 'admin'
                      ? 'Open /admin to publish your first drop or load starter releases.'
                      : 'When an administrator publishes a release, it appears here automatically.'
                  }</p>
                </div>
              </div>`
            : `<div class="releases-grid">
                ${visibleReleases
                  .map((rel) => {
                    const flashed = state.flashIds.has(rel.id);
                    const hasAudio = Boolean(rel.chapterText && rel.chapterText.trim());
                    return `
                      <article class="release-card ${flashed ? 'row-flash' : ''}">
                        <div class="release-card-media">
                          <img
                            src="${escapeHtml(rel.coverImage || HERO_IMG)}"
                            alt="${escapeHtml(rel.title)}"
                            referrerpolicy="no-referrer"
                            onerror="this.src='${HERO_IMG}'"
                          />
                        </div>
                        <div class="release-card-body">
                          <div class="release-card-meta">
                            <span>${escapeHtml(rel.category || 'Dark Romance')} · ${escapeHtml(rel.author || 'HDRN Editorial')}</span>
                            <span class="status-label ${statusClass(rel.status)}">${escapeHtml(statusLabel(rel.status))}</span>
                          </div>
                          <h3 class="release-card-title">${escapeHtml(rel.title)}</h3>
                          <p class="release-card-text">${escapeHtml(rel.summary)}</p>
                        </div>
                        <div class="release-card-footer">
                          <span class="mono text-muted" style="font-size:11.5px;">${escapeHtml(formatTimestamp(rel.updatedAt))}</span>
                          <div class="toolbar-group" style="gap:6px;">
                            ${
                              hasAudio
                                ? `<button type="button" class="btn btn-primary btn-sm" data-action="play-release" data-id="${escapeHtml(rel.id)}">
                                    ${icon('headphones', 14)}<span>Listen</span>
                                  </button>`
                                : ''
                            }
                            <button type="button" class="btn btn-ghost btn-sm" data-action="inspect-record" data-id="${escapeHtml(rel.id)}">
                              Details
                            </button>
                          </div>
                        </div>
                      </article>
                    `;
                  })
                  .join('')}
              </div>`
      }
    </section>
  `;
}

// =========================================================================
// PAGE 1: EXPLORE
// =========================================================================
function renderExplorePage(state, filteredNovels) {
  const authorTabs = FEATURED_AUTHORS.filter((a) => a !== 'Community');

  return `
    ${renderLiveReleasesSection(state)}

    <section id="catalog">
      <div class="section-header">
        <div>
          <h2 class="section-title">Dark romance library</h2>
          <p class="section-subtitle">${filteredNovels.length} novels · 10 multi-voice preview chapters each · 60 unique character portraits</p>
        </div>
        <div class="toolbar-group">
          <input
            id="library-search"
            type="search"
            class="input search-input"
            placeholder="Filter title, author, or trope…"
            value="${escapeHtml(state.searchQuery)}"
            data-input="search"
          />
        </div>
      </div>

      <div class="filter-bar">
        <div class="filter-tabs-scroll" role="tablist" aria-label="Filter by author">
          ${authorTabs
            .map(
              (author) => `
              <button
                type="button"
                class="filter-tab ${state.selectedAuthor === author ? 'is-active' : ''}"
                data-action="filter-author"
                data-author="${escapeHtml(author)}"
              >
                ${escapeHtml(author)}
              </button>
            `,
            )
            .join('')}
        </div>
      </div>

      ${
        filteredNovels.length === 0
          ? `<div class="surface-card">
              <div class="empty-state">
                <h3>No matching novels</h3>
                <p>Try another author tab or clear your search filter.</p>
                <button type="button" class="btn btn-secondary btn-sm" data-action="clear-library-filters">Show all novels</button>
              </div>
            </div>`
          : `<div class="novels-grid">${filteredNovels.map((n) => renderNovelCard(n, state.savedIds.has(n.id))).join('')}</div>`
      }
    </section>
  `;
}

// =========================================================================
// PAGE 2: AUDIOBOOKS
// =========================================================================
function renderAudiobooksPage(state) {
  const spotlight = CURATED_NOVELS.slice(0, 12);
  const query = state.searchQuery.trim().toLowerCase();
  const list = query
    ? CURATED_NOVELS.filter((n) =>
        `${n.title} ${n.author} ${n.series || ''} ${n.tropes || ''}`.toLowerCase().includes(query),
      )
    : CURATED_NOVELS;

  return `
    <section class="page-hero-strip">
      <div>
        <h2 class="section-title" style="margin-bottom:6px;">Multi-voice audiobook studio</h2>
        <p class="section-subtitle" style="max-width:620px;color:var(--text-secondary);">
          Every novel starts from Chapter 1 with distinct human-sounding voices for Narrator, Hero, and Heroine, Spotify-style controls, speed adjustment, and live line-by-line highlighting.
        </p>
      </div>
      <div class="toolbar-group">
        <button type="button" class="btn btn-primary" data-action="play-novel" data-id="${escapeHtml(spotlight[0]?.id || '')}">
          ${icon('play', 14)}<span>Play featured</span>
        </button>
      </div>
    </section>

    <section>
      <div class="section-header">
        <div>
          <h2 class="section-title">Featured character casts</h2>
          <p class="section-subtitle">Click any audiobook to open the live synced reader &amp; player.</p>
        </div>
        <input
          id="library-search"
          type="search"
          class="input search-input"
          placeholder="Search audiobooks…"
          value="${escapeHtml(state.searchQuery)}"
          data-input="search"
        />
      </div>

      <div class="audiobook-featured-grid">
        ${list
          .slice(0, 60)
          .map(
            (n) => `
            <article class="audio-card">
              <img src="${escapeHtml(n.coverImage)}" alt="${escapeHtml(n.title)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.src='${HERO_IMG}'" />
              <div style="min-width:0;display:grid;gap:6px;">
                <div class="cell-title truncate" style="font-family:var(--font-serif);font-size:20px;">${escapeHtml(n.title)}</div>
                <div class="text-muted truncate" style="font-size:12.5px;">${escapeHtml(n.author)} · ${n.chapters.length} chapters</div>
                <div class="text-muted truncate" style="font-size:11.5px;">${escapeHtml(n.tropes || n.series || 'Dark Romance')}</div>
                <div class="toolbar-group" style="gap:6px;margin-top:2px;">
                  <button type="button" class="btn btn-primary btn-sm" data-action="play-novel" data-id="${escapeHtml(n.id)}">
                    ${icon('play', 13)}<span>Play Ch. 1</span>
                  </button>
                  <button type="button" class="btn btn-icon btn-sm" data-action="toggle-save" data-id="${escapeHtml(n.id)}" aria-label="Save">
                    ${icon(state.savedIds.has(n.id) ? 'bookmark-check' : 'bookmark', 14)}
                  </button>
                </div>
              </div>
            </article>
          `,
          )
          .join('')}
      </div>
    </section>
  `;
}

// =========================================================================
// PAGE 3: MY LIST
// =========================================================================
function renderSavedPage(state) {
  const saved = CURATED_NOVELS.filter((n) => state.savedIds.has(n.id));
  return `
    <section>
      <div class="section-header">
        <div>
          <h2 class="section-title">My saved reading list</h2>
          <p class="section-subtitle">${saved.length} saved novels synced ${state.userProfile ? 'to your account' : 'locally on this device'}.</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-action="user-tab" data-tab="explore">Browse more novels</button>
      </div>

      ${
        saved.length === 0
          ? `<div class="surface-card">
              <div class="empty-state">
                <h3>Your list is empty</h3>
                <p>Bookmark any dark romance novel to keep its audiobook one click away.</p>
                <button type="button" class="btn btn-primary btn-sm" data-action="user-tab" data-tab="explore">Explore library</button>
              </div>
            </div>`
          : `<div class="novels-grid">${saved.map((n) => renderNovelCard(n, true)).join('')}</div>`
      }
    </section>
  `;
}

// =========================================================================
// PAGE 4: MY PERSONAL NOVEL (Write & Upload PDF/TXT/MD -> Play as Audiobook)
// =========================================================================
function renderPersonalNovelPage(state) {
  const isSignedIn = Boolean(state.userProfile);
  const myNovels = state.personalNovels.filter((n) => state.userProfile && n.authorUid === state.userProfile.uid);
  const communityNovels = state.personalNovels.filter(
    (n) => n.visibility === 'public' && (!state.userProfile || n.authorUid !== state.userProfile.uid),
  );
  const form = state.novelDraft;

  return `
    <section class="page-hero-strip">
      <div>
        <h2 class="section-title" style="margin-bottom:6px;">My personal novel studio</h2>
        <p class="section-subtitle" style="color:var(--text-secondary);">
          Write your own dark romance novel chapter by chapter or upload a PDF, TXT, or MD manuscript. Every chapter automatically plays inside the multi-voice Audiobook Studio.
        </p>
      </div>
      ${
        !isSignedIn
          ? `<a href="/login" class="btn btn-primary btn-sm" data-nav="/login">Login to publish</a>`
          : `<label class="btn btn-secondary btn-sm" style="cursor:pointer;">
              ${icon('upload', 14)}<span>${state.parsingManuscript ? 'Parsing file…' : 'Upload PDF / TXT / MD'}</span>
              <input type="file" accept=".pdf,.txt,.md,application/pdf,text/plain" data-file="manuscript" class="sr-only" />
            </label>`
      }
    </section>

    <div class="editor-grid">
      <div class="surface-card" style="padding:22px;">
        <form data-form="personal-novel" style="display:grid;gap:14px;">
          <div class="flex-between">
            <h3 style="margin:0;font-family:var(--font-serif);font-size:24px;">
              ${form.id ? 'Edit personal novel' : 'Write a new novel'}
            </h3>
            ${
              form.id
                ? `<button type="button" class="btn btn-ghost btn-sm" data-action="reset-novel-draft">Cancel edit</button>`
                : ''
            }
          </div>

          ${state.novelFormError ? `<div class="alert alert-error">${escapeHtml(state.novelFormError)}</div>` : ''}

          <div class="field-row-2">
            <div class="field">
              <label for="pn-title">Novel title</label>
              <input id="pn-title" name="title" class="input" maxlength="120" required value="${escapeHtml(form.title)}" placeholder="e.g. Vows of Crimson Glass" data-draft-field="title" />
            </div>
            <div class="field">
              <label for="pn-tropes">Tropes</label>
              <input id="pn-tropes" name="tropes" class="input" maxlength="120" required value="${escapeHtml(form.tropes)}" placeholder="Enemies to Lovers · Secret Society" data-draft-field="tropes" />
            </div>
          </div>

          <div class="field">
            <label for="pn-synopsis">Synopsis</label>
            <textarea id="pn-synopsis" name="synopsis" class="textarea" maxlength="1200" required placeholder="Hook readers with your dark romance premise…" data-draft-field="synopsis">${escapeHtml(form.synopsis)}</textarea>
          </div>

          <div class="field-row-2">
            <div class="field">
              <label for="pn-cover">Cover aesthetic</label>
              <select id="pn-cover" name="coverStyle" class="select" data-draft-field="coverStyle">
                ${ALLOWED_COVER_STYLES.map(
                  (st) => `<option value="${st}" ${form.coverStyle === st ? 'selected' : ''}>${escapeHtml(COVER_STYLE_LABELS[st] || st)}</option>`,
                ).join('')}
              </select>
            </div>
            <div class="field">
              <label for="pn-vis">Visibility</label>
              <select id="pn-vis" name="visibility" class="select" data-draft-field="visibility">
                <option value="public" ${form.visibility === 'public' ? 'selected' : ''}>Public (visible on profile)</option>
                <option value="private" ${form.visibility === 'private' ? 'selected' : ''}>Private (only me)</option>
              </select>
            </div>
          </div>

          <div style="display:grid;gap:12px;">
            <div class="flex-between">
              <label class="field-label">Chapters (${form.chapters.length}/15)</label>
              <button type="button" class="btn btn-secondary btn-sm" data-action="add-novel-chapter">
                ${icon('plus', 13)}<span>Add chapter</span>
              </button>
            </div>

            ${form.chapters
              .map(
                (ch, idx) => `
                <div class="chapter-editor-item">
                  <div class="flex-between gap-2">
                    <input
                      type="text"
                      class="input"
                      style="flex:1;"
                      maxlength="100"
                      placeholder="Chapter ${idx + 1} title"
                      value="${escapeHtml(ch.title)}"
                      data-chapter-idx="${idx}"
                      data-chapter-field="title"
                    />
                    ${
                      form.chapters.length > 1
                        ? `<button type="button" class="btn btn-ghost btn-ghost-danger btn-sm" data-action="remove-novel-chapter" data-idx="${idx}" aria-label="Remove chapter">${icon('trash', 14)}</button>`
                        : ''
                    }
                  </div>
                  <textarea
                    class="textarea"
                    style="min-height:110px;"
                    maxlength="12000"
                    placeholder="Use Narrator:, Hero:, Heroine: lines for multi-voice narration…"
                    data-chapter-idx="${idx}"
                    data-chapter-field="rawText"
                  >${escapeHtml(ch.rawText)}</textarea>
                </div>
              `,
              )
              .join('')}
          </div>

          <div class="toolbar-group" style="justify-content:flex-end;">
            ${
              isSignedIn
                ? `<button type="submit" class="btn btn-primary" ${state.savingNovel ? 'disabled' : ''}>
                    ${state.savingNovel ? 'Publishing…' : form.id ? 'Update novel' : 'Publish personal novel'}
                  </button>`
                : `<a href="/login" class="btn btn-primary" data-nav="/login">Login to save &amp; publish</a>`
            }
          </div>
        </form>
      </div>

      <div style="display:grid;gap:18px;">
        <div class="surface-card" style="padding:18px;">
          <div class="text-muted" style="font-size:12px;margin-bottom:10px;">Live cover preview</div>
          <div class="personal-novel-cover cover-${escapeHtml(form.coverStyle)}">
            <div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#e6c4b8;">HDRN's Original</div>
            <div>
              <div style="font-family:var(--font-serif);font-size:28px;font-weight:700;line-height:1.1;color:#fff7f0;">
                ${escapeHtml(form.title || 'Untitled Midnight Novel')}
              </div>
              <div style="margin-top:6px;font-size:12.5px;color:#e0c9bd;">
                ${escapeHtml(form.tropes || 'Dark Romance')}
              </div>
            </div>
            <div style="font-size:12px;color:#d6b8aa;">
              by ${escapeHtml(state.userProfile?.penName || state.userProfile?.displayName || 'Your Pen Name')}
            </div>
          </div>
        </div>

        <div class="surface-card" style="padding:18px;display:grid;gap:12px;">
          <h3 style="margin:0;font-family:var(--font-serif);font-size:22px;">My published novels (${myNovels.length})</h3>
          ${
            !isSignedIn
              ? `<p class="text-muted" style="margin:0;font-size:13px;">Sign in to save, edit, and share your personal novels.</p>`
              : myNovels.length === 0
                ? `<p class="text-muted" style="margin:0;font-size:13px;">You haven’t published a novel yet.</p>`
                : myNovels
                    .map(
                      (n) => `
                      <div class="chapter-editor-item">
                        <div class="flex-between gap-2">
                          <strong style="font-family:var(--font-serif);font-size:18px;">${escapeHtml(n.title)}</strong>
                          <span class="status-label ${n.visibility === 'public' ? 'status-active' : 'status-archived'}">${escapeHtml(n.visibility)}</span>
                        </div>
                        <div class="text-muted" style="font-size:12px;">${(n.chapters || []).length} chapters · ${escapeHtml(n.tropes)}</div>
                        <div class="toolbar-group" style="gap:6px;">
                          <button type="button" class="btn btn-primary btn-sm" data-action="play-personal-novel" data-id="${escapeHtml(n.id)}">${icon('play', 13)}<span>Listen</span></button>
                          <button type="button" class="btn btn-secondary btn-sm" data-action="edit-personal-novel" data-id="${escapeHtml(n.id)}">Edit</button>
                          <button type="button" class="btn btn-ghost btn-ghost-danger btn-sm" data-action="delete-personal-novel" data-id="${escapeHtml(n.id)}">Delete</button>
                        </div>
                      </div>
                    `,
                    )
                    .join('')
          }
        </div>
      </div>
    </div>

    ${
      communityNovels.length > 0
        ? `<section>
            <h2 class="section-title" style="margin-bottom:14px;">Community author novels (${communityNovels.length})</h2>
            <div class="novels-grid">
              ${communityNovels
                .map(
                  (n) => `
                  <article class="novel-card">
                    <div class="personal-novel-cover cover-${escapeHtml(n.coverStyle || 'crimson-leather')}">
                      <div style="font-size:11px;color:#e6c4b8;">Reader Original</div>
                      <div>
                        <div class="book-cover-title">${escapeHtml(n.title)}</div>
                        <div class="book-cover-author">${escapeHtml(n.authorName)}</div>
                      </div>
                      <div style="font-size:11px;color:#d6b8aa;">${(n.chapters || []).length} chapters</div>
                    </div>
                    <div class="novel-card-body">
                      <p class="novel-card-synopsis">${escapeHtml(n.synopsis)}</p>
                    </div>
                    <div class="novel-card-actions">
                      <button type="button" class="btn btn-primary btn-sm" style="flex:1;" data-action="play-personal-novel" data-id="${escapeHtml(n.id)}">
                        ${icon('headphones', 14)}<span>Listen</span>
                      </button>
                      <button type="button" class="btn btn-secondary btn-sm" data-action="view-profile" data-uid="${escapeHtml(n.authorUid)}">Author</button>
                    </div>
                  </article>
                `,
                )
                .join('')}
            </div>
          </section>`
        : ''
    }
  `;
}

// =========================================================================
// PAGE 5: SEARCH (Curated + Personal + Live Releases + People)
// =========================================================================
function renderSearchPage(state) {
  const q = state.searchQuery.trim().toLowerCase();
  const matchedNovels = q
    ? CURATED_NOVELS.filter((n) =>
        `${n.title} ${n.author} ${n.series || ''} ${n.tropes || ''} ${n.synopsis || ''}`.toLowerCase().includes(q),
      )
    : CURATED_NOVELS.slice(0, 12);
  const matchedPersonal = q
    ? state.personalNovels.filter((n) =>
        `${n.title} ${n.authorName} ${n.tropes || ''} ${n.synopsis || ''}`.toLowerCase().includes(q),
      )
    : [];
  const matchedReleases = q
    ? state.records.filter(
        (r) =>
          r.status !== 'archived' &&
          `${r.title} ${r.author || ''} ${r.category || ''} ${r.tropes || ''} ${r.summary || ''}`.toLowerCase().includes(q),
      )
    : [];
  const matchedPeople = q
    ? state.publicProfiles.filter((p) =>
        `${p.displayName} ${p.penName} ${p.handle} ${p.bio || ''} ${p.favoriteTropes || ''}`.toLowerCase().includes(q),
      )
    : [];

  return `
    <section class="search-hero-box">
      <div>
        <h2 class="section-title" style="margin-bottom:4px;">Search HDRN's</h2>
        <p class="section-subtitle">Find dark romance novels, authors, tropes, community novels, live drops, or reader profiles.</p>
      </div>
      <input
        id="page-search-input"
        type="search"
        class="search-big-input"
        placeholder="Search Ana Huang, Rina Kent, Phantom, Mafia, @handle…"
        value="${escapeHtml(state.searchQuery)}"
        data-input="search"
      />
      <div class="filter-tabs-scroll">
        ${['Ana Huang', 'Rina Kent', 'H.D. Carlton', 'Mafia', 'Dark Academia', 'Sports Romance', 'Phantom']
          .map(
            (chip) =>
              `<button type="button" class="filter-tab" data-action="quick-search" data-query="${escapeHtml(chip)}">${escapeHtml(chip)}</button>`,
          )
          .join('')}
      </div>
    </section>

    ${
      matchedPeople.length > 0
        ? `<section>
            <h3 class="section-title" style="font-size:24px;margin-bottom:12px;">Readers &amp; Authors (${matchedPeople.length})</h3>
            <div class="people-grid">
              ${matchedPeople
                .map(
                  (p) => `
                  <article class="person-card">
                    <div class="flex-row gap-3">
                      <span class="profile-avatar-sm ${avatarAccentClass(p.avatarAccent)}">${escapeHtml(initialsOf(p.penName || p.displayName))}</span>
                      <div style="min-width:0;">
                        <div class="cell-title truncate">${escapeHtml(p.penName || p.displayName)}</div>
                        <div class="text-muted truncate" style="font-size:12px;">@${escapeHtml(p.handle)}</div>
                      </div>
                    </div>
                    <button type="button" class="btn btn-secondary btn-sm" data-action="view-profile" data-uid="${escapeHtml(p.uid)}">View profile</button>
                  </article>
                `,
                )
                .join('')}
            </div>
          </section>`
        : ''
    }

    ${
      matchedReleases.length > 0
        ? `<section>
            <h3 class="section-title" style="font-size:24px;margin-bottom:12px;">Live releases (${matchedReleases.length})</h3>
            <div class="releases-grid">
              ${matchedReleases
                .map(
                  (r) => `
                  <article class="release-card">
                    <div class="release-card-body">
                      <div class="release-card-meta"><span>${escapeHtml(r.category)}</span><span>${escapeHtml(r.author || 'HDRN')}</span></div>
                      <h3 class="release-card-title">${escapeHtml(r.title)}</h3>
                      <p class="release-card-text">${escapeHtml(r.summary)}</p>
                    </div>
                    <div class="release-card-footer">
                      <button type="button" class="btn btn-secondary btn-sm" data-action="inspect-record" data-id="${escapeHtml(r.id)}">Details</button>
                    </div>
                  </article>
                `,
                )
                .join('')}
            </div>
          </section>`
        : ''
    }

    ${
      matchedPersonal.length > 0
        ? `<section>
            <h3 class="section-title" style="font-size:24px;margin-bottom:12px;">Community novels (${matchedPersonal.length})</h3>
            <div class="audiobook-featured-grid">
              ${matchedPersonal
                .map(
                  (n) => `
                  <article class="person-card">
                    <div class="cell-title" style="font-family:var(--font-serif);font-size:22px;">${escapeHtml(n.title)}</div>
                    <div class="text-muted" style="font-size:12.5px;">by ${escapeHtml(n.authorName)} · ${(n.chapters || []).length} ch</div>
                    <button type="button" class="btn btn-primary btn-sm" data-action="play-personal-novel" data-id="${escapeHtml(n.id)}">${icon('play', 13)}<span>Listen</span></button>
                  </article>
                `,
                )
                .join('')}
            </div>
          </section>`
        : ''
    }

    <section>
      <h3 class="section-title" style="font-size:24px;margin-bottom:12px;">
        ${q ? `Curated novels matching “${escapeHtml(state.searchQuery)}” (${matchedNovels.length})` : 'Popular in HDRN’s'}
      </h3>
      ${
        matchedNovels.length === 0
          ? `<div class="surface-card"><div class="empty-state"><h3>No curated novels found</h3><p>Try a different title, author, or trope.</p></div></div>`
          : `<div class="novels-grid">${matchedNovels.map((n) => renderNovelCard(n, state.savedIds.has(n.id))).join('')}</div>`
      }
    </section>
  `;
}

// =========================================================================
// PAGE 6: SHORTS (User-uploaded video reels ONLY — NO AI chapter reels!)
// =========================================================================
function renderShortsPage(state) {
  const isSignedIn = Boolean(state.userProfile);

  return `
    <section class="page-hero-strip">
      <div>
        <h2 class="section-title" style="margin-bottom:6px;">Reader shorts</h2>
        <p class="section-subtitle" style="color:var(--text-secondary);">
          Upload your own short book edits, aesthetic clips, and dark romance recommendations as vertical video shorts.
        </p>
      </div>
    </section>

    <div class="shorts-layout">
      <div class="surface-card" style="padding:20px;">
        <h3 style="margin:0 0 12px;font-family:var(--font-serif);font-size:23px;">Upload a short video</h3>
        ${
          !isSignedIn
            ? `<p class="text-muted" style="font-size:13.5px;margin:0 0 12px;">Sign in to upload your own dark romance short video.</p>
               <a href="/login" class="btn btn-primary btn-sm" data-nav="/login">Login to upload</a>`
            : `<form data-form="short-upload" style="display:grid;gap:12px;">
                ${state.shortError ? `<div class="alert alert-error">${escapeHtml(state.shortError)}</div>` : ''}
                <div class="field">
                  <label for="short-novel">Tagged novel</label>
                  <select id="short-novel" name="novelId" class="select">
                    <option value="general">General Dark Romance</option>
                    ${CURATED_NOVELS.map((n) => `<option value="${escapeHtml(n.id)}">${escapeHtml(n.title)} — ${escapeHtml(n.author)}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="short-caption">Caption</label>
                  <textarea id="short-caption" name="caption" class="textarea" maxlength="400" required placeholder="Share a favorite quote or reading aesthetic…"></textarea>
                </div>
                <div class="field">
                  <label for="short-file">Video file (MP4, WebM, or MOV · max 25MB)</label>
                  <input id="short-file" name="videoFile" type="file" accept="video/mp4,video/webm,video/quicktime" class="input" required />
                </div>
                <button type="submit" class="btn btn-primary" ${state.uploadingShort ? 'disabled' : ''}>
                  ${icon('upload', 14)}<span>${state.uploadingShort ? 'Uploading…' : 'Post short'}</span>
                </button>
              </form>`
        }
      </div>

      <div>
        ${
          state.shorts.length === 0
            ? `<div class="surface-card">
                <div class="empty-state">
                  <h3>No shorts uploaded yet</h3>
                  <p>Be the first reader to post a short dark romance video reel to HDRN’s.</p>
                </div>
              </div>`
            : `<div class="shorts-grid">
                ${state.shorts
                  .map((sh) => {
                    const safeUrl = sanitizeVideoUrl(sh.videoUrl);
                    const isMine = state.userProfile && sh.authorUid === state.userProfile.uid;
                    return `
                      <article class="short-card">
                        ${
                          safeUrl
                            ? `<video class="short-video-el" src="${escapeHtml(safeUrl)}" controls playsinline preload="metadata"></video>`
                            : `<div class="short-video-el" style="display:flex;align-items:center;justify-content:center;color:var(--text-muted);">Video unavailable</div>`
                        }
                        <div class="short-card-body">
                          <div class="flex-between gap-2">
                            <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 4px;min-height:auto;" data-action="view-profile" data-uid="${escapeHtml(sh.authorUid)}">
                              @${escapeHtml(sh.authorHandle || 'reader')}
                            </button>
                            ${
                              isMine
                                ? `<button type="button" class="btn btn-ghost btn-ghost-danger btn-sm" style="padding:2px 6px;min-height:auto;" data-action="delete-short" data-id="${escapeHtml(sh.id)}">Delete</button>`
                                : ''
                            }
                          </div>
                          <div style="font-size:13.5px;color:var(--text-ivory);line-height:1.45;">${escapeHtml(sh.caption)}</div>
                          <div class="text-muted" style="font-size:11.5px;">${escapeHtml(sh.novelTitle || "HDRN's")}</div>
                        </div>
                      </article>
                    `;
                  })
                  .join('')}
              </div>`
        }
      </div>
    </div>
  `;
}

// =========================================================================
// PAGE 7: CHATS (Real-time Global Lounge + 1-on-1 DMs)
// =========================================================================
function renderChatsPage(state) {
  if (!state.userProfile) {
    return `
      <div class="surface-card">
        <div class="empty-state">
          <h3>Join HDRN's Chats</h3>
          <p>Sign in to talk inside the Velvet Reader Lounge or send direct messages to authors and friends.</p>
          <a href="/login" class="btn btn-primary" data-nav="/login">Login to chat</a>
        </div>
      </div>
    `;
  }

  const activeChat = state.chats.find((c) => c.id === state.activeChatId) || state.chats[0] || null;
  const displayChatTitle = (room) => {
    if (!room) return 'Chats';
    if (room.isGlobal) return room.title || "HDRN's Velvet Lounge";
    const names = room.participantNames || {};
    const otherUid = (room.participants || []).find((p) => p !== state.userProfile.uid);
    return (otherUid && names[otherUid]) || room.title || 'Direct message';
  };

  return `
    <div class="section-header" style="margin-bottom:0;">
      <div>
        <h2 class="section-title">Chats</h2>
        <p class="section-subtitle">Real-time reader lounge and 1-on-1 direct messages.</p>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" data-action="user-tab" data-tab="profile">Find people to message</button>
    </div>

    <div class="chats-shell">
      <aside class="chats-sidebar">
        <div style="padding:12px 14px;border-bottom:1px solid var(--border);font-weight:600;font-size:13px;">Conversations</div>
        <div class="chats-list">
          ${
            state.chats.length === 0
              ? `<div class="text-muted" style="padding:12px;font-size:12.5px;">Connecting to lounge…</div>`
              : state.chats
                  .map(
                    (room) => `
                    <button
                      type="button"
                      class="chat-room-btn ${activeChat?.id === room.id ? 'is-active' : ''}"
                      data-action="select-chat"
                      data-id="${escapeHtml(room.id)}"
                    >
                      <div class="truncate" style="font-weight:600;font-size:13.5px;">${escapeHtml(displayChatTitle(room))}</div>
                      <div class="text-muted truncate" style="font-size:12px;">${escapeHtml(room.lastMessage || 'No messages yet')}</div>
                    </button>
                  `,
                  )
                  .join('')
          }
        </div>
      </aside>

      <section class="chat-thread-pane">
        <div class="chat-thread-header">
          <div>
            <div style="font-family:var(--font-serif);font-size:22px;font-weight:600;">${escapeHtml(displayChatTitle(activeChat))}</div>
            <div class="text-muted" style="font-size:12px;">${activeChat?.isGlobal ? 'Public community lounge' : 'Direct message thread'}</div>
          </div>
        </div>

        <div class="chat-messages-scroll" id="chat-messages-scroll">
          ${
            state.chatMessages.length === 0
              ? `<div class="text-muted" style="margin:auto;text-align:center;font-size:13.5px;">No messages yet. Break the silence…</div>`
              : state.chatMessages
                  .map((msg) => {
                    const isMine = msg.senderUid === state.userProfile.uid;
                    return `
                      <div class="chat-bubble ${isMine ? 'is-mine' : ''}">
                        <span class="chat-bubble-sender">${escapeHtml(isMine ? 'You' : msg.senderName || 'Reader')}</span>
                        <span style="white-space:pre-wrap;word-break:break-word;">${escapeHtml(msg.text)}</span>
                        <span class="text-muted" style="font-size:10.5px;">${escapeHtml(formatTimestamp(msg.createdAt))}</span>
                      </div>
                    `;
                  })
                  .join('')
          }
        </div>

        <form class="chat-composer" data-form="chat-message">
          <input
            type="text"
            name="text"
            class="input"
            style="flex:1;"
            maxlength="1000"
            placeholder="Write a message…"
            required
            autocomplete="off"
          />
          <button type="submit" class="btn btn-primary btn-sm">
            ${icon('send', 14)}<span>Send</span>
          </button>
        </form>
      </section>
    </div>
  `;
}

// =========================================================================
// PAGE 8: MY PROFILE & COMMUNITY PROFILES (Instagram-style + Follow + Message)
// =========================================================================
function renderProfilePage(state) {
  const isCommunityView =
    state.userTab === 'community-profile' &&
    state.viewedProfileUid &&
    state.viewedProfileUid !== state.userProfile?.uid;

  const targetProfile = isCommunityView
    ? state.publicProfiles.find((p) => p.uid === state.viewedProfileUid) || null
    : state.userProfile
      ? {
          uid: state.userProfile.uid,
          displayName: state.userProfile.displayName,
          penName: state.userProfile.penName || state.userProfile.displayName,
          handle: state.userProfile.handle || 'hdrn_reader',
          bio: state.userProfile.bio || '',
          favoriteTropes: state.userProfile.favoriteTropes || '',
          avatarAccent: state.userProfile.avatarAccent || 'crimson',
        }
      : null;

  const otherPeople = state.publicProfiles.filter((p) => !state.userProfile || p.uid !== state.userProfile.uid);

  const countFollowers = (uid) => state.follows.filter((f) => f.targetUid === uid).length;
  const countFollowing = (uid) => state.follows.filter((f) => f.followerUid === uid).length;
  const isFollowing = (uid) =>
    Boolean(state.userProfile && state.follows.some((f) => f.followerUid === state.userProfile.uid && f.targetUid === uid));

  const targetNovels = targetProfile
    ? state.personalNovels.filter(
        (n) => n.authorUid === targetProfile.uid && (n.visibility === 'public' || !isCommunityView),
      )
    : [];
  const targetShorts = targetProfile ? state.shorts.filter((s) => s.authorUid === targetProfile.uid) : [];

  return `
    ${
      targetProfile
        ? `<section class="profile-banner-card">
            <div class="profile-avatar-lg ${avatarAccentClass(targetProfile.avatarAccent)}">
              ${escapeHtml(initialsOf(targetProfile.penName || targetProfile.displayName))}
            </div>
            <div>
              <div class="flex-between" style="flex-wrap:wrap;gap:12px;">
                <div>
                  <h2 style="margin:0;font-family:var(--font-serif);font-size:32px;line-height:1.1;">
                    ${escapeHtml(targetProfile.penName || targetProfile.displayName)}
                  </h2>
                  <div class="text-muted" style="font-size:14px;">@${escapeHtml(targetProfile.handle)}</div>
                </div>
                <div class="toolbar-group" style="gap:8px;">
                  ${
                    isCommunityView
                      ? `${
                          state.userProfile
                            ? `<button type="button" class="btn ${isFollowing(targetProfile.uid) ? 'btn-secondary' : 'btn-primary'} btn-sm" data-action="toggle-follow" data-uid="${escapeHtml(targetProfile.uid)}">
                                ${isFollowing(targetProfile.uid) ? 'Following' : 'Follow'}
                              </button>
                              <button type="button" class="btn btn-secondary btn-sm" data-action="message-user" data-uid="${escapeHtml(targetProfile.uid)}">
                                ${icon('message', 14)}<span>Message</span>
                              </button>`
                            : `<a href="/login" class="btn btn-primary btn-sm" data-nav="/login">Login to follow</a>`
                        }
                        <button type="button" class="btn btn-ghost btn-sm" data-action="user-tab" data-tab="profile">My profile</button>`
                      : `<button type="button" class="btn btn-secondary btn-sm" data-action="open-edit-profile">
                          ${icon('pencil', 13)}<span>Edit profile</span>
                        </button>`
                  }
                </div>
              </div>

              <div class="profile-stats-row">
                <button type="button" class="profile-stat-btn" data-action="open-follow-modal" data-uid="${escapeHtml(targetProfile.uid)}" data-kind="followers">
                  <strong>${countFollowers(targetProfile.uid)}</strong> followers
                </button>
                <button type="button" class="profile-stat-btn" data-action="open-follow-modal" data-uid="${escapeHtml(targetProfile.uid)}" data-kind="following">
                  <strong>${countFollowing(targetProfile.uid)}</strong> following
                </button>
                <span class="profile-stat-btn"><strong>${targetNovels.length}</strong> novels</span>
                <span class="profile-stat-btn"><strong>${targetShorts.length}</strong> shorts</span>
              </div>

              <p style="margin:6px 0 8px;color:var(--text-secondary);max-width:640px;">${escapeHtml(targetProfile.bio || 'No bio added yet.')}</p>
              <div style="font-size:12.5px;color:#e7c0b7;">Favorite tropes: ${escapeHtml(targetProfile.favoriteTropes || 'Dark Romance')}</div>
            </div>
          </section>

          <section>
            <h3 class="section-title" style="font-size:24px;margin-bottom:14px;">
              ${isCommunityView ? `${escapeHtml(targetProfile.penName || targetProfile.displayName)}’s posts` : 'My novels & shorts'}
            </h3>
            ${
              targetNovels.length === 0 && targetShorts.length === 0
                ? `<div class="surface-card"><div class="empty-state"><h3>No posts yet</h3><p>${isCommunityView ? 'This reader hasn’t published novels or shorts yet.' : 'Publish a personal novel or upload a short video to showcase it on your profile.'}</p></div></div>`
                : `<div class="novels-grid">
                    ${targetNovels
                      .map(
                        (n) => `
                        <article class="novel-card">
                          <div class="personal-novel-cover cover-${escapeHtml(n.coverStyle || 'crimson-leather')}">
                            <div style="font-size:11px;color:#e6c4b8;">Novel</div>
                            <div class="book-cover-title">${escapeHtml(n.title)}</div>
                            <div style="font-size:11px;color:#d6b8aa;">${(n.chapters || []).length} chapters</div>
                          </div>
                          <div class="novel-card-actions">
                            <button type="button" class="btn btn-primary btn-sm" style="flex:1;" data-action="play-personal-novel" data-id="${escapeHtml(n.id)}">${icon('play', 13)}<span>Listen</span></button>
                          </div>
                        </article>
                      `,
                      )
                      .join('')}
                    ${targetShorts
                      .map((sh) => {
                        const safeUrl = sanitizeVideoUrl(sh.videoUrl);
                        return `
                          <article class="short-card">
                            ${safeUrl ? `<video class="short-video-el" src="${escapeHtml(safeUrl)}" controls playsinline preload="metadata"></video>` : ''}
                            <div class="short-card-body">
                              <div style="font-size:12.5px;color:var(--text-ivory);">${escapeHtml(sh.caption)}</div>
                            </div>
                          </article>
                        `;
                      })
                      .join('')}
                  </div>`
            }
          </section>`
        : `<section class="surface-card">
            <div class="empty-state">
              <h3>Your HDRN's profile</h3>
              <p>Sign in to customize your bio, follow authors, publish novels, upload shorts, and message other readers.</p>
              <a href="/login" class="btn btn-primary" data-nav="/login">Login to create profile</a>
            </div>
          </section>`
    }

    <section>
      <div class="section-header">
        <div>
          <h3 class="section-title" style="font-size:26px;">Discover readers &amp; authors</h3>
          <p class="section-subtitle">Follow fellow dark romance lovers and send direct messages.</p>
        </div>
      </div>
      ${
        otherPeople.length === 0
          ? `<div class="surface-card"><div class="empty-state"><h3>No community profiles yet</h3><p>As more readers sign in, their profiles will appear here.</p></div></div>`
          : `<div class="people-grid">
              ${otherPeople
                .map(
                  (p) => `
                  <article class="person-card">
                    <div class="flex-row gap-3">
                      <span class="profile-avatar-sm ${avatarAccentClass(p.avatarAccent)}">${escapeHtml(initialsOf(p.penName || p.displayName))}</span>
                      <div style="min-width:0;">
                        <div class="cell-title truncate">${escapeHtml(p.penName || p.displayName)}</div>
                        <div class="text-muted truncate" style="font-size:12px;">@${escapeHtml(p.handle)} · ${countFollowers(p.uid)} followers</div>
                      </div>
                    </div>
                    <p class="novel-card-synopsis">${escapeHtml(p.bio || 'Dark romance reader inside HDRN’s.')}</p>
                    <div class="toolbar-group" style="gap:6px;">
                      <button type="button" class="btn btn-secondary btn-sm" style="flex:1;" data-action="view-profile" data-uid="${escapeHtml(p.uid)}">Profile</button>
                      ${
                        state.userProfile
                          ? `<button type="button" class="btn ${isFollowing(p.uid) ? 'btn-secondary' : 'btn-primary'} btn-sm" data-action="toggle-follow" data-uid="${escapeHtml(p.uid)}">${isFollowing(p.uid) ? 'Following' : 'Follow'}</button>
                             <button type="button" class="btn btn-icon btn-sm" aria-label="Message ${escapeHtml(p.penName || p.displayName)}" data-action="message-user" data-uid="${escapeHtml(p.uid)}">${icon('message', 14)}</button>`
                          : ''
                      }
                    </div>
                  </article>
                `,
                )
                .join('')}
            </div>`
      }
    </section>
  `;
}

// =========================================================================
// MAIN READER / USER PANEL SHELL
// =========================================================================
export function renderReaderApp(state, filteredNovels, { isUserPanel }) {
  let contentHtml = '';
  if (state.userTab === 'audiobooks') contentHtml = renderAudiobooksPage(state);
  else if (state.userTab === 'saved') contentHtml = renderSavedPage(state);
  else if (state.userTab === 'personal-novel') contentHtml = renderPersonalNovelPage(state);
  else if (state.userTab === 'search') contentHtml = renderSearchPage(state);
  else if (state.userTab === 'shorts') contentHtml = renderShortsPage(state);
  else if (state.userTab === 'chats') contentHtml = renderChatsPage(state);
  else if (state.userTab === 'profile' || state.userTab === 'community-profile') contentHtml = renderProfilePage(state);
  else contentHtml = renderExplorePage(state, filteredNovels);

  const showHero = state.userTab === 'explore';

  return `
    ${renderAtmosphere(state)}
    ${renderTopNavbar(state)}

    ${
      showHero
        ? `<section class="hero-banner">
            <img class="hero-bg-img" src="${HERO_IMG}" alt="HDRN's gothic dark romance archive" referrerpolicy="no-referrer" />
            <div class="hero-scrim"></div>
            <div class="hero-content">
              <div class="hero-kicker">${
                isUserPanel
                  ? `Signed in as ${escapeHtml(state.userProfile?.displayName || 'Reader')} · ${state.userProfile?.role === 'admin' ? 'Admin' : 'User'}`
                  : "HDRN's Dark Romance Archive"
              }</div>
              <h1 class="hero-title">Obsessive stories, voiced in shadow</h1>
              <p class="hero-subtitle">
                Explore 60 dark romance novels with unique character-matched portraits, listen with multi-voice HD narration, connect with readers, write your own novel, and receive real-time drops from the Admin Panel.
              </p>
              <div class="hero-actions">
                <button type="button" class="btn btn-primary" data-action="play-novel" data-id="${escapeHtml(CURATED_NOVELS[0]?.id || '')}">
                  ${icon('play', 14)}<span>Start listening</span>
                </button>
                <button type="button" class="btn btn-secondary" data-action="user-tab" data-tab="personal-novel">
                  ${icon('pencil', 14)}<span>Write my novel</span>
                </button>
                ${
                  isUserPanel && state.userProfile?.role === 'admin'
                    ? `<a href="/admin" class="btn btn-secondary" data-nav="/admin">Open Admin Panel</a>`
                    : !isUserPanel
                      ? `<a href="/login" class="btn btn-secondary" data-nav="/login">Login</a>`
                      : ''
                }
              </div>
            </div>
          </section>`
        : ''
    }

    <main class="hdrn-main">
      ${contentHtml}
    </main>

    ${renderFooter()}
    ${renderDetailDrawer(state, false)}
    ${renderEditProfileModal(state)}
    ${renderFollowModal(state)}
    ${renderToasts(state)}
  `;
}

// =========================================================================
// PROFILE MODALS (Edit Profile & Followers/Following)
// =========================================================================
function renderEditProfileModal(state) {
  if (!state.editProfileModal || !state.userProfile) return '';
  const { form, saving, error } = state.editProfileModal;

  return `
    <div class="backdrop" data-action="backdrop-close">
      <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="edit-prof-title">
        <div class="modal-header">
          <h2 id="edit-prof-title">Edit your profile</h2>
          <button type="button" class="btn btn-ghost" data-action="close-modal" aria-label="Close">${icon('x', 18)}</button>
        </div>
        <form class="modal-body" data-form="edit-profile">
          ${error ? `<div class="alert alert-error">${escapeHtml(error)}</div>` : ''}
          <div class="field-row-2">
            <div class="field">
              <label for="prof-pen">Pen / display name</label>
              <input id="prof-pen" name="penName" class="input" maxlength="80" required value="${escapeHtml(form.penName)}" />
            </div>
            <div class="field">
              <label for="prof-handle">Handle (@)</label>
              <input id="prof-handle" name="handle" class="input" maxlength="32" required value="${escapeHtml(form.handle)}" />
            </div>
          </div>
          <div class="field">
            <label for="prof-bio">Bio</label>
            <textarea id="prof-bio" name="bio" class="textarea" maxlength="500">${escapeHtml(form.bio)}</textarea>
          </div>
          <div class="field-row-2">
            <div class="field">
              <label for="prof-tropes">Favorite tropes</label>
              <input id="prof-tropes" name="favoriteTropes" class="input" maxlength="160" value="${escapeHtml(form.favoriteTropes)}" />
            </div>
            <div class="field">
              <label for="prof-accent">Avatar color</label>
              <select id="prof-accent" name="avatarAccent" class="select">
                ${ALLOWED_AVATAR_ACCENTS.map((a) => `<option value="${a}" ${form.avatarAccent === a ? 'selected' : ''}>${a.charAt(0).toUpperCase() + a.slice(1)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="modal-footer" style="padding:14px 0 0;margin:4px 0 0;">
            <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
            <button type="submit" class="btn btn-primary" ${saving ? 'disabled' : ''}>${saving ? 'Saving…' : 'Save profile'}</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderFollowModal(state) {
  if (!state.followModal) return '';
  const { uid, kind } = state.followModal;
  const rels =
    kind === 'followers'
      ? state.follows.filter((f) => f.targetUid === uid).map((f) => f.followerUid)
      : state.follows.filter((f) => f.followerUid === uid).map((f) => f.targetUid);
  const profiles = rels
    .map((id) => state.publicProfiles.find((p) => p.uid === id))
    .filter(Boolean);

  return `
    <div class="backdrop" data-action="backdrop-close">
      <div class="modal-panel" style="max-width:440px;" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h2>${kind === 'followers' ? 'Followers' : 'Following'}</h2>
          <button type="button" class="btn btn-ghost" data-action="close-modal" aria-label="Close">${icon('x', 18)}</button>
        </div>
        <div class="modal-body">
          ${
            profiles.length === 0
              ? `<div class="text-muted" style="text-align:center;padding:18px;">No ${kind} yet.</div>`
              : profiles
                  .map(
                    (p) => `
                    <div class="flex-between gap-2" style="padding:6px 0;border-bottom:1px solid var(--border);">
                      <div class="flex-row gap-3">
                        <span class="profile-avatar-sm ${avatarAccentClass(p.avatarAccent)}">${escapeHtml(initialsOf(p.penName || p.displayName))}</span>
                        <div>
                          <div class="cell-title">${escapeHtml(p.penName || p.displayName)}</div>
                          <div class="text-muted" style="font-size:12px;">@${escapeHtml(p.handle)}</div>
                        </div>
                      </div>
                      <button type="button" class="btn btn-secondary btn-sm" data-action="view-profile" data-uid="${escapeHtml(p.uid)}">View</button>
                    </div>
                  `,
                  )
                  .join('')
          }
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// ADMIN PANEL (/admin)
// =========================================================================
function renderAdminSidebar(state) {
  const name = state.userProfile?.displayName || 'Admin';
  return `
    <div class="sidebar-scrim ${state.mobileMenuOpen ? 'open' : ''}" data-action="close-menu"></div>
    <aside class="sidebar ${state.mobileMenuOpen ? 'open' : ''}" aria-label="Admin navigation">
      <div class="sidebar-brand">
        <a href="/admin" class="brand-mark" data-nav="/admin">
          ${skullCrestSvg()}
          <span>HDRN's</span>
        </a>
        ${
          state.mobileMenuOpen
            ? `<button type="button" class="btn btn-ghost" data-action="close-menu" aria-label="Close menu">${icon('x', 18)}</button>`
            : ''
        }
      </div>

      <nav class="sidebar-nav">
        <div class="nav-section-label">Admin console</div>
        <button type="button" class="nav-item ${state.adminTab === 'releases' ? 'active' : ''}" data-action="admin-tab" data-tab="releases">
          ${icon('book', 16)}<span>Live releases</span>
        </button>
        <button type="button" class="nav-item ${state.adminTab === 'catalog' ? 'active' : ''}" data-action="admin-tab" data-tab="catalog">
          ${icon('grid', 16)}<span>Curated catalog (60)</span>
        </button>
        <button type="button" class="nav-item ${state.adminTab === 'users' ? 'active' : ''}" data-action="admin-tab" data-tab="users">
          ${icon('users', 16)}<span>Users &amp; roles</span>
        </button>
        <button type="button" class="nav-item ${state.adminTab === 'sql' ? 'active' : ''}" data-action="admin-tab" data-tab="sql">
          ${codeSvg()}<span>SQL &amp; RLS schema</span>
        </button>
      </nav>

      <nav class="sidebar-nav">
        <div class="nav-section-label">Reader view</div>
        <a href="/user" class="nav-item" data-nav="/user">
          ${icon('headphones', 16)}<span>Switch to User Panel</span>
        </a>
        <a href="/user" target="_blank" rel="noopener" class="nav-item">
          ${externalSvg()}<span>Open /user in new tab</span>
        </a>
      </nav>

      <div class="sidebar-footer">
        <div class="account-summary">
          <div class="account-name">${escapeHtml(name)}</div>
          <div class="account-meta">Admin · ${escapeHtml(state.userProfile?.email || '')}</div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" style="width:100%;" data-action="sign-out">
          ${icon('logout', 14)}<span>Sign out</span>
        </button>
      </div>
    </aside>
  `;
}

function renderAdminStats(records) {
  let published = 0;
  let drafts = 0;
  for (const r of records) {
    if (r.status === 'active') published += 1;
    else if (r.status === 'pending') drafts += 1;
  }
  return `
    <div class="stats-strip" role="region" aria-label="HDRN's counts">
      <div class="stat-cell">
        <div class="stat-label">Live releases</div>
        <div class="stat-value tabular-nums">${records.length}</div>
      </div>
      <div class="stat-cell">
        <div class="stat-label">Published</div>
        <div class="stat-value tabular-nums">${published}</div>
      </div>
      <div class="stat-cell">
        <div class="stat-label">Drafts</div>
        <div class="stat-value tabular-nums">${drafts}</div>
      </div>
      <div class="stat-cell">
        <div class="stat-label">Curated novels</div>
        <div class="stat-value tabular-nums">${CURATED_NOVELS.length}</div>
      </div>
    </div>
  `;
}

function renderAdminReleasesTab(state, filteredRecords) {
  const statuses = [
    { key: 'all', label: 'All' },
    { key: 'active', label: 'Published' },
    { key: 'pending', label: 'Draft' },
    { key: 'archived', label: 'Archived' },
  ];

  return `
    <div class="page-header-row">
      <div>
        <h1 class="page-title">Live releases &amp; drops</h1>
        <p class="page-subtitle">Create, edit, or delete HDRN's announcements and audio drops. Every update syncs live to <span class="mono">/user</span>.</p>
      </div>
      <button type="button" class="btn btn-primary" data-action="open-create">
        ${icon('plus', 15)}<span>New release</span>
      </button>
    </div>

    ${state.recordsError ? `<div class="alert alert-error">${escapeHtml(state.recordsError)}</div>` : ''}
    ${renderAdminStats(state.records)}

    <div class="toolbar">
      <div class="toolbar-group">
        <input
          id="admin-search"
          type="search"
          class="input search-input"
          placeholder="Search title, author, or trope…"
          value="${escapeHtml(state.adminSearch)}"
          data-input="admin-search"
        />
        <div class="segmented" role="group" aria-label="Filter releases">
          ${statuses
            .map(
              (st) => `
              <button
                type="button"
                class="${state.statusFilter === st.key ? 'active' : ''}"
                data-action="filter-status"
                data-value="${st.key}"
              >
                ${st.label}
              </button>
            `,
            )
            .join('')}
        </div>
      </div>
    </div>

    <div class="surface-card">
      ${
        state.recordsLoading
          ? `<div style="padding:32px;color:var(--text-secondary);">Loading live releases…</div>`
          : filteredRecords.length === 0
            ? `<div class="empty-state">
                <h3>${state.records.length === 0 ? 'No live releases yet' : 'No matching releases'}</h3>
                <p>${
                  state.records.length === 0
                    ? 'Publish your first HDRN’s novel drop or load the starter set to test live sync with /user.'
                    : 'Clear your filters to view all releases.'
                }</p>
                ${
                  state.records.length === 0
                    ? `<div class="toolbar-group" style="margin-top:8px;">
                        <button type="button" class="btn btn-primary btn-sm" data-action="open-create">New release</button>
                        <button type="button" class="btn btn-secondary btn-sm" data-action="seed-samples" ${state.seeding ? 'disabled' : ''}>
                          ${state.seeding ? 'Loading…' : 'Load starter drops'}
                        </button>
                      </div>`
                    : `<button type="button" class="btn btn-secondary btn-sm" data-action="clear-admin-filters">Clear filters</button>`
                }
              </div>`
            : `<div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Release</th>
                      <th>Category</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Updated</th>
                      <th class="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${filteredRecords
                      .map((rec) => {
                        const flashed = state.flashIds.has(rec.id);
                        return `
                          <tr class="clickable ${flashed ? 'row-flash' : ''}" data-action="inspect-record" data-id="${escapeHtml(rec.id)}">
                            <td>
                              <div class="cell-title-row">
                                <img
                                  class="table-thumb"
                                  src="${escapeHtml(rec.coverImage || HERO_IMG)}"
                                  alt="${escapeHtml(rec.title)}"
                                  referrerpolicy="no-referrer"
                                  onerror="this.src='${HERO_IMG}'"
                                />
                                <div>
                                  <div class="cell-title">${escapeHtml(rec.title)}</div>
                                  <div class="cell-summary">${escapeHtml(rec.author || 'HDRN Editorial')} · ${escapeHtml(rec.summary)}</div>
                                </div>
                              </div>
                            </td>
                            <td>${escapeHtml(rec.category)}</td>
                            <td>${escapeHtml(priorityLabel(rec.priority))}</td>
                            <td><span class="status-label ${statusClass(rec.status)}">${escapeHtml(statusLabel(rec.status))}</span></td>
                            <td class="mono text-muted" style="font-size:12px;white-space:nowrap;">${escapeHtml(formatTimestamp(rec.updatedAt))}</td>
                            <td class="text-right" data-stop="true">
                              <div class="cell-actions">
                                ${
                                  rec.chapterText && rec.chapterText.trim()
                                    ? `<button type="button" class="btn btn-ghost btn-sm" data-action="play-release" data-id="${escapeHtml(rec.id)}">Listen</button>`
                                    : ''
                                }
                                <button type="button" class="btn btn-ghost btn-sm" data-action="open-edit" data-id="${escapeHtml(rec.id)}">Edit</button>
                                <button type="button" class="btn btn-ghost btn-ghost-danger btn-sm" data-action="confirm-delete" data-id="${escapeHtml(rec.id)}">Delete</button>
                              </div>
                            </td>
                          </tr>
                        `;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>`
      }
    </div>
  `;
}

function renderAdminCatalogTab() {
  return `
    <div class="page-header-row">
      <div>
        <h1 class="page-title">Curated catalog (${CURATED_NOVELS.length})</h1>
        <p class="page-subtitle">All built-in HDRN's dark romance novels with unique character-matched covers and 10 multi-voice preview chapters each.</p>
      </div>
    </div>

    <div class="surface-card">
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Novel</th>
              <th>Series</th>
              <th>Chapters</th>
              <th class="text-right">Audio</th>
            </tr>
          </thead>
          <tbody>
            ${CURATED_NOVELS.map(
              (novel) => `
              <tr>
                <td>
                  <div class="cell-title-row">
                    <img class="table-thumb" src="${escapeHtml(novel.coverImage)}" alt="${escapeHtml(novel.title)}" loading="lazy" referrerpolicy="no-referrer" />
                    <div>
                      <div class="cell-title">${escapeHtml(novel.title)}</div>
                      <div class="text-muted" style="font-size:12px;">${escapeHtml(novel.author)}</div>
                    </div>
                  </div>
                </td>
                <td class="text-muted">${escapeHtml(novel.series || 'Standalone')}</td>
                <td class="mono">${novel.chapters.length} ch · 140 lines</td>
                <td class="text-right">
                  <button type="button" class="btn btn-secondary btn-sm" data-action="play-novel" data-id="${escapeHtml(novel.id)}">
                    ${icon('headphones', 13)}<span>Play</span>
                  </button>
                </td>
              </tr>
            `,
            ).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderAdminUsersTab(state) {
  return `
    <div class="page-header-row">
      <div>
        <h1 class="page-title">Users &amp; roles</h1>
        <p class="page-subtitle">Control who routes to <span class="mono">/admin</span> versus read-only <span class="mono">/user</span>.</p>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" data-action="refresh-users">Refresh list</button>
    </div>

    ${state.usersError ? `<div class="alert alert-error">${escapeHtml(state.usersError)}</div>` : ''}

    <div class="surface-card">
      ${
        state.usersLoading
          ? `<div style="padding:28px;color:var(--text-secondary);">Loading accounts…</div>`
          : state.users.length === 0
            ? `<div class="empty-state"><h3>No accounts loaded</h3><p>Signed-in readers will appear here for role management.</p></div>`
            : `<div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Reader</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th class="text-right">Access control</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${state.users
                      .map((u) => {
                        const email = String(u.email || '').toLowerCase();
                        const isBootstrap = email === BOOTSTRAP_ADMIN_EMAIL;
                        const role = u.role === 'admin' ? 'admin' : 'user';
                        const nextRole = role === 'admin' ? 'user' : 'admin';
                        return `
                          <tr>
                            <td>
                              <div class="cell-title">${escapeHtml(u.displayName || 'HDRN Reader')}</div>
                              <div class="text-muted" style="font-size:12px;">${isBootstrap ? 'Primary admin' : u.uid === state.userProfile?.uid ? 'Current account' : 'Reader'}</div>
                            </td>
                            <td class="mono" style="font-size:12.5px;">${escapeHtml(u.email || '—')}</td>
                            <td>
                              <span class="status-label ${role === 'admin' ? 'status-active' : 'status-archived'}">
                                ${role === 'admin' ? 'Admin' : 'User'}
                              </span>
                            </td>
                            <td class="text-right">
                              ${
                                isBootstrap
                                  ? '<span class="text-muted" style="font-size:12px;">Protected owner</span>'
                                  : `<button
                                      type="button"
                                      class="btn btn-secondary btn-sm"
                                      data-action="toggle-role"
                                      data-uid="${escapeHtml(u.uid)}"
                                      data-role="${nextRole}"
                                      ${state.updatingUserUid === u.uid ? 'disabled' : ''}
                                    >
                                      ${
                                        state.updatingUserUid === u.uid
                                          ? 'Updating…'
                                          : role === 'admin'
                                            ? 'Set as user'
                                            : 'Promote to admin'
                                      }
                                    </button>`
                              }
                            </td>
                          </tr>
                        `;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>`
      }
    </div>
  `;
}

function renderAdminSqlTab(state) {
  return `
    <div class="page-header-row">
      <div>
        <h1 class="page-title">SQL &amp; RLS schema</h1>
        <p class="page-subtitle">HDRN's PostgreSQL tables, Realtime publication, and Row Level Security policies restricting writes/deletes to admins only.</p>
      </div>
    </div>

    <div class="surface-card">
      <div class="sql-header">
        <div>
          <div style="font-weight:600;">supabase/schema.sql</div>
          <div class="text-muted" style="font-size:12px;">profiles · novels · saved_novels · Realtime · Admin-only RLS</div>
        </div>
        <div class="toolbar-group">
          <button type="button" class="btn btn-secondary btn-sm" data-action="copy-sql">${state.sqlCopied ? 'Copied' : 'Copy SQL'}</button>
          <button type="button" class="btn btn-primary btn-sm" data-action="download-sql">Download schema.sql</button>
        </div>
      </div>
      <pre class="sql-pre"><code>${escapeHtml(SUPABASE_SCHEMA_SQL)}</code></pre>
    </div>
  `;
}

function renderRecordModal(state) {
  if (!state.recordModal) return '';
  const { mode, form, saving, error } = state.recordModal;
  const isEdit = mode === 'edit';

  return `
    <div class="backdrop" data-action="backdrop-close">
      <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="rec-modal-title">
        <div class="modal-header">
          <h2 id="rec-modal-title">${isEdit ? 'Edit HDRN’s release' : 'Publish new release'}</h2>
          <button type="button" class="btn btn-ghost" data-action="close-modal" aria-label="Close modal">${icon('x', 18)}</button>
        </div>

        <form class="modal-body" data-form="record">
          ${error ? `<div class="alert alert-error">${escapeHtml(error)}</div>` : ''}

          <div class="field-row-2">
            <div class="field">
              <label for="rec-title">Title</label>
              <input id="rec-title" name="title" type="text" class="input" maxlength="120" required value="${escapeHtml(form.title)}" placeholder="e.g. The Keeper — Bonus Audio" />
            </div>
            <div class="field">
              <label for="rec-author">Author</label>
              <input id="rec-author" name="author" type="text" class="input" maxlength="80" required value="${escapeHtml(form.author)}" placeholder="e.g. Ana Huang" />
            </div>
          </div>

          <div class="field">
            <label for="rec-summary">Synopsis / Update summary</label>
            <textarea id="rec-summary" name="summary" class="textarea" maxlength="1000" required placeholder="Shown live on the User Panel.">${escapeHtml(form.summary)}</textarea>
          </div>

          <div class="field-row-3">
            <div class="field">
              <label for="rec-category">Category</label>
              <select id="rec-category" name="category" class="select">
                ${ALLOWED_CATEGORIES.map((c) => `<option value="${c}" ${form.category === c ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="rec-priority">Priority</label>
              <select id="rec-priority" name="priority" class="select">
                ${ALLOWED_PRIORITIES.map((p) => `<option value="${p}" ${form.priority === p ? 'selected' : ''}>${priorityLabel(p)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="rec-status">Status</label>
              <select id="rec-status" name="status" class="select">
                ${ALLOWED_STATUSES.map((s) => `<option value="${s}" ${form.status === s ? 'selected' : ''}>${statusLabel(s)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="field-row-2">
            <div class="field">
              <label for="rec-cover">Cover portrait</label>
              <select id="rec-cover" name="coverImage" class="select">
                ${COVER_PRESETS.map((p) => `<option value="${escapeHtml(p.value)}" ${form.coverImage === p.value ? 'selected' : ''}>${escapeHtml(p.label)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="rec-tropes">Tropes</label>
              <input id="rec-tropes" name="tropes" type="text" class="input" maxlength="180" value="${escapeHtml(form.tropes)}" placeholder="Enemies to Lovers · Gothic" />
            </div>
          </div>

          <div class="field">
            <label for="rec-chapter">Optional audiobook preview script (Narrator: / Hero: / Heroine:)</label>
            <textarea id="rec-chapter" name="chapterText" class="textarea" maxlength="4000" placeholder="Narrator: Rain tapped softly against the stained glass.&#10;Heroine: I never expected to see you here.">${escapeHtml(form.chapterText)}</textarea>
          </div>

          <div class="modal-footer" style="padding:14px 0 0;margin:4px 0 0;">
            <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
            <button type="submit" class="btn btn-primary" ${saving ? 'disabled' : ''}>
              ${saving ? 'Saving…' : isEdit ? 'Save changes' : 'Publish live'}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderDeleteModal(state) {
  if (!state.deleteTarget) return '';
  const { record, deleting, error } = state.deleteTarget;
  return `
    <div class="backdrop" data-action="backdrop-close">
      <div class="modal-panel" style="max-width:440px;" role="dialog" aria-modal="true" aria-labelledby="del-title">
        <div class="modal-header">
          <h2 id="del-title">Delete release</h2>
          <button type="button" class="btn btn-ghost" data-action="close-modal" aria-label="Close modal">${icon('x', 18)}</button>
        </div>
        <div class="modal-body">
          ${error ? `<div class="alert alert-error">${escapeHtml(error)}</div>` : ''}
          <p style="margin:0;color:var(--text-secondary);">
            Delete <strong style="color:var(--text-ivory);">${escapeHtml(record.title)}</strong>? It will be removed immediately from every connected User Panel.
          </p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
          <button type="button" class="btn btn-danger" data-action="execute-delete" ${deleting ? 'disabled' : ''}>
            ${deleting ? 'Deleting…' : 'Delete release'}
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderDetailDrawer(state, isAdminView) {
  if (!state.inspectedRecord) return '';
  const rec = state.inspectedRecord;
  const hasAudio = Boolean(rec.chapterText && rec.chapterText.trim());
  return `
    <div class="backdrop backdrop-drawer" data-action="backdrop-close">
      <aside class="drawer-panel" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <div class="modal-header">
          <h2 id="drawer-title">Release details</h2>
          <button type="button" class="btn btn-ghost" data-action="close-modal" aria-label="Close drawer">${icon('x', 18)}</button>
        </div>
        <div class="modal-body">
          <img
            src="${escapeHtml(rec.coverImage || HERO_IMG)}"
            alt="${escapeHtml(rec.title)}"
            style="width:100%;height:210px;object-fit:cover;object-position:center 20%;border-radius:var(--radius-sm);border:1px solid var(--border);"
            referrerpolicy="no-referrer"
            onerror="this.src='${HERO_IMG}'"
          />
          <div>
            <span class="status-label ${statusClass(rec.status)}">${escapeHtml(statusLabel(rec.status))}</span>
            <h3 style="margin:10px 0 6px;font-family:var(--font-serif);font-size:26px;line-height:1.15;">${escapeHtml(rec.title)}</h3>
            <div class="text-muted" style="font-size:13px;margin-bottom:10px;">${escapeHtml(rec.author || 'HDRN Editorial')} · ${escapeHtml(rec.tropes || rec.category)}</div>
            <p style="margin:0;color:var(--text-secondary);line-height:1.65;white-space:pre-wrap;">${escapeHtml(rec.summary)}</p>
          </div>
          <div class="detail-meta-grid">
            <div>
              <div class="detail-meta-label">Category</div>
              <div class="detail-meta-value">${escapeHtml(rec.category)}</div>
            </div>
            <div>
              <div class="detail-meta-label">Priority</div>
              <div class="detail-meta-value">${escapeHtml(priorityLabel(rec.priority))}</div>
            </div>
            <div>
              <div class="detail-meta-label">Published by</div>
              <div class="detail-meta-value">${escapeHtml(rec.createdByName || 'Admin')}</div>
            </div>
            <div>
              <div class="detail-meta-label">Last updated</div>
              <div class="detail-meta-value mono" style="font-size:12px;">${escapeHtml(formatTimestamp(rec.updatedAt))}</div>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          ${
            hasAudio
              ? `<button type="button" class="btn btn-primary" style="margin-right:auto;" data-action="play-release" data-id="${escapeHtml(rec.id)}">${icon('headphones', 14)}<span>Listen</span></button>`
              : ''
          }
          ${
            isAdminView
              ? `<button type="button" class="btn btn-ghost btn-ghost-danger" data-action="confirm-delete" data-id="${escapeHtml(rec.id)}">Delete</button>
                 <button type="button" class="btn btn-secondary" data-action="open-edit" data-id="${escapeHtml(rec.id)}">Edit</button>`
              : `<button type="button" class="btn btn-secondary" data-action="close-modal">Close</button>`
          }
        </div>
      </aside>
    </div>
  `;
}

function renderToasts(state) {
  if (!state.toasts || state.toasts.length === 0) return '';
  return `
    <div class="toast-region" aria-live="polite" aria-atomic="true">
      ${state.toasts.map((t) => `<div class="toast">${escapeHtml(t.text)}</div>`).join('')}
    </div>
  `;
}

export function renderAdminPanel(state, filteredRecords) {
  const crumb =
    state.adminTab === 'catalog'
      ? 'Curated catalog'
      : state.adminTab === 'users'
        ? 'Users & roles'
        : state.adminTab === 'sql'
          ? 'SQL & RLS schema'
          : 'Live releases';

  let bodyHtml = '';
  if (state.adminTab === 'catalog') bodyHtml = renderAdminCatalogTab();
  else if (state.adminTab === 'users') bodyHtml = renderAdminUsersTab(state);
  else if (state.adminTab === 'sql') bodyHtml = renderAdminSqlTab(state);
  else bodyHtml = renderAdminReleasesTab(state, filteredRecords);

  return `
    <div class="workspace-shell">
      ${renderAdminSidebar(state)}
      <div class="main-column">
        <header class="topbar">
          <div class="topbar-left">
            <button type="button" class="btn btn-ghost mobile-menu-btn" data-action="open-menu" aria-label="Open menu">
              ${icon('menu', 20)}
            </button>
            <div class="breadcrumbs">HDRN's Admin / <strong>${escapeHtml(crumb)}</strong></div>
          </div>
          <div class="topbar-actions">
            <a href="/user" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Open User Panel</a>
          </div>
        </header>
        <main class="workspace-content">
          ${bodyHtml}
        </main>
      </div>
    </div>
    ${renderRecordModal(state)}
    ${renderDeleteModal(state)}
    ${renderDetailDrawer(state, true)}
    ${renderToasts(state)}
  `;
}
