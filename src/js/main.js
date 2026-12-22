import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { createAudiobookController } from './audiobookPlayer.js';
import { CURATED_NOVELS } from './curatedNovels.js';
import { auth, googleProvider } from './firebase.js';
import {
  addToSavedList,
  createRecord,
  createShortVideo,
  deletePersonalNovel,
  deleteRecord,
  deleteShortVideo,
  ensureDirectChat,
  ensureGlobalLounge,
  ensureUserAccount,
  fetchAllFollows,
  fetchAllUsers,
  fetchPersonalNovels,
  fetchPublicProfiles,
  fetchReadingProgress,
  fetchSavedList,
  fetchShorts,
  followUser,
  publishPersonalNovel,
  removeFromSavedList,
  saveReadingProgress,
  saveUserProfile,
  seedSampleRecords,
  sendChatMessage,
  subscribeChatMessages,
  subscribeRecords,
  subscribeUserChats,
  unfollowUser,
  updateRecord,
  updateUserRole,
} from './firestoreService.js';
import { parseUploadedManuscriptFile } from './manuscriptParser.js';
import { SUPABASE_SCHEMA_SQL } from './portalSchemaSql.js';
import {
  renderAdminPanel,
  renderBootScreen,
  renderLoginPage,
  renderReaderApp,
} from './views.js';

const rootEl = document.getElementById('app');
const audiobookEl = document.getElementById('audiobook-root');

function createEmptyNovelDraft() {
  return {
    id: null,
    title: '',
    tropes: 'Dark Romance · Obsession · Slow Burn',
    synopsis: '',
    coverStyle: 'crimson-leather',
    visibility: 'public',
    chapters: [
      {
        title: 'Chapter 1: Midnight Oath',
        narratorVoice: 'Multi-Character Cast',
        rawText:
          'Narrator: Candlelight flickered along the wet iron balcony as velvet curtains parted.\nHeroine: You promised you would never step back into this house.\nHero: I made a hundred promises to save my soul. None of them survived you.',
      },
    ],
  };
}

function loadGuestSavedIds() {
  try {
    const raw = localStorage.getItem('nb_guest_saved');
    return raw
      ? new Set(JSON.parse(raw))
      : new Set(['twisted-love-ana-huang', 'haunting-adeline-hd-carlton']);
  } catch {
    return new Set(['twisted-love-ana-huang']);
  }
}

function saveGuestSavedIds(set) {
  try {
    localStorage.setItem('nb_guest_saved', JSON.stringify([...set]));
  } catch {
    // Ignore storage limits
  }
}

function parseScriptToLines(rawText) {
  const rows = String(rawText || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (rows.length === 0) {
    return [{ speaker: 'Narrator', voiceRole: 'narrator', text: 'Midnight settled over the archive.' }];
  }

  return rows.slice(0, 180).map((row) => {
    const colonIdx = row.indexOf(':');
    if (colonIdx > 0 && colonIdx < 28) {
      const speaker = row.slice(0, colonIdx).trim();
      const text = row.slice(colonIdx + 1).trim();
      if (speaker && text) {
        return { speaker, text };
      }
    }
    return { speaker: 'Narrator', voiceRole: 'narrator', text: row };
  });
}

function releaseToPlayableNovel(rec) {
  return {
    id: rec.id,
    title: rec.title,
    author: rec.author || 'HDRN Editorial',
    series: rec.category || 'Live Release',
    tropes: rec.tropes || rec.category || 'Dark Romance',
    synopsis: rec.summary || '',
    coverImage: rec.coverImage || '/src/assets/images/hero_gothic_library_1796712959453.jpg',
    hasAudiobook: true,
    chapters: [
      {
        title: 'Chapter 1: Preview Scene',
        duration: '04:30',
        lines: parseScriptToLines(rec.chapterText),
      },
    ],
  };
}

function personalNovelToPlayable(n) {
  const chapters = (n.chapters || []).map((ch, idx) => ({
    title: ch.title || `Chapter ${idx + 1}`,
    duration: '04:00',
    lines: parseScriptToLines(ch.rawText),
  }));
  return {
    id: n.id,
    title: n.title,
    author: n.authorName || 'HDRN Author',
    series: 'Personal Novel',
    tropes: n.tropes || 'Dark Romance',
    synopsis: n.synopsis || '',
    coverStyle: n.coverStyle || 'crimson-leather',
    coverImage: '/src/assets/images/hero_gothic_library_1796712959453.jpg',
    hasAudiobook: true,
    chapters: chapters.length > 0 ? chapters : [{ title: 'Chapter 1', duration: '03:00', lines: parseScriptToLines('') }],
  };
}

const state = {
  route: normalizePath(window.location.pathname),
  authReady: false,
  signingIn: false,
  authError: '',
  userProfile: null,

  spiderVisible: true,
  witchMinimized: false,

  userTab: 'explore',
  adminTab: 'releases',
  mobileMenuOpen: false,
  readerMobileMenuOpen: false,

  selectedAuthor: 'All Authors',
  searchQuery: '',
  adminSearch: '',
  statusFilter: 'all',
  savedIds: loadGuestSavedIds(),
  readingProgress: {},

  // Community & Personal Novels
  publicProfiles: [],
  follows: [],
  viewedProfileUid: null,
  editProfileModal: null,
  followModal: null,

  personalNovels: [],
  novelDraft: createEmptyNovelDraft(),
  savingNovel: false,
  parsingManuscript: false,
  novelFormError: '',

  shorts: [],
  uploadingShort: false,
  shortError: '',

  chats: [],
  activeChatId: null,
  chatMessages: [],

  // Real-time Admin <-> User Releases
  records: [],
  recordsLoading: false,
  recordsError: '',
  hasLoadedInitialSnapshot: false,
  flashIds: new Set(),

  users: [],
  usersLoading: false,
  usersError: '',
  updatingUserUid: null,

  recordModal: null,
  deleteTarget: null,
  inspectedRecord: null,
  seeding: false,
  sqlCopied: false,
  toasts: [],
};

let progressSaveTimer = null;
const audioController = createAudiobookController({
  rootEl: audiobookEl,
  onProgressChange: (novelId, chapterIndex, lineIndex) => {
    state.readingProgress[novelId] = { novelId, chapterIndex, lineIndex };
    if (state.userProfile?.uid) {
      window.clearTimeout(progressSaveTimer);
      progressSaveTimer = window.setTimeout(() => {
        saveReadingProgress(state.userProfile.uid, novelId, chapterIndex, lineIndex).catch(() => {});
      }, 900);
    }
  },
  onStateChange: () => {},
});

let unsubscribeRecords = null;
let unsubscribeChats = null;
let unsubscribeMessages = null;
let toastSeq = 0;

// Auto-hide crawling spider after its left->right pass completes (~11.5s)
window.setTimeout(() => {
  state.spiderVisible = false;
  const overlay = document.querySelector('.spider-crawl-overlay');
  if (overlay) overlay.remove();
}, 11500);

function normalizePath(pathname) {
  const clean = String(pathname || '/').replace(/\/+$/, '') || '/';
  if (clean === '/admin' || clean === '/user' || clean === '/login') {
    return clean;
  }
  return '/';
}

function navigate(path, { replace = false } = {}) {
  const target = normalizePath(path);
  if (window.location.pathname !== target) {
    if (replace) window.history.replaceState({}, '', target);
    else window.history.pushState({}, '', target);
  }
  state.route = target;
  state.mobileMenuOpen = false;
  state.readerMobileMenuOpen = false;
  enforceRouteAccess();
  render();
}

function enforceRouteAccess() {
  if (!state.authReady) return;

  if (!state.userProfile) {
    if (state.route === '/admin' || state.route === '/user') {
      state.route = '/login';
      window.history.replaceState({}, '', '/login');
    }
    return;
  }

  const isAdmin = state.userProfile.role === 'admin';
  if (state.route === '/login') {
    const dest = isAdmin ? '/admin' : '/user';
    state.route = dest;
    window.history.replaceState({}, '', dest);
    return;
  }

  if (state.route === '/admin' && !isAdmin) {
    state.route = '/user';
    window.history.replaceState({}, '', '/user');
    showToast('Redirected to User Panel (read-only reader access).');
  }
}

function showToast(text) {
  const id = ++toastSeq;
  state.toasts = [...state.toasts.slice(-2), { id, text }];
  renderToastsOnly();
  window.setTimeout(() => {
    state.toasts = state.toasts.filter((t) => t.id !== id);
    renderToastsOnly();
  }, 3200);
}

function renderToastsOnly() {
  const existing = document.querySelector('.toast-region');
  if (state.toasts.length === 0) {
    if (existing) existing.remove();
    return;
  }
  if (!existing) {
    render();
    return;
  }
  existing.innerHTML = state.toasts
    .map((t) => {
      const div = document.createElement('div');
      div.className = 'toast';
      div.textContent = t.text;
      return div.outerHTML;
    })
    .join('');
}

function getFilteredNovels() {
  const q = state.searchQuery.trim().toLowerCase();
  return CURATED_NOVELS.filter((novel) => {
    if (state.selectedAuthor !== 'All Authors' && novel.author !== state.selectedAuthor) {
      return false;
    }
    if (q) {
      const hay = `${novel.title} ${novel.author} ${novel.series || ''} ${novel.tropes || ''} ${novel.synopsis || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function getFilteredAdminRecords() {
  const q = state.adminSearch.trim().toLowerCase();
  return state.records.filter((rec) => {
    if (state.statusFilter !== 'all' && rec.status !== state.statusFilter) return false;
    if (q) {
      const hay = `${rec.title || ''} ${rec.author || ''} ${rec.category || ''} ${rec.tropes || ''} ${rec.summary || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

// =========================================================================
// DATA LOADING & REALTIME LISTENERS
// =========================================================================
async function loadCommunityData(uid = null) {
  const [profilesRes, followsRes, novelsRes, shortsRes] = await Promise.allSettled([
    fetchPublicProfiles(),
    fetchAllFollows(),
    fetchPersonalNovels(uid),
    fetchShorts(),
  ]);

  if (profilesRes.status === 'fulfilled') state.publicProfiles = profilesRes.value;
  if (followsRes.status === 'fulfilled') state.follows = followsRes.value;
  if (novelsRes.status === 'fulfilled') state.personalNovels = novelsRes.value;
  if (shortsRes.status === 'fulfilled') state.shorts = shortsRes.value;
  render();
}

function startRecordsListener() {
  stopRecordsListener();
  state.recordsLoading = true;
  state.recordsError = '';
  state.hasLoadedInitialSnapshot = false;

  unsubscribeRecords = subscribeRecords(
    (items, changedIds, docChanges) => {
      const wasInitial = !state.hasLoadedInitialSnapshot;
      state.records = items;
      state.recordsLoading = false;
      state.recordsError = '';
      state.hasLoadedInitialSnapshot = true;

      if (state.inspectedRecord) {
        state.inspectedRecord = items.find((i) => i.id === state.inspectedRecord.id) || null;
      }

      if (!wasInitial && docChanges.length > 0) {
        state.flashIds = new Set(changedIds);
        const first = docChanges[0];
        const title = first.doc.data()?.title || 'Release';
        if (first.type === 'added') showToast(`New release: ${title}`);
        else if (first.type === 'modified') showToast(`Updated: ${title}`);
        else if (first.type === 'removed') showToast(`Removed: ${title}`);
        window.setTimeout(() => {
          state.flashIds = new Set();
        }, 2000);
      }
      render();
    },
    (error) => {
      state.recordsLoading = false;
      state.recordsError = error?.message || 'Unable to sync live releases.';
      render();
    },
  );
}

function stopRecordsListener() {
  if (typeof unsubscribeRecords === 'function') {
    unsubscribeRecords();
    unsubscribeRecords = null;
  }
  state.records = [];
  state.hasLoadedInitialSnapshot = false;
}

function stopChatListeners() {
  if (typeof unsubscribeChats === 'function') {
    unsubscribeChats();
    unsubscribeChats = null;
  }
  if (typeof unsubscribeMessages === 'function') {
    unsubscribeMessages();
    unsubscribeMessages = null;
  }
  state.chats = [];
  state.chatMessages = [];
  state.activeChatId = null;
}

function selectChatRoom(chatId) {
  if (!chatId) return;
  if (typeof unsubscribeMessages === 'function') {
    unsubscribeMessages();
    unsubscribeMessages = null;
  }
  state.activeChatId = chatId;
  state.chatMessages = [];
  render();

  unsubscribeMessages = subscribeChatMessages(
    chatId,
    (items) => {
      state.chatMessages = items;
      render();
      const scroller = document.getElementById('chat-messages-scroll');
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
    },
    () => {
      showToast('Unable to load chat messages.');
    },
  );
}

async function startChatListeners(profile) {
  stopChatListeners();
  await ensureGlobalLounge(profile);
  unsubscribeChats = subscribeUserChats(
    profile.uid,
    (rooms) => {
      state.chats = rooms;
      if (!state.activeChatId && rooms.length > 0) {
        selectChatRoom(rooms[0].id);
      } else {
        render();
      }
    },
    () => {},
  );
}

async function loadUsersIfAdmin() {
  if (state.userProfile?.role !== 'admin') return;
  state.usersLoading = true;
  state.usersError = '';
  render();
  try {
    state.users = await fetchAllUsers();
  } catch (err) {
    state.usersError = err instanceof Error ? err.message : 'Could not load reader accounts.';
  } finally {
    state.usersLoading = false;
    render();
  }
}

// =========================================================================
// RENDER
// =========================================================================
function render() {
  if (!state.authReady) {
    rootEl.innerHTML = renderBootScreen();
    return;
  }

  const activeEl = document.activeElement;
  const focusId =
    activeEl &&
    (activeEl.id === 'library-search' ||
      activeEl.id === 'page-search-input' ||
      activeEl.id === 'admin-search')
      ? activeEl.id
      : null;
  const selStart = focusId ? activeEl.selectionStart : null;

  if (state.route === '/login') {
    rootEl.innerHTML = renderLoginPage(state);
  } else if (state.route === '/admin' && state.userProfile?.role === 'admin') {
    rootEl.innerHTML = renderAdminPanel(state, getFilteredAdminRecords());
  } else {
    rootEl.innerHTML = renderReaderApp(state, getFilteredNovels(), {
      isUserPanel: state.route === '/user',
    });
  }

  if (focusId) {
    const input = document.getElementById(focusId);
    if (input) {
      input.focus();
      if (typeof selStart === 'number') input.setSelectionRange(selStart, selStart);
    }
  }
}

// =========================================================================
// AUTH & ACTIONS
// =========================================================================
async function handleSignIn() {
  state.signingIn = true;
  state.authError = '';
  render();
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('popup-closed-by-user')) {
      state.authError = 'Sign-in window closed before finishing.';
    } else if (msg.includes('popup-blocked')) {
      state.authError = 'Pop-up blocked. Please allow pop-ups and try again.';
    } else {
      state.authError = 'Unable to sign in right now. Please try again.';
    }
    state.signingIn = false;
    render();
  }
}

async function handleSignOut() {
  stopRecordsListener();
  stopChatListeners();
  state.recordModal = null;
  state.deleteTarget = null;
  state.inspectedRecord = null;
  state.editProfileModal = null;
  state.followModal = null;
  state.users = [];
  state.savedIds = loadGuestSavedIds();
  await signOut(auth);
  navigate('/login', { replace: true });
}

async function handleToggleSave(novelId) {
  const novel = CURATED_NOVELS.find((n) => n.id === novelId);
  if (!novel) return;
  const isSaved = state.savedIds.has(novelId);
  if (isSaved) state.savedIds.delete(novelId);
  else state.savedIds.add(novelId);
  render();

  if (state.userProfile) {
    try {
      if (isSaved) await removeFromSavedList(state.userProfile.uid, novelId);
      else await addToSavedList(state.userProfile.uid, novel);
    } catch {
      showToast('Could not update saved list right now.');
    }
  } else {
    saveGuestSavedIds(state.savedIds);
  }
}

async function handleToggleFollow(targetUid) {
  if (!state.userProfile) {
    navigate('/login');
    return;
  }
  if (!targetUid || targetUid === state.userProfile.uid) return;
  const existing = state.follows.find(
    (f) => f.followerUid === state.userProfile.uid && f.targetUid === targetUid,
  );
  try {
    if (existing) {
      await unfollowUser(state.userProfile.uid, targetUid);
      state.follows = state.follows.filter((f) => f.id !== existing.id);
      showToast('Unfollowed reader.');
    } else {
      const id = await followUser(state.userProfile.uid, targetUid);
      state.follows = [
        ...state.follows,
        { id, followerUid: state.userProfile.uid, targetUid, isPublic: true },
      ];
      showToast('Now following reader.');
    }
    render();
  } catch (err) {
    showToast(err instanceof Error ? err.message : 'Unable to update follow status.');
  }
}

async function handleMessageUser(targetUid) {
  if (!state.userProfile) {
    navigate('/login');
    return;
  }
  const targetProfile = state.publicProfiles.find((p) => p.uid === targetUid);
  if (!targetProfile) {
    showToast('Could not locate reader profile.');
    return;
  }
  try {
    const chatId = await ensureDirectChat(state.userProfile, targetProfile);
    if (state.route === '/admin') navigate('/user');
    state.userTab = 'chats';
    selectChatRoom(chatId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    showToast(err instanceof Error ? err.message : 'Unable to open direct message.');
  }
}

async function handleEditProfileSubmit(formEl) {
  if (!state.userProfile || !state.editProfileModal) return;
  const fd = new FormData(formEl);
  const input = {
    displayName: String(fd.get('penName') || state.userProfile.displayName),
    penName: String(fd.get('penName') || ''),
    handle: String(fd.get('handle') || ''),
    bio: String(fd.get('bio') || ''),
    favoriteTropes: String(fd.get('favoriteTropes') || ''),
    avatarAccent: String(fd.get('avatarAccent') || 'crimson'),
  };
  state.editProfileModal = { ...state.editProfileModal, form: input, saving: true, error: '' };
  render();

  try {
    const updated = await saveUserProfile(state.userProfile.uid, input);
    state.userProfile = { ...state.userProfile, ...updated };
    state.publicProfiles = state.publicProfiles.map((p) =>
      p.uid === state.userProfile.uid ? { ...p, ...updated } : p,
    );
    state.editProfileModal = null;
    showToast('Profile updated.');
    render();
  } catch (err) {
    state.editProfileModal = {
      ...state.editProfileModal,
      saving: false,
      error: err instanceof Error ? err.message : 'Could not update profile.',
    };
    render();
  }
}

// =========================================================================
// PERSONAL NOVELS & MANUSCRIPT UPLOAD
// =========================================================================
async function handleManuscriptUpload(file) {
  if (!file) return;
  state.parsingManuscript = true;
  state.novelFormError = '';
  render();
  try {
    const { suggestedTitle, chapters } = await parseUploadedManuscriptFile(file);
    state.novelDraft = {
      ...state.novelDraft,
      title: state.novelDraft.title || suggestedTitle,
      synopsis:
        state.novelDraft.synopsis ||
        `Uploaded manuscript from ${file.name} with ${chapters.length} chapter(s).`,
      chapters,
    };
    showToast(`Parsed ${chapters.length} chapter(s) from ${file.name}.`);
  } catch (err) {
    state.novelFormError = err instanceof Error ? err.message : 'Could not read manuscript file.';
  } finally {
    state.parsingManuscript = false;
    render();
  }
}

async function handlePersonalNovelSubmit() {
  if (!state.userProfile) {
    navigate('/login');
    return;
  }
  state.savingNovel = true;
  state.novelFormError = '';
  render();
  try {
    await publishPersonalNovel(state.novelDraft, state.userProfile);
    const wasEdit = Boolean(state.novelDraft.id);
    state.novelDraft = createEmptyNovelDraft();
    state.personalNovels = await fetchPersonalNovels(state.userProfile.uid);
    showToast(wasEdit ? 'Personal novel updated.' : 'Personal novel published.');
  } catch (err) {
    state.novelFormError = err instanceof Error ? err.message : 'Unable to save personal novel.';
  } finally {
    state.savingNovel = false;
    render();
  }
}

async function handleDeletePersonalNovel(novelId) {
  try {
    await deletePersonalNovel(novelId);
    state.personalNovels = state.personalNovels.filter((n) => n.id !== novelId);
    if (state.novelDraft.id === novelId) state.novelDraft = createEmptyNovelDraft();
    showToast('Personal novel deleted.');
    render();
  } catch (err) {
    showToast(err instanceof Error ? err.message : 'Could not delete novel.');
  }
}

// =========================================================================
// SHORTS VIDEO UPLOAD
// =========================================================================
async function handleShortUploadSubmit(formEl) {
  if (!state.userProfile) {
    navigate('/login');
    return;
  }
  const fd = new FormData(formEl);
  const novelId = String(fd.get('novelId') || 'general');
  const caption = String(fd.get('caption') || '').trim();
  const file = fd.get('videoFile');

  if (!(file instanceof File) || file.size === 0) {
    state.shortError = 'Please choose an MP4, WebM, or MOV video file.';
    render();
    return;
  }
  if (file.size > 25 * 1024 * 1024) {
    state.shortError = 'Video file must be under 25MB.';
    render();
    return;
  }

  const novel = CURATED_NOVELS.find((n) => n.id === novelId);
  const ext = (file.name.split('.').pop() || 'mp4').toLowerCase();

  state.uploadingShort = true;
  state.shortError = '';
  render();
  try {
    const resp = await fetch('/api/shorts/upload', {
      method: 'POST',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        'x-file-ext': ext,
      },
      body: await file.arrayBuffer(),
    });
    const json = await resp.json();
    if (!resp.ok || !json.videoUrl) {
      throw new Error(json.error || 'Video upload failed.');
    }

    await createShortVideo(
      {
        novelId,
        novelTitle: novel ? novel.title : "HDRN's Community",
        caption,
        videoUrl: json.videoUrl,
      },
      state.userProfile,
    );

    state.shorts = await fetchShorts();
    showToast('Short video posted.');
  } catch (err) {
    state.shortError = err instanceof Error ? err.message : 'Unable to upload short video.';
  } finally {
    state.uploadingShort = false;
    render();
  }
}

// =========================================================================
// ADMIN MODALS & ACTIONS
// =========================================================================
function openCreateModal() {
  state.inspectedRecord = null;
  state.recordModal = {
    mode: 'create',
    recordId: null,
    saving: false,
    error: '',
    form: {
      title: '',
      author: 'Ana Huang',
      summary: '',
      category: 'Dark Romance',
      priority: 'high',
      status: 'active',
      coverImage: '/src/assets/images/canon_keeper_1797889227416.jpg',
      tropes: 'Forbidden · Slow Burn · Obsession',
      chapterText: '',
    },
  };
  render();
}

function openEditModal(recordId) {
  const rec = state.records.find((r) => r.id === recordId);
  if (!rec) return;
  state.inspectedRecord = null;
  state.recordModal = {
    mode: 'edit',
    recordId: rec.id,
    saving: false,
    error: '',
    form: {
      title: rec.title || '',
      author: rec.author || 'HDRN Editorial',
      summary: rec.summary || '',
      category: rec.category || 'Dark Romance',
      priority: rec.priority || 'medium',
      status: rec.status || 'active',
      coverImage: rec.coverImage || '/src/assets/images/hero_gothic_library_1796712959453.jpg',
      tropes: rec.tropes || '',
      chapterText: rec.chapterText || '',
    },
  };
  render();
}

function openDeleteModal(recordId) {
  const rec = state.records.find((r) => r.id === recordId);
  if (!rec) return;
  state.inspectedRecord = null;
  state.deleteTarget = { record: rec, deleting: false, error: '' };
  render();
}

function closeOverlays() {
  state.recordModal = null;
  state.deleteTarget = null;
  state.inspectedRecord = null;
  state.editProfileModal = null;
  state.followModal = null;
  render();
}

async function handleRecordSubmit(formEl) {
  if (!state.recordModal) return;
  const fd = new FormData(formEl);
  const input = {
    title: String(fd.get('title') || ''),
    author: String(fd.get('author') || ''),
    summary: String(fd.get('summary') || ''),
    category: String(fd.get('category') || 'Dark Romance'),
    priority: String(fd.get('priority') || 'medium'),
    status: String(fd.get('status') || 'active'),
    coverImage: String(fd.get('coverImage') || ''),
    tropes: String(fd.get('tropes') || ''),
    chapterText: String(fd.get('chapterText') || ''),
  };

  state.recordModal = { ...state.recordModal, form: input, saving: true, error: '' };
  render();

  try {
    if (state.recordModal.mode === 'edit' && state.recordModal.recordId) {
      await updateRecord(state.recordModal.recordId, input);
      state.recordModal = null;
      showToast('Release updated.');
    } else {
      await createRecord(input, state.userProfile);
      state.recordModal = null;
      showToast('Release published live.');
    }
    render();
  } catch (err) {
    if (state.recordModal) {
      state.recordModal = {
        ...state.recordModal,
        saving: false,
        error: err instanceof Error ? err.message : 'Unable to save release.',
      };
      render();
    }
  }
}

async function handleExecuteDelete() {
  if (!state.deleteTarget) return;
  const target = state.deleteTarget.record;
  state.deleteTarget = { ...state.deleteTarget, deleting: true, error: '' };
  render();
  try {
    await deleteRecord(target.id);
    state.deleteTarget = null;
    showToast('Release deleted.');
    render();
  } catch (err) {
    if (state.deleteTarget) {
      state.deleteTarget = {
        ...state.deleteTarget,
        deleting: false,
        error: err instanceof Error ? err.message : 'Unable to delete release.',
      };
      render();
    }
  }
}

async function handleSeedSamples() {
  if (state.seeding || state.userProfile?.role !== 'admin') return;
  state.seeding = true;
  render();
  try {
    await seedSampleRecords(state.userProfile);
    showToast('Loaded starter HDRN’s drops.');
  } catch (err) {
    state.recordsError = err instanceof Error ? err.message : 'Unable to load starter drops.';
  } finally {
    state.seeding = false;
    render();
  }
}

async function handleToggleRole(uid, nextRole) {
  if (state.userProfile?.role !== 'admin') return;
  state.updatingUserUid = uid;
  render();
  try {
    await updateUserRole(uid, nextRole);
    state.users = state.users.map((u) => (u.uid === uid ? { ...u, role: nextRole } : u));
    showToast(`Updated role to ${nextRole}.`);
  } catch (err) {
    state.usersError = err instanceof Error ? err.message : 'Unable to update role.';
  } finally {
    state.updatingUserUid = null;
    render();
  }
}

async function handleCopySql() {
  try {
    await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
    state.sqlCopied = true;
    showToast('SQL & RLS schema copied.');
    render();
    window.setTimeout(() => {
      state.sqlCopied = false;
      render();
    }, 2200);
  } catch {
    showToast('Copy unavailable — use Download schema.sql.');
  }
}

function handleDownloadSql() {
  const blob = new Blob([SUPABASE_SCHEMA_SQL], { type: 'text/sql;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'schema.sql';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// =========================================================================
// EVENT DELEGATION
// =========================================================================
rootEl.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const navEl = target.closest('[data-nav]');
  if (navEl) {
    event.preventDefault();
    const path = navEl.getAttribute('data-nav');
    if (path) navigate(path);
    return;
  }

  const backdrop = target.closest('[data-action="backdrop-close"]');
  if (backdrop && target === backdrop) {
    closeOverlays();
    return;
  }

  const menuBackdrop = target.closest('[data-action="close-reader-menu-backdrop"]');
  if (menuBackdrop && target === menuBackdrop) {
    state.readerMobileMenuOpen = false;
    render();
    return;
  }

  const actionEl = target.closest('[data-action]');
  if (!actionEl) return;

  const action = actionEl.getAttribute('data-action');
  if (action === 'inspect-record' && target.closest('[data-stop="true"]')) return;

  switch (action) {
    case 'sign-in':
      handleSignIn();
      break;
    case 'sign-out':
      handleSignOut();
      break;
    case 'toggle-witch':
      state.witchMinimized = !state.witchMinimized;
      render();
      break;
    case 'open-menu':
      state.mobileMenuOpen = true;
      render();
      break;
    case 'close-menu':
      state.mobileMenuOpen = false;
      render();
      break;
    case 'open-reader-menu':
      state.readerMobileMenuOpen = true;
      render();
      break;
    case 'close-reader-menu':
      state.readerMobileMenuOpen = false;
      render();
      break;
    case 'user-tab': {
      event.preventDefault();
      const tab = actionEl.getAttribute('data-tab') || 'explore';
      state.userTab = tab;
      state.readerMobileMenuOpen = false;
      if (state.route === '/admin' || state.route === '/login') {
        navigate(state.userProfile ? '/user' : '/');
      } else {
        render();
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      break;
    }
    case 'admin-tab': {
      const tab = actionEl.getAttribute('data-tab') || 'releases';
      state.adminTab = tab;
      state.mobileMenuOpen = false;
      if (tab === 'users' && state.users.length === 0) loadUsersIfAdmin();
      else render();
      break;
    }
    case 'refresh-users':
      loadUsersIfAdmin();
      break;
    case 'filter-author':
      state.selectedAuthor = actionEl.getAttribute('data-author') || 'All Authors';
      render();
      break;
    case 'quick-search':
      state.searchQuery = actionEl.getAttribute('data-query') || '';
      render();
      break;
    case 'clear-library-filters':
      state.selectedAuthor = 'All Authors';
      state.searchQuery = '';
      render();
      break;
    case 'filter-status':
      state.statusFilter = actionEl.getAttribute('data-value') || 'all';
      render();
      break;
    case 'clear-admin-filters':
      state.adminSearch = '';
      state.statusFilter = 'all';
      render();
      break;
    case 'toggle-save':
      handleToggleSave(actionEl.getAttribute('data-id'));
      break;
    case 'play-novel': {
      const id = actionEl.getAttribute('data-id');
      const novel = CURATED_NOVELS.find((n) => n.id === id);
      if (novel) {
        const savedProg = state.readingProgress[id];
        audioController.open(novel, {
          startAudio: true,
          chapterIndex: savedProg?.chapterIndex || 0,
          lineIndex: savedProg?.lineIndex || 0,
        });
      }
      break;
    }
    case 'play-personal-novel': {
      const novel = state.personalNovels.find((n) => n.id === actionEl.getAttribute('data-id'));
      if (novel) {
        audioController.open(personalNovelToPlayable(novel), {
          startAudio: true,
          chapterIndex: 0,
          lineIndex: 0,
        });
      }
      break;
    }
    case 'play-release': {
      const rec = state.records.find((r) => r.id === actionEl.getAttribute('data-id'));
      if (rec) {
        audioController.open(releaseToPlayableNovel(rec), {
          startAudio: true,
          chapterIndex: 0,
          lineIndex: 0,
        });
      }
      break;
    }
    case 'add-novel-chapter':
      if (state.novelDraft.chapters.length < 15) {
        state.novelDraft.chapters = [
          ...state.novelDraft.chapters,
          {
            title: `Chapter ${state.novelDraft.chapters.length + 1}`,
            narratorVoice: 'Multi-Character Cast',
            rawText: '',
          },
        ];
        render();
      }
      break;
    case 'remove-novel-chapter': {
      const idx = Number(actionEl.getAttribute('data-idx'));
      if (state.novelDraft.chapters.length > 1) {
        state.novelDraft.chapters = state.novelDraft.chapters.filter((_, i) => i !== idx);
        render();
      }
      break;
    }
    case 'edit-personal-novel': {
      const n = state.personalNovels.find((item) => item.id === actionEl.getAttribute('data-id'));
      if (n) {
        state.novelDraft = {
          id: n.id,
          title: n.title || '',
          tropes: n.tropes || '',
          synopsis: n.synopsis || '',
          coverStyle: n.coverStyle || 'crimson-leather',
          visibility: n.visibility || 'public',
          chapters: (n.chapters || []).map((c) => ({ ...c })),
        };
        state.novelFormError = '';
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      break;
    }
    case 'reset-novel-draft':
      state.novelDraft = createEmptyNovelDraft();
      state.novelFormError = '';
      render();
      break;
    case 'delete-personal-novel':
      handleDeletePersonalNovel(actionEl.getAttribute('data-id'));
      break;
    case 'delete-short': {
      const shortId = actionEl.getAttribute('data-id');
      if (shortId) {
        deleteShortVideo(shortId)
          .then(() => {
            state.shorts = state.shorts.filter((s) => s.id !== shortId);
            showToast('Short deleted.');
            render();
          })
          .catch(() => showToast('Could not delete short.'));
      }
      break;
    }
    case 'select-chat':
      selectChatRoom(actionEl.getAttribute('data-id'));
      break;
    case 'view-profile': {
      const uid = actionEl.getAttribute('data-uid');
      state.followModal = null;
      if (uid && uid === state.userProfile?.uid) {
        state.userTab = 'profile';
        state.viewedProfileUid = null;
      } else {
        state.userTab = 'community-profile';
        state.viewedProfileUid = uid;
      }
      if (state.route === '/admin') navigate('/user');
      else render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      break;
    }
    case 'toggle-follow':
      handleToggleFollow(actionEl.getAttribute('data-uid'));
      break;
    case 'message-user':
      handleMessageUser(actionEl.getAttribute('data-uid'));
      break;
    case 'open-edit-profile':
      if (state.userProfile) {
        state.editProfileModal = {
          saving: false,
          error: '',
          form: {
            penName: state.userProfile.penName || state.userProfile.displayName || '',
            handle: state.userProfile.handle || 'hdrn_reader',
            bio: state.userProfile.bio || '',
            favoriteTropes: state.userProfile.favoriteTropes || '',
            avatarAccent: state.userProfile.avatarAccent || 'crimson',
          },
        };
        render();
      }
      break;
    case 'open-follow-modal':
      state.followModal = {
        uid: actionEl.getAttribute('data-uid'),
        kind: actionEl.getAttribute('data-kind') || 'followers',
      };
      render();
      break;
    case 'open-create':
      openCreateModal();
      break;
    case 'open-edit':
      openEditModal(actionEl.getAttribute('data-id'));
      break;
    case 'confirm-delete':
      openDeleteModal(actionEl.getAttribute('data-id'));
      break;
    case 'execute-delete':
      handleExecuteDelete();
      break;
    case 'inspect-record': {
      const rec = state.records.find((r) => r.id === actionEl.getAttribute('data-id'));
      if (rec) {
        state.inspectedRecord = rec;
        render();
      }
      break;
    }
    case 'close-modal':
      closeOverlays();
      break;
    case 'seed-samples':
      handleSeedSamples();
      break;
    case 'toggle-role':
      handleToggleRole(actionEl.getAttribute('data-uid'), actionEl.getAttribute('data-role'));
      break;
    case 'copy-sql':
      handleCopySql();
      break;
    case 'download-sql':
      handleDownloadSql();
      break;
    default:
      break;
  }
});

rootEl.addEventListener('input', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) {
    return;
  }

  const kind = target.getAttribute('data-input');
  if (kind === 'search') {
    state.searchQuery = target.value;
    render();
    return;
  }
  if (kind === 'admin-search') {
    state.adminSearch = target.value;
    render();
    return;
  }

  const draftField = target.getAttribute('data-draft-field');
  if (draftField) {
    state.novelDraft[draftField] = target.value;
    return;
  }

  const chIdxAttr = target.getAttribute('data-chapter-idx');
  const chField = target.getAttribute('data-chapter-field');
  if (chIdxAttr !== null && chField && state.novelDraft.chapters[Number(chIdxAttr)]) {
    state.novelDraft.chapters[Number(chIdxAttr)][chField] = target.value;
  }
});

rootEl.addEventListener('change', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;

  if (target.getAttribute('data-file') === 'manuscript' && target instanceof HTMLInputElement) {
    const file = target.files?.[0];
    if (file) handleManuscriptUpload(file);
    target.value = '';
    return;
  }

  const draftField = target.getAttribute('data-draft-field');
  if (draftField) {
    state.novelDraft[draftField] = target.value;
    render();
  }
});

rootEl.addEventListener('submit', (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  const kind = form.getAttribute('data-form');

  if (kind === 'record') {
    event.preventDefault();
    handleRecordSubmit(form);
  } else if (kind === 'personal-novel') {
    event.preventDefault();
    handlePersonalNovelSubmit();
  } else if (kind === 'short-upload') {
    event.preventDefault();
    handleShortUploadSubmit(form);
  } else if (kind === 'edit-profile') {
    event.preventDefault();
    handleEditProfileSubmit(form);
  } else if (kind === 'chat-message') {
    event.preventDefault();
    const input = form.querySelector('input[name="text"]');
    const text = input instanceof HTMLInputElement ? input.value.trim() : '';
    if (text && state.activeChatId && state.userProfile) {
      if (input instanceof HTMLInputElement) input.value = '';
      sendChatMessage(state.activeChatId, text, state.userProfile).catch((err) => {
        showToast(err instanceof Error ? err.message : 'Message failed.');
      });
    }
  }
});

document.addEventListener('keydown', (event) => {
  if (
    event.key === 'Escape' &&
    (state.recordModal || state.deleteTarget || state.inspectedRecord || state.editProfileModal || state.followModal)
  ) {
    closeOverlays();
  }
});

window.addEventListener('popstate', () => {
  state.route = normalizePath(window.location.pathname);
  enforceRouteAccess();
  render();
});

// Boot
render();
loadCommunityData(null);

onAuthStateChanged(auth, async (firebaseUser) => {
  state.signingIn = false;

  if (!firebaseUser) {
    stopRecordsListener();
    stopChatListeners();
    state.userProfile = null;
    state.savedIds = loadGuestSavedIds();
    state.readingProgress = {};
    state.authReady = true;
    enforceRouteAccess();
    render();
    loadCommunityData(null);
    return;
  }

  try {
    const profile = await ensureUserAccount(firebaseUser);
    state.userProfile = profile;
    state.authError = '';
    state.authReady = true;

    const [savedRes, progRes] = await Promise.allSettled([
      fetchSavedList(profile.uid),
      fetchReadingProgress(profile.uid),
    ]);
    state.savedIds = savedRes.status === 'fulfilled' ? new Set(savedRes.value) : loadGuestSavedIds();
    state.readingProgress = progRes.status === 'fulfilled' ? progRes.value : {};

    if (state.route === '/login') {
      const dest = profile.role === 'admin' ? '/admin' : '/user';
      state.route = dest;
      window.history.replaceState({}, '', dest);
    } else {
      enforceRouteAccess();
    }

    startRecordsListener();
    startChatListeners(profile);
    loadCommunityData(profile.uid);
    render();
  } catch {
    state.authError = 'Could not load your account role. Please try signing in again.';
    state.userProfile = null;
    state.authReady = true;
    state.route = '/login';
    window.history.replaceState({}, '', '/login');
    render();
  }
});
