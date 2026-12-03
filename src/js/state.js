import { getTodayKey, getCurrentMonthKey } from './utils/date.js';

const todayKey = getTodayKey();
const currentMonthKey = getCurrentMonthKey();

function getInitialTheme() {
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
    return 'dark';
  }
  return 'light';
}

export const state = {
  theme: getInitialTheme(), // 'light' | 'dark'
  authReady: false,
  user: null,
  view: 'day', // 'day' | 'month' | 'year' | 'habits' | 'countdowns' | 'categories'
  selectedDateKey: todayKey,
  selectedMonthKey: currentMonthKey,
  selectedYear: Number(todayKey.slice(0, 4)),

  categories: [],
  dayActivities: [],
  monthActivities: [],
  yearSummaries: [],

  habits: [],
  habitLogs: [],
  countdowns: [],

  loadingDay: false,
  loadingMonth: false,
  loadingYear: false,
  loadingHabits: false,
  loadingCountdowns: false,

  activeHour: null, // 0..23 when hour sheet is open
  editingActivityId: null,
  confirmDeleteActivityId: null,

  editingCategoryId: null,
  confirmDeleteCategoryId: null,
  categoryDraftColor: '#1D4ED8',

  habitSelectedDateKey: todayKey,
  editingHabitId: null,
  confirmDeleteHabitId: null,
  habitDraftColor: '#059669',
  habitDraftTarget: 7,

  editingCountdownId: null,
  confirmDeleteCountdownId: null,
  countdownDraftColor: '#1D4ED8',

  authMode: 'signin', // 'signin' | 'signup' | 'reset'
  authBusy: false,
  authError: '',
  authNotice: '',

  toastMessage: '',
  fatalError: '',
};

const listeners = new Set();

export function subscribeState(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function setState(patch) {
  Object.assign(state, patch);
  for (const fn of listeners) {
    fn(state);
  }
}

export function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.classList.toggle('dark', next === 'dark');
  try {
    localStorage.setItem('hourglass_theme', next);
  } catch {
    // Ignore storage errors in restricted environments
  }
  setState({ theme: next });
}

let toastTimer = null;
export function showToast(message) {
  if (toastTimer) clearTimeout(toastTimer);
  setState({ toastMessage: message });
  toastTimer = setTimeout(() => {
    setState({ toastMessage: '' });
  }, 2600);
}

export function resolveCategoryVisual(categories, categoryId, fallbackName, fallbackColor) {
  const found = categories.find((c) => c.id === categoryId);
  if (found) {
    return { name: found.name, color: found.color };
  }
  return {
    name: fallbackName || 'Uncategorized',
    color: fallbackColor || '#64748B',
  };
}
