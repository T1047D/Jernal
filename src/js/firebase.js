import { initializeApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  onSnapshot,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

export function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const SHORT_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const DATE_KEY_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const MONTH_KEY_RE = /^[0-9]{4}-[0-9]{2}$/;

const STARTER_CATEGORIES = [
  { id: 'cat_deep_work', name: 'Deep Work', color: '#1D4ED8' },
  { id: 'cat_movement', name: 'Movement', color: '#059669' },
  { id: 'cat_rest', name: 'Rest', color: '#0284C7' },
  { id: 'cat_creative', name: 'Creative', color: '#D97706' },
  { id: 'cat_social', name: 'Social', color: '#E11D48' },
  { id: 'cat_routine', name: 'Routine', color: '#475569' },
];

export function generateId(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.slice(0, 64);
}

export function subscribeAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function signUpWithEmail(email, password, displayName) {
  const cleanEmail = String(email || '').trim();
  const cleanName = String(displayName || '').trim() || cleanEmail.split('@')[0] || 'Journal User';
  const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  await updateProfile(cred.user, { displayName: cleanName.slice(0, 80) });
  try {
    await sendEmailVerification(cred.user);
  } catch {
    // Non-fatal if verification email cannot be sent immediately
  }
  await ensureUserProfileAndDefaults(cred.user, cleanName);
  return cred.user;
}

export async function signInWithEmail(email, password) {
  const cleanEmail = String(email || '').trim();
  const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
  await ensureUserProfileAndDefaults(cred.user);
  return cred.user;
}

export async function signInWithGoogle() {
  const cred = await signInWithPopup(auth, googleProvider);
  await ensureUserProfileAndDefaults(cred.user);
  return cred.user;
}

export async function resetPassword(email) {
  const cleanEmail = String(email || '').trim();
  await sendPasswordResetEmail(auth, cleanEmail);
}

export async function resendVerificationEmail() {
  if (!auth.currentUser) return;
  await sendEmailVerification(auth.currentUser);
}

export async function refreshCurrentUser() {
  if (!auth.currentUser) return null;
  await auth.currentUser.reload();
  return auth.currentUser;
}

export async function logoutUser() {
  await signOut(auth);
}

const profileEnsurePromises = new Map();

export async function ensureUserProfileAndDefaults(user, fallbackName = '') {
  if (!user) return;
  if (profileEnsurePromises.has(user.uid)) {
    return profileEnsurePromises.get(user.uid);
  }

  const task = (async () => {
    const userPath = `users/${user.uid}`;
    const userRef = doc(db, 'users', user.uid);
    let snap;
    try {
      snap = await getDocFromServer(userRef);
    } catch {
      try {
        snap = await getDoc(userRef);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, userPath);
        return;
      }
    }

    const email = String(user.email || 'user@hourglass.app').trim().slice(0, 254);
    const displayName = (
      String(fallbackName || user.displayName || email.split('@')[0] || 'Journal User')
        .trim()
        .slice(0, 80)
    ) || 'Journal User';

    if (!snap.exists()) {
      try {
        await setDoc(userRef, {
          uid: user.uid,
          email,
          displayName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        // Re-check server in case another tab/session created the profile concurrently
        try {
          const recheck = await getDocFromServer(userRef);
          if (recheck.exists()) {
            return;
          }
        } catch {
          // Fall through to structured error handler
        }
        handleFirestoreError(error, OperationType.CREATE, userPath);
        return;
      }

      const batch = writeBatch(db);
      for (const cat of STARTER_CATEGORIES) {
        const catRef = doc(db, 'users', user.uid, 'categories', cat.id);
        batch.set(catRef, {
          id: cat.id,
          ownerId: user.uid,
          name: cat.name,
          color: cat.color,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `${userPath}/categories`);
      }
    }
  })();

  profileEnsurePromises.set(user.uid, task);
  try {
    await task;
  } finally {
    profileEnsurePromises.delete(user.uid);
  }
}

export function subscribeCategories(uid, onUpdate, onError) {
  const colPath = `users/${uid}/categories`;
  const q = query(
    collection(db, 'users', uid, 'categories'),
    where('ownerId', '==', uid),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data());
      items.sort((a, b) => a.name.localeCompare(b.name));
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    },
  );
}

export async function createCategory(uid, { name, color }) {
  const cleanName = String(name || '').trim().slice(0, 40);
  const cleanColor = String(color || '#1D4ED8').trim().toUpperCase();
  if (!cleanName) throw new Error('Category name is required.');
  if (!HEX_COLOR_RE.test(cleanColor)) throw new Error('Choose a valid hex color.');

  const id = generateId('cat');
  const docPath = `users/${uid}/categories/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'categories', id), {
      id,
      ownerId: uid,
      name: cleanName,
      color: cleanColor,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateCategory(uid, categoryId, { name, color }) {
  if (!SHORT_ID_RE.test(categoryId)) throw new Error('Invalid category ID.');
  const cleanName = String(name || '').trim().slice(0, 40);
  const cleanColor = String(color || '#1D4ED8').trim().toUpperCase();
  if (!cleanName) throw new Error('Category name is required.');
  if (!HEX_COLOR_RE.test(cleanColor)) throw new Error('Choose a valid hex color.');

  const docPath = `users/${uid}/categories/${categoryId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'categories', categoryId), {
      name: cleanName,
      color: cleanColor,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteCategory(uid, categoryId) {
  if (!SHORT_ID_RE.test(categoryId)) throw new Error('Invalid category ID.');
  const docPath = `users/${uid}/categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export function subscribeDayActivities(uid, dateKey, onUpdate, onError) {
  const colPath = `users/${uid}/activities`;
  const q = query(
    collection(db, 'users', uid, 'activities'),
    where('ownerId', '==', uid),
    where('dateKey', '==', dateKey),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data());
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    },
  );
}

export function subscribeMonthActivities(uid, monthKey, onUpdate, onError) {
  const colPath = `users/${uid}/activities`;
  const q = query(
    collection(db, 'users', uid, 'activities'),
    where('ownerId', '==', uid),
    where('monthKey', '==', monthKey),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data());
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    },
  );
}

export function subscribeYearSummaries(uid, year, onUpdate, onError) {
  const colPath = `users/${uid}/daySummaries`;
  const q = query(
    collection(db, 'users', uid, 'daySummaries'),
    where('ownerId', '==', uid),
    where('year', '==', Number(year)),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data());
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    },
  );
}

function buildDaySummary(uid, dateKey, activitiesList) {
  if (!activitiesList || activitiesList.length === 0) {
    return null;
  }

  let totalMinutes = 0;
  const activeHours = new Set();
  const byCategory = new Map();

  for (const act of activitiesList) {
    const mins = Math.max(1, Math.min(60, Math.round(Number(act.minutes) || 0)));
    totalMinutes += mins;
    activeHours.add(act.hour);
    const prev = byCategory.get(act.categoryId) || {
      categoryId: act.categoryId,
      color: act.color,
      minutes: 0,
    };
    prev.minutes += mins;
    prev.color = act.color;
    byCategory.set(act.categoryId, prev);
  }

  const ranked = Array.from(byCategory.values()).sort((a, b) => b.minutes - a.minutes);
  const dominant = ranked[0];
  const secondary = ranked[1];
  const monthKey = dateKey.slice(0, 7);
  const year = Number(dateKey.slice(0, 4));

  const payload = {
    dateKey,
    monthKey,
    year,
    ownerId: uid,
    totalMinutes: Math.min(1440, totalMinutes),
    activeHoursCount: activeHours.size,
    dominantColor: HEX_COLOR_RE.test(dominant.color) ? dominant.color.toUpperCase() : '#1D4ED8',
    dominantCategoryId: dominant.categoryId,
    updatedAt: serverTimestamp(),
  };

  if (secondary && HEX_COLOR_RE.test(secondary.color)) {
    payload.secondaryColor = secondary.color.toUpperCase();
    payload.secondaryCategoryId = secondary.categoryId;
  }

  return payload;
}

export async function saveActivityAndSyncSummary(
  uid,
  dateKey,
  currentDayActivities,
  input,
  editingActivityId = null,
) {
  if (!DATE_KEY_RE.test(dateKey)) throw new Error('Invalid date.');
  const monthKey = dateKey.slice(0, 7);
  if (!MONTH_KEY_RE.test(monthKey)) throw new Error('Invalid month.');
  const year = Number(dateKey.slice(0, 4));
  const hour = Math.trunc(Number(input.hour));
  const minutes = Math.trunc(Number(input.minutes));
  const description = String(input.description || '').trim().slice(0, 240);
  const categoryId = String(input.categoryId || '').trim();
  const categoryName = String(input.categoryName || '').trim().slice(0, 40);
  const color = String(input.color || '#1D4ED8').trim().toUpperCase();

  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    throw new Error('Hour must be between 00 and 23.');
  }
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 60) {
    throw new Error('Minutes must be between 1 and 60.');
  }
  if (!description) {
    throw new Error('Please enter an activity description.');
  }
  if (!SHORT_ID_RE.test(categoryId) || !categoryName) {
    throw new Error('Please choose a category.');
  }
  if (!HEX_COLOR_RE.test(color)) {
    throw new Error('Invalid category color.');
  }

  // Enforce 60 minutes per hour limit
  const otherMinutesInHour = currentDayActivities
    .filter((act) => act.hour === hour && act.id !== editingActivityId)
    .reduce((sum, act) => sum + Number(act.minutes || 0), 0);

  if (otherMinutesInHour + minutes > 60) {
    const remaining = Math.max(0, 60 - otherMinutesInHour);
    throw new Error(`Maximum 60 minutes per hour. Only ${remaining}m remaining in ${String(hour).padStart(2, '0')}:00.`);
  }

  const batch = writeBatch(db);
  const activityId = editingActivityId || generateId('act');
  const activityRef = doc(db, 'users', uid, 'activities', activityId);
  const activityPath = `users/${uid}/activities/${activityId}`;

  let nextActivities;
  if (editingActivityId) {
    const updatePayload = {
      hour,
      minutes,
      description,
      categoryId,
      categoryName,
      color,
      updatedAt: serverTimestamp(),
    };
    batch.update(activityRef, updatePayload);
    nextActivities = currentDayActivities.map((act) =>
      act.id === editingActivityId ? { ...act, ...updatePayload } : act,
    );
  } else {
    const createPayload = {
      id: activityId,
      ownerId: uid,
      dateKey,
      monthKey,
      year,
      hour,
      minutes,
      description,
      categoryId,
      categoryName,
      color,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(activityRef, createPayload);
    nextActivities = [...currentDayActivities, createPayload];
  }

  const summaryRef = doc(db, 'users', uid, 'daySummaries', dateKey);
  const summaryPayload = buildDaySummary(uid, dateKey, nextActivities);
  if (summaryPayload) {
    batch.set(summaryRef, summaryPayload);
  } else {
    batch.delete(summaryRef);
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, editingActivityId ? OperationType.UPDATE : OperationType.CREATE, activityPath);
  }
}

export async function deleteActivityAndSyncSummary(uid, dateKey, currentDayActivities, activityId) {
  if (!SHORT_ID_RE.test(activityId)) throw new Error('Invalid activity ID.');
  const batch = writeBatch(db);
  const activityRef = doc(db, 'users', uid, 'activities', activityId);
  const activityPath = `users/${uid}/activities/${activityId}`;

  batch.delete(activityRef);
  const nextActivities = currentDayActivities.filter((act) => act.id !== activityId);
  const summaryRef = doc(db, 'users', uid, 'daySummaries', dateKey);
  const summaryPayload = buildDaySummary(uid, dateKey, nextActivities);
  if (summaryPayload) {
    batch.set(summaryRef, summaryPayload);
  } else {
    batch.delete(summaryRef);
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, activityPath);
  }
}

const TIME_KEY_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export function subscribeHabits(uid, onUpdate, onError) {
  const colPath = `users/${uid}/habits`;
  const q = query(
    collection(db, 'users', uid, 'habits'),
    where('ownerId', '==', uid),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data()).filter((h) => !h.archived);
      items.sort((a, b) => (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0) || a.name.localeCompare(b.name));
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    },
  );
}

export async function createHabit(uid, { name, color, targetPerWeek }) {
  const cleanName = String(name || '').trim().slice(0, 60);
  const cleanColor = String(color || '#059669').trim().toUpperCase();
  const cleanTarget = Math.max(1, Math.min(7, Math.trunc(Number(targetPerWeek) || 7)));

  if (!cleanName) throw new Error('Habit name is required.');
  if (!HEX_COLOR_RE.test(cleanColor)) throw new Error('Choose a valid hex color.');

  const id = generateId('hab');
  const docPath = `users/${uid}/habits/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'habits', id), {
      id,
      ownerId: uid,
      name: cleanName,
      color: cleanColor,
      targetPerWeek: cleanTarget,
      archived: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateHabit(uid, habitId, { name, color, targetPerWeek }) {
  if (!SHORT_ID_RE.test(habitId)) throw new Error('Invalid habit ID.');
  const cleanName = String(name || '').trim().slice(0, 60);
  const cleanColor = String(color || '#059669').trim().toUpperCase();
  const cleanTarget = Math.max(1, Math.min(7, Math.trunc(Number(targetPerWeek) || 7)));

  if (!cleanName) throw new Error('Habit name is required.');
  if (!HEX_COLOR_RE.test(cleanColor)) throw new Error('Choose a valid hex color.');

  const docPath = `users/${uid}/habits/${habitId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'habits', habitId), {
      name: cleanName,
      color: cleanColor,
      targetPerWeek: cleanTarget,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteHabitAndLogs(uid, habitId, habitLogsList = []) {
  if (!SHORT_ID_RE.test(habitId)) throw new Error('Invalid habit ID.');
  const batch = writeBatch(db);
  const habitRef = doc(db, 'users', uid, 'habits', habitId);
  const docPath = `users/${uid}/habits/${habitId}`;
  batch.delete(habitRef);

  const matchingLogs = habitLogsList.filter((l) => l.habitId === habitId).slice(0, 400);
  for (const log of matchingLogs) {
    batch.delete(doc(db, 'users', uid, 'habitLogs', log.id));
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export function subscribeHabitLogs(uid, onUpdate, onError) {
  const colPath = `users/${uid}/habitLogs`;
  const q = query(
    collection(db, 'users', uid, 'habitLogs'),
    where('ownerId', '==', uid),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data());
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    },
  );
}

export async function toggleHabitLog(uid, habitId, dateKey, isCurrentlyDone) {
  if (!SHORT_ID_RE.test(habitId)) throw new Error('Invalid habit ID.');
  if (!DATE_KEY_RE.test(dateKey)) throw new Error('Invalid date.');
  const monthKey = dateKey.slice(0, 7);
  if (!MONTH_KEY_RE.test(monthKey)) throw new Error('Invalid month.');

  const logId = `${habitId}_${dateKey}`;
  const logRef = doc(db, 'users', uid, 'habitLogs', logId);
  const docPath = `users/${uid}/habitLogs/${logId}`;

  if (isCurrentlyDone) {
    try {
      await deleteDoc(logRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    }
    return false;
  }

  try {
    await setDoc(logRef, {
      id: logId,
      ownerId: uid,
      habitId,
      dateKey,
      monthKey,
      completed: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export function subscribeCountdowns(uid, onUpdate, onError) {
  const colPath = `users/${uid}/countdowns`;
  const q = query(
    collection(db, 'users', uid, 'countdowns'),
    where('ownerId', '==', uid),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data());
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    },
  );
}

export async function createCountdown(uid, { title, targetDate, targetTime, color, note }) {
  const cleanTitle = String(title || '').trim().slice(0, 80);
  const cleanDate = String(targetDate || '').trim();
  const cleanTime = String(targetTime || '09:00').trim();
  const cleanColor = String(color || '#1D4ED8').trim().toUpperCase();
  const cleanNote = String(note || '').trim().slice(0, 160);

  if (!cleanTitle) throw new Error('Event title is required.');
  if (!DATE_KEY_RE.test(cleanDate)) throw new Error('Choose a valid target date.');
  if (!TIME_KEY_RE.test(cleanTime)) throw new Error('Choose a valid time (HH:MM).');
  if (!HEX_COLOR_RE.test(cleanColor)) throw new Error('Choose a valid hex color.');

  const id = generateId('evt');
  const docPath = `users/${uid}/countdowns/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'countdowns', id), {
      id,
      ownerId: uid,
      title: cleanTitle,
      targetDate: cleanDate,
      targetTime: cleanTime,
      color: cleanColor,
      note: cleanNote,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateCountdown(uid, countdownId, { title, targetDate, targetTime, color, note }) {
  if (!SHORT_ID_RE.test(countdownId)) throw new Error('Invalid countdown ID.');
  const cleanTitle = String(title || '').trim().slice(0, 80);
  const cleanDate = String(targetDate || '').trim();
  const cleanTime = String(targetTime || '09:00').trim();
  const cleanColor = String(color || '#1D4ED8').trim().toUpperCase();
  const cleanNote = String(note || '').trim().slice(0, 160);

  if (!cleanTitle) throw new Error('Event title is required.');
  if (!DATE_KEY_RE.test(cleanDate)) throw new Error('Choose a valid target date.');
  if (!TIME_KEY_RE.test(cleanTime)) throw new Error('Choose a valid time (HH:MM).');
  if (!HEX_COLOR_RE.test(cleanColor)) throw new Error('Choose a valid hex color.');

  const docPath = `users/${uid}/countdowns/${countdownId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'countdowns', countdownId), {
      title: cleanTitle,
      targetDate: cleanDate,
      targetTime: cleanTime,
      color: cleanColor,
      note: cleanNote,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteCountdown(uid, countdownId) {
  if (!SHORT_ID_RE.test(countdownId)) throw new Error('Invalid countdown ID.');
  const docPath = `users/${uid}/countdowns/${countdownId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'countdowns', countdownId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

