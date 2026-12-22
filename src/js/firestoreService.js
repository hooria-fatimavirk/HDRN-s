import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase.js';

export const BOOTSTRAP_ADMIN_EMAIL = 'su92-bscbm-f26-017@superior.edu.pk';

export const ALLOWED_CATEGORIES = [
  'Dark Romance',
  'Mafia',
  'Dark Academia',
  'Sports Romance',
  'Gothic',
  'Announcement',
];
export const ALLOWED_STATUSES = ['active', 'pending', 'archived'];
export const ALLOWED_PRIORITIES = ['low', 'medium', 'high'];
export const ALLOWED_AVATAR_ACCENTS = ['crimson', 'burgundy', 'espresso', 'obsidian'];
export const ALLOWED_COVER_STYLES = [
  'crimson-leather',
  'burgundy-silk',
  'obsidian-thorns',
  'maroon-velvet',
];

const ALL_RULE_CATEGORIES = [
  ...ALLOWED_CATEGORIES,
  'Operations',
  'Finance',
  'Engineering',
  'Support',
  'Policy',
];

const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

function makeSafeId(prefix = 'rec') {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function clampString(val, maxLen) {
  return String(val ?? '').trim().slice(0, maxLen);
}

function sanitizeHandle(raw, fallback = 'hdrn_reader') {
  const cleaned = String(raw ?? '')
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_.]/g, '')
    .slice(0, 32);
  if (cleaned.length >= 2) return cleaned;
  return fallback.slice(0, 32);
}

function toMillis(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (ts instanceof Date) return ts.getTime();
  const parsed = new Date(ts).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function sanitizeCoverPath(raw) {
  const val = clampString(raw, 300);
  if (!val) return '';
  if (val.startsWith('/src/assets/images/') || val.startsWith('/assets/')) return val;
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href.slice(0, 300);
    }
  } catch {
    return '';
  }
  return '';
}

export function sanitizeVideoUrl(raw) {
  const val = clampString(raw, 500);
  if (!val) return '';
  if (val.startsWith('/uploads/shorts/')) return val;
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href.slice(0, 500);
    }
  } catch {
    return '';
  }
  return '';
}

export function sanitizeRecordInput(input) {
  const title = clampString(input?.title, 120);
  const author = clampString(input?.author || 'HDRN Editorial', 80);
  const summary = clampString(input?.summary, 1000);
  const tropes = clampString(input?.tropes || 'Dark Romance · Obsession', 180);
  const coverImage = sanitizeCoverPath(input?.coverImage);
  const chapterText = clampString(input?.chapterText || '', 4000);
  const category = ALL_RULE_CATEGORIES.includes(input?.category) ? input.category : 'Dark Romance';
  const status = ALLOWED_STATUSES.includes(input?.status) ? input.status : 'active';
  const priority = ALLOWED_PRIORITIES.includes(input?.priority) ? input.priority : 'medium';

  if (!title) {
    throw new Error('Novel / release title is required (1–120 characters).');
  }
  if (!summary) {
    throw new Error('Synopsis or update summary is required (1–1000 characters).');
  }

  return { title, author, summary, category, tropes, coverImage, chapterText, status, priority };
}

export function makeDirectChatId(uidA, uidB) {
  const [first, second] = [String(uidA), String(uidB)].sort();
  return `dm_${first.slice(0, 24)}_${second.slice(0, 24)}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

// =========================================================================
// USERS, ROLES & PUBLIC PROFILES
// =========================================================================

export async function ensureUserAccount(firebaseUser) {
  const uid = firebaseUser.uid;
  const email = clampString(firebaseUser.email || '', 160).toLowerCase();
  const displayName = clampString(
    firebaseUser.displayName || (email ? email.split('@')[0] : 'HDRN Reader'),
    80,
  );
  const defaultHandle = sanitizeHandle(
    email ? email.split('@')[0] : `reader_${uid.slice(0, 6)}`,
    `reader_${uid.slice(0, 6)}`,
  );
  const expectedDefaultRole =
    firebaseUser.emailVerified && email === BOOTSTRAP_ADMIN_EMAIL ? 'admin' : 'user';
  const userRef = doc(db, 'users', uid);

  let resolvedProfile = null;
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid,
        displayName,
        penName: displayName,
        handle: defaultHandle,
        bio: 'Late-night reader inside the HDRN’s velvet archive.',
        favoriteTropes: 'Enemies to Lovers · Dark Academia · Mafia',
        email,
        role: expectedDefaultRole,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      resolvedProfile = {
        uid,
        displayName,
        penName: displayName,
        handle: defaultHandle,
        bio: 'Late-night reader inside the HDRN’s velvet archive.',
        favoriteTropes: 'Enemies to Lovers · Dark Academia · Mafia',
        email,
        role: expectedDefaultRole,
        avatarAccent: 'crimson',
      };
    } else {
      const data = snap.data();
      const nextDisplayName = clampString(data.displayName || displayName, 80);
      const nextPenName = clampString(data.penName || nextDisplayName, 80);
      const nextHandle = sanitizeHandle(data.handle || defaultHandle, defaultHandle);
      const nextBio = clampString(data.bio || 'Late-night reader inside the HDRN’s velvet archive.', 500);
      const nextTropes = clampString(
        data.favoriteTropes || 'Enemies to Lovers · Dark Academia · Mafia',
        160,
      );
      const nextEmail = clampString(data.email || email, 160);

      if (!data.role) {
        await updateDoc(userRef, {
          role: expectedDefaultRole,
          displayName: nextDisplayName,
          penName: nextPenName,
          handle: nextHandle,
          bio: nextBio,
          favoriteTropes: nextTropes,
          email: nextEmail,
          updatedAt: serverTimestamp(),
        });
        resolvedProfile = {
          ...data,
          uid,
          displayName: nextDisplayName,
          penName: nextPenName,
          handle: nextHandle,
          bio: nextBio,
          favoriteTropes: nextTropes,
          email: nextEmail,
          role: expectedDefaultRole,
        };
      } else {
        resolvedProfile = {
          ...data,
          uid,
          displayName: nextDisplayName,
          penName: nextPenName,
          handle: nextHandle,
          bio: nextBio,
          favoriteTropes: nextTropes,
          email: nextEmail,
          role: data.role === 'admin' ? 'admin' : 'user',
        };
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  // Ensure matching publicProfiles doc exists so Instagram-style discovery, follows, & DMs work
  try {
    const pubRef = doc(db, 'publicProfiles', uid);
    const pubSnap = await getDoc(pubRef);
    if (!pubSnap.exists()) {
      await setDoc(pubRef, {
        uid,
        handle: resolvedProfile.handle || defaultHandle,
        displayName: resolvedProfile.displayName || displayName,
        penName: resolvedProfile.penName || resolvedProfile.displayName || displayName,
        bio: resolvedProfile.bio || '',
        favoriteTropes: resolvedProfile.favoriteTropes || '',
        avatarAccent: 'crimson',
        isPublic: true,
        updatedAt: serverTimestamp(),
      });
      resolvedProfile.avatarAccent = 'crimson';
    } else {
      const pub = pubSnap.data();
      resolvedProfile.avatarAccent = ALLOWED_AVATAR_ACCENTS.includes(pub.avatarAccent)
        ? pub.avatarAccent
        : 'crimson';
      if (pub.handle) resolvedProfile.handle = pub.handle;
      if (pub.penName) resolvedProfile.penName = pub.penName;
      if (typeof pub.bio === 'string') resolvedProfile.bio = pub.bio;
      if (typeof pub.favoriteTropes === 'string') resolvedProfile.favoriteTropes = pub.favoriteTropes;
    }
  } catch (err) {
    console.warn('Public profile sync warning:', err);
  }

  return resolvedProfile;
}

export async function saveUserProfile(uid, input) {
  if (!uid || !ID_PATTERN.test(uid)) {
    throw new Error('Authentication required.');
  }
  const displayName = clampString(input?.displayName || 'HDRN Reader', 80);
  const penName = clampString(input?.penName || displayName, 80);
  const handle = sanitizeHandle(input?.handle || displayName, `reader_${uid.slice(0, 6)}`);
  const bio = clampString(input?.bio || '', 500);
  const favoriteTropes = clampString(input?.favoriteTropes || '', 160);
  const avatarAccent = ALLOWED_AVATAR_ACCENTS.includes(input?.avatarAccent)
    ? input.avatarAccent
    : 'crimson';

  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName,
      penName,
      handle,
      bio,
      favoriteTropes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }

  const pubRef = doc(db, 'publicProfiles', uid);
  try {
    const pubSnap = await getDoc(pubRef);
    const pubPayload = {
      uid,
      handle,
      displayName,
      penName,
      bio,
      favoriteTropes,
      avatarAccent,
      isPublic: true,
      updatedAt: serverTimestamp(),
    };
    if (!pubSnap.exists()) {
      await setDoc(pubRef, pubPayload);
    } else {
      await updateDoc(pubRef, {
        handle,
        displayName,
        penName,
        bio,
        favoriteTropes,
        avatarAccent,
        isPublic: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `publicProfiles/${uid}`);
  }

  return { displayName, penName, handle, bio, favoriteTropes, avatarAccent };
}

export async function fetchPublicProfiles() {
  const path = 'publicProfiles';
  try {
    const q = query(collection(db, path), where('isPublic', '==', true), limit(120));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ uid: d.id, ...d.data() }))
      .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function fetchAllUsers() {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      uid: d.id,
      ...d.data(),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function updateUserRole(targetUid, nextRole) {
  if (!ID_PATTERN.test(String(targetUid || ''))) {
    throw new Error('Invalid user ID.');
  }
  const role = nextRole === 'admin' ? 'admin' : 'user';
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}

// =========================================================================
// FOLLOWS (Instagram-style community graph)
// =========================================================================

export async function fetchAllFollows() {
  const path = 'follows';
  try {
    const q = query(collection(db, path), where('isPublic', '==', true), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function followUser(followerUid, targetUid) {
  if (!followerUid || !targetUid || followerUid === targetUid) {
    throw new Error('You cannot follow your own profile.');
  }
  if (!ID_PATTERN.test(followerUid) || !ID_PATTERN.test(targetUid)) {
    throw new Error('Invalid user ID.');
  }
  const followId = `${followerUid}_${targetUid}`.slice(0, 128);
  try {
    await setDoc(doc(db, 'follows', followId), {
      id: followId,
      followerUid,
      targetUid,
      isPublic: true,
      createdAt: serverTimestamp(),
    });
    return followId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `follows/${followId}`);
  }
}

export async function unfollowUser(followerUid, targetUid) {
  if (!followerUid || !targetUid || followerUid === targetUid) return;
  const followId = `${followerUid}_${targetUid}`.slice(0, 128);
  try {
    await deleteDoc(doc(db, 'follows', followId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `follows/${followId}`);
  }
}

// =========================================================================
// SAVED LIST & READING PROGRESS
// =========================================================================

export async function fetchSavedList(uid) {
  if (!uid) return [];
  const path = `users/${uid}/savedList`;
  try {
    const q = query(collection(db, path), where('ownerUid', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function addToSavedList(uid, novel) {
  if (!uid || !novel?.id) return;
  const novelId = clampString(novel.id, 128);
  if (!ID_PATTERN.test(novelId)) return;
  try {
    await setDoc(doc(db, 'users', uid, 'savedList', novelId), {
      novelId,
      title: clampString(novel.title || 'Untitled', 120),
      author: clampString(novel.author || 'Unknown', 80),
      ownerUid: uid,
      addedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/savedList/${novelId}`);
  }
}

export async function removeFromSavedList(uid, novelId) {
  if (!uid || !novelId) return;
  if (!ID_PATTERN.test(String(novelId))) return;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedList', novelId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/savedList/${novelId}`);
  }
}

export async function fetchReadingProgress(uid) {
  if (!uid) return {};
  const path = `users/${uid}/progress`;
  try {
    const q = query(collection(db, path), where('ownerUid', '==', uid), limit(100));
    const snap = await getDocs(q);
    const map = {};
    for (const d of snap.docs) {
      map[d.id] = d.data();
    }
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return {};
  }
}

export async function saveReadingProgress(uid, novelId, chapterIndex, lineIndex) {
  if (!uid || !novelId) return;
  const safeId = clampString(novelId, 128);
  if (!ID_PATTERN.test(safeId)) return;
  const safeCh = Math.max(0, Math.min(100, Math.floor(Number(chapterIndex) || 0)));
  const safeLine = Math.max(0, Math.min(5000, Math.floor(Number(lineIndex) || 0)));
  const ref = doc(db, 'users', uid, 'progress', safeId);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        novelId: safeId,
        ownerUid: uid,
        chapterIndex: safeCh,
        lineIndex: safeLine,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        chapterIndex: safeCh,
        lineIndex: safeLine,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/progress/${safeId}`);
  }
}

// =========================================================================
// PERSONAL NOVELS (Write & upload PDF/TXT/MD)
// =========================================================================

export async function fetchPersonalNovels(uid = null) {
  const path = 'personalNovels';
  const map = new Map();
  try {
    const pubQ = query(collection(db, path), where('visibility', '==', 'public'), limit(100));
    const pubSnap = await getDocs(pubQ);
    for (const d of pubSnap.docs) {
      map.set(d.id, { id: d.id, ...d.data() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  if (uid) {
    try {
      const ownQ = query(collection(db, path), where('authorUid', '==', uid), limit(100));
      const ownSnap = await getDocs(ownQ);
      for (const d of ownSnap.docs) {
        map.set(d.id, { id: d.id, ...d.data() });
      }
    } catch (err) {
      console.warn('Own novels query skipped:', err);
    }
  }

  return [...map.values()].sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
}

export async function publishPersonalNovel(input, actor) {
  if (!actor?.uid) {
    throw new Error('Sign in to publish your personal novel.');
  }
  const title = clampString(input?.title, 120);
  const tropes = clampString(input?.tropes || 'Dark Romance · Original', 120);
  const synopsis = clampString(input?.synopsis, 1200);
  const coverStyle = ALLOWED_COVER_STYLES.includes(input?.coverStyle)
    ? input.coverStyle
    : 'crimson-leather';
  const visibility = input?.visibility === 'private' ? 'private' : 'public';

  if (!title) throw new Error('Please enter a novel title.');
  if (!synopsis) throw new Error('Please enter a short synopsis.');

  const rawChapters = Array.isArray(input?.chapters) ? input.chapters : [];
  const chapters = rawChapters
    .slice(0, 15)
    .map((ch, idx) => ({
      title: clampString(ch?.title || `Chapter ${idx + 1}`, 100),
      narratorVoice: clampString(ch?.narratorVoice || 'Multi-Character Cast', 60),
      rawText: clampString(ch?.rawText || '', 12000),
    }))
    .filter((ch) => ch.rawText.length > 0);

  if (chapters.length === 0) {
    throw new Error('Add at least one chapter with text before saving.');
  }

  const existingId = input?.id && ID_PATTERN.test(input.id) ? input.id : null;
  const novelId = existingId || makeSafeId('novel');
  const authorName = clampString(actor.penName || actor.displayName || 'HDRN Author', 80);

  try {
    const ref = doc(db, 'personalNovels', novelId);
    if (existingId) {
      await updateDoc(ref, {
        authorName,
        title,
        tropes,
        synopsis,
        coverStyle,
        visibility,
        chapters,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: novelId,
        authorUid: actor.uid,
        authorName,
        title,
        tropes,
        synopsis,
        coverStyle,
        visibility,
        chapters,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return novelId;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `personalNovels/${novelId}`);
  }
}

export async function deletePersonalNovel(novelId) {
  if (!novelId || !ID_PATTERN.test(novelId)) return;
  try {
    await deleteDoc(doc(db, 'personalNovels', novelId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `personalNovels/${novelId}`);
  }
}

// =========================================================================
// SHORTS (User-uploaded short video reels only — NO AI chapter reels)
// =========================================================================

export async function fetchShorts() {
  const path = 'shorts';
  try {
    const q = query(collection(db, path), where('visibility', '==', 'public'), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function createShortVideo(input, actor) {
  if (!actor?.uid) {
    throw new Error('Sign in to upload a short video.');
  }
  const shortId = makeSafeId('short');
  const videoUrl = sanitizeVideoUrl(input?.videoUrl);
  if (!videoUrl) {
    throw new Error('Valid video URL or uploaded video file is required.');
  }
  const caption = clampString(input?.caption, 400);
  if (!caption) {
    throw new Error('Please add a short caption for your video.');
  }

  const payload = {
    id: shortId,
    authorUid: actor.uid,
    authorName: clampString(actor.penName || actor.displayName || 'HDRN Reader', 80),
    authorHandle: sanitizeHandle(actor.handle || actor.displayName, 'hdrn_reader'),
    novelId: clampString(input?.novelId || 'general', 128),
    novelTitle: clampString(input?.novelTitle || "HDRN's Community", 120),
    caption,
    videoUrl,
    visibility: 'public',
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'shorts', shortId), payload);
    return shortId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `shorts/${shortId}`);
  }
}

export async function deleteShortVideo(shortId) {
  if (!shortId || !ID_PATTERN.test(shortId)) return;
  try {
    await deleteDoc(doc(db, 'shorts', shortId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `shorts/${shortId}`);
  }
}

// =========================================================================
// CHATS (Global Reader Lounge + 1-on-1 Direct Messages)
// =========================================================================

export async function ensureGlobalLounge(actor) {
  if (!actor?.uid) return null;
  const chatRef = doc(db, 'chats', 'lounge_global');
  try {
    const snap = await getDoc(chatRef);
    if (!snap.exists()) {
      const displayName = clampString(actor.penName || actor.displayName || 'Reader', 80) || 'Reader';
      await setDoc(chatRef, {
        id: 'lounge_global',
        isGlobal: true,
        title: "HDRN's Velvet Lounge",
        participants: [actor.uid],
        participantNames: { [actor.uid]: displayName },
        lastMessage: 'Welcome to the dark romance reader lounge.',
        lastSenderName: "HDRN's",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return 'lounge_global';
  } catch (error) {
    console.warn('Could not initialize lounge_global:', error);
    return 'lounge_global';
  }
}

export async function ensureDirectChat(actor, targetProfile) {
  if (!actor?.uid || !targetProfile?.uid || actor.uid === targetProfile.uid) {
    throw new Error('Select another reader to start a message thread.');
  }
  const chatId = makeDirectChatId(actor.uid, targetProfile.uid);
  const chatRef = doc(db, 'chats', chatId);
  try {
    const snap = await getDoc(chatRef);
    if (!snap.exists()) {
      const myName = clampString(actor.penName || actor.displayName || 'Reader', 80) || 'Reader';
      const theirName =
        clampString(targetProfile.penName || targetProfile.displayName || 'Reader', 80) || 'Reader';
      const title = clampString(`${myName} & ${theirName}`, 120) || 'Direct Message';
      await setDoc(chatRef, {
        id: chatId,
        isGlobal: false,
        title,
        participants: [actor.uid, targetProfile.uid],
        participantNames: {
          [actor.uid]: myName,
          [targetProfile.uid]: theirName,
        },
        lastMessage: '',
        lastSenderName: myName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return chatId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `chats/${chatId}`);
  }
}

export function subscribeUserChats(uid, onData, onError) {
  if (!uid) return () => {};
  const map = new Map();

  const emit = () => {
    const list = [...map.values()].sort((a, b) => {
      if (a.isGlobal !== b.isGlobal) return a.isGlobal ? -1 : 1;
      return toMillis(b.updatedAt) - toMillis(a.updatedAt);
    });
    onData(list);
  };

  const globalQ = query(collection(db, 'chats'), where('isGlobal', '==', true), limit(5));
  const dmQ = query(collection(db, 'chats'), where('participants', 'array-contains', uid), limit(40));

  const unsubGlobal = onSnapshot(
    globalQ,
    (snap) => {
      for (const d of snap.docs) map.set(d.id, { id: d.id, ...d.data() });
      emit();
    },
    (err) => onError?.(err),
  );

  const unsubDm = onSnapshot(
    dmQ,
    (snap) => {
      for (const d of snap.docs) map.set(d.id, { id: d.id, ...d.data() });
      emit();
    },
    (err) => onError?.(err),
  );

  return () => {
    unsubGlobal();
    unsubDm();
  };
}

export function subscribeChatMessages(chatId, onData, onError) {
  if (!chatId || !ID_PATTERN.test(chatId)) return () => {};
  const path = `chats/${chatId}/messages`;
  const q = query(collection(db, path), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt));
      onData(items);
    },
    (err) => onError?.(err),
  );
}

export async function sendChatMessage(chatId, rawText, actor) {
  if (!actor?.uid) throw new Error('Sign in to send messages.');
  if (!chatId || !ID_PATTERN.test(chatId)) throw new Error('Invalid chat room.');
  const text = clampString(rawText, 1000);
  if (!text) return;

  const senderName = clampString(actor.penName || actor.displayName || 'HDRN Reader', 80);
  const messageId = makeSafeId('msg');

  try {
    await setDoc(doc(db, 'chats', chatId, 'messages', messageId), {
      id: messageId,
      senderUid: actor.uid,
      senderName,
      text,
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'chats', chatId), {
      lastMessage: text.slice(0, 400),
      lastSenderName: senderName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `chats/${chatId}/messages/${messageId}`);
  }
}

// =========================================================================
// LIVE WORKSPACE RECORDS (Admin CRUD -> Real-time sync to /user)
// =========================================================================

export function subscribeRecords(onData, onError) {
  const path = 'records';
  const q = query(
    collection(db, path),
    where('visibility', '==', 'workspace'),
    limit(100),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...d.data(),
        }))
        .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
      const changedIds = new Set(
        snapshot
          .docChanges()
          .filter((c) => c.type === 'added' || c.type === 'modified')
          .map((c) => c.doc.id),
      );
      onData(items, changedIds, snapshot.docChanges());
    },
    (error) => {
      onError?.(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Surfaced via onError callback
      }
    },
  );
}

export async function createRecord(input, actor) {
  if (!actor?.uid) {
    throw new Error('Authentication required.');
  }
  const clean = sanitizeRecordInput(input);
  const recordId = makeSafeId('rel');
  const payload = {
    id: recordId,
    ...clean,
    visibility: 'workspace',
    createdByUid: actor.uid,
    createdByName: clampString(actor.displayName || actor.email || 'Admin', 80),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'records', recordId), payload);
    return recordId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `records/${recordId}`);
  }
}

export async function updateRecord(recordId, input) {
  if (!ID_PATTERN.test(String(recordId || ''))) {
    throw new Error('Invalid record ID.');
  }
  const clean = sanitizeRecordInput(input);
  try {
    await updateDoc(doc(db, 'records', recordId), {
      ...clean,
      visibility: 'workspace',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `records/${recordId}`);
  }
}

export async function deleteRecord(recordId) {
  if (!ID_PATTERN.test(String(recordId || ''))) {
    throw new Error('Invalid record ID.');
  }
  try {
    await deleteDoc(doc(db, 'records', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `records/${recordId}`);
  }
}

export async function seedSampleRecords(actor) {
  if (!actor?.uid) {
    throw new Error('Authentication required.');
  }
  const samples = [
    {
      title: 'The Keeper — Bonus Winter Audio Drop',
      author: 'Ana Huang',
      category: 'Sports Romance',
      tropes: 'Goalkeeper · Forced Proximity · Winter Glow',
      status: 'active',
      priority: 'high',
      coverImage: '/src/assets/images/canon_keeper_1797889227416.jpg',
      summary: 'All 10 preview chapters are now live with HD multi-voice narration for Carina & Noah in the Reader Library.',
      chapterText:
        'Narrator: Snow drifted softly across the quiet glass overlooking the training pitch.\nCarina: You drove all the way back through this storm just to drop off my scarf?\nNoah: No. I drove back because I wanted one more hour before the rink lights go dark.',
    },
    {
      title: 'King of Envy — Spotlight Release',
      author: 'Ana Huang',
      category: 'Dark Romance',
      tropes: 'Billionaire · Supermodel · Slow Burn',
      status: 'active',
      priority: 'high',
      coverImage: '/src/assets/images/canon_king_envy_1797889040204.jpg',
      summary: 'Updated character cover art and full 10-chapter multi-voice cast added for Vuk & Ayana.',
      chapterText:
        'Narrator: Emerald light shimmered across the marble floor as glasses fell silent.\nAyana: Everyone in this lounge expects you to look through them, Vuk.\nVuk: I only look through the ones who aren’t you.',
    },
    {
      title: 'Phantom (1944) — Gothic Audio Preview',
      author: 'H.D. Carlton',
      category: 'Gothic',
      tropes: '1944 Seattle · Parsons Manor · Historical Dark Romance',
      status: 'active',
      priority: 'medium',
      coverImage: '/src/assets/images/char_phantom_1944_1797888146471.jpg',
      summary: 'New historical ambiance audio track paired with Ronaldo & Genevieve’s preview scenes.',
      chapterText:
        'Narrator: Fog clung to the bay windows of Parsons Manor as rain beat steadily against the dark cedar.\nGenevieve: You promised me the parlor would stay quiet after midnight.\nRonaldo: In 1944 Seattle, promises are fragile things.',
    },
    {
      title: 'God of Wrath — Upcoming Cast Recording',
      author: 'Rina Kent',
      category: 'Dark Academia',
      tropes: 'Morally Grey · Royal Elite · Obsession',
      status: 'pending',
      priority: 'medium',
      coverImage: '/src/assets/images/char_god_of_wrath_1797889302544.jpg',
      summary: 'Enhanced baritone narrator pacing is scheduled for final review before publishing to the spotlight shelf.',
      chapterText: '',
    },
    {
      title: 'HDRN’s Library Milestone: 60 Unique Covers Live',
      author: 'HDRN Editorial',
      category: 'Announcement',
      tropes: 'Site Update · Canon Art · Audio Library',
      status: 'active',
      priority: 'low',
      coverImage: '/src/assets/images/hero_gothic_library_1796712959453.jpg',
      summary: 'Every novel in the HDRN’s catalog now features its own distinct character portrait with zero duplicates across Ana Huang and H.D. Carlton.',
      chapterText: '',
    },
  ];

  const batch = writeBatch(db);
  const actorName = clampString(actor.displayName || actor.email || 'Admin', 80);

  for (const item of samples) {
    const id = makeSafeId('rel');
    batch.set(doc(db, 'records', id), {
      id,
      ...item,
      visibility: 'workspace',
      createdByUid: actor.uid,
      createdByName: actorName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'records');
  }
}
