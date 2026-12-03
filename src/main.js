import './index.css';
import {
  createCategory,
  createCountdown,
  createHabit,
  deleteActivityAndSyncSummary,
  deleteCategory,
  deleteCountdown,
  deleteHabitAndLogs,
  ensureUserProfileAndDefaults,
  logoutUser,
  resetPassword,
  saveActivityAndSyncSummary,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  subscribeAuth,
  subscribeCategories,
  subscribeCountdowns,
  subscribeDayActivities,
  subscribeHabitLogs,
  subscribeHabits,
  subscribeMonthActivities,
  subscribeYearSummaries,
  toggleHabitLog,
  updateCategory,
  updateCountdown,
  updateHabit,
} from './js/firebase.js';
import { applyTheme, setState, showToast, state, subscribeState } from './js/state.js';
import {
  escapeHtml,
  getCurrentMonthKey,
  getTodayKey,
  shiftDateKey,
  shiftMonthKey,
} from './js/utils/date.js';
import { renderAuthView } from './js/views/auth.js';
import { renderCategoriesView } from './js/views/categories.js';
import { refreshCountdownDomNodes, renderCountdownsView } from './js/views/countdowns.js';
import { renderDailyView } from './js/views/daily.js';
import { renderHabitsView } from './js/views/habits.js';
import { renderHourSheet } from './js/views/hourSheet.js';
import { renderMonthlyView } from './js/views/monthly.js';
import { renderYearlyView } from './js/views/yearly.js';

const root = document.getElementById('app');

let unsubCategories = null;
let unsubDay = null;
let unsubMonth = null;
let unsubYear = null;
let unsubHabits = null;
let unsubHabitLogs = null;
let unsubCountdowns = null;

let activeUid = null;
let activeDayKey = null;
let activeMonthKey = null;
let activeYear = null;

let countdownTicker = null;

function clearAllDataSubscriptions() {
  if (unsubCategories) unsubCategories();
  if (unsubDay) unsubDay();
  if (unsubMonth) unsubMonth();
  if (unsubYear) unsubYear();
  if (unsubHabits) unsubHabits();
  if (unsubHabitLogs) unsubHabitLogs();
  if (unsubCountdowns) unsubCountdowns();
  unsubCategories = null;
  unsubDay = null;
  unsubMonth = null;
  unsubYear = null;
  unsubHabits = null;
  unsubHabitLogs = null;
  unsubCountdowns = null;
  activeUid = null;
  activeDayKey = null;
  activeMonthKey = null;
  activeYear = null;
}

function handleSubscriptionError(err) {
  let msg = 'Unable to sync with cloud storage.';
  try {
    const parsed = JSON.parse(err.message);
    if (parsed?.error) {
      msg = parsed.error;
    }
  } catch {
    if (err?.message) msg = err.message;
  }
  setState({ fatalError: msg });
}

function syncFirestoreSubscriptions() {
  const uid = state.user?.uid || null;
  if (!uid) {
    clearAllDataSubscriptions();
    return;
  }

  if (activeUid !== uid) {
    clearAllDataSubscriptions();
    activeUid = uid;

    setState({ loadingHabits: true, loadingCountdowns: true });

    unsubCategories = subscribeCategories(
      uid,
      (categories) => {
        setState({ categories });
      },
      handleSubscriptionError,
    );

    unsubHabits = subscribeHabits(
      uid,
      (habits) => {
        setState({ habits, loadingHabits: false });
      },
      handleSubscriptionError,
    );

    unsubHabitLogs = subscribeHabitLogs(
      uid,
      (habitLogs) => {
        setState({ habitLogs });
      },
      handleSubscriptionError,
    );

    unsubCountdowns = subscribeCountdowns(
      uid,
      (countdowns) => {
        setState({ countdowns, loadingCountdowns: false });
      },
      handleSubscriptionError,
    );
  }

  if (activeDayKey !== state.selectedDateKey) {
    if (unsubDay) unsubDay();
    activeDayKey = state.selectedDateKey;
    setState({ loadingDay: true });
    unsubDay = subscribeDayActivities(
      uid,
      activeDayKey,
      (dayActivities) => {
        setState({ dayActivities, loadingDay: false });
      },
      handleSubscriptionError,
    );
  }

  if (activeMonthKey !== state.selectedMonthKey) {
    if (unsubMonth) unsubMonth();
    activeMonthKey = state.selectedMonthKey;
    setState({ loadingMonth: true });
    unsubMonth = subscribeMonthActivities(
      uid,
      activeMonthKey,
      (monthActivities) => {
        setState({ monthActivities, loadingMonth: false });
      },
      handleSubscriptionError,
    );
  }

  if (activeYear !== state.selectedYear) {
    if (unsubYear) unsubYear();
    activeYear = state.selectedYear;
    setState({ loadingYear: true });
    unsubYear = subscribeYearSummaries(
      uid,
      activeYear,
      (yearSummaries) => {
        setState({ yearSummaries, loadingYear: false });
      },
      handleSubscriptionError,
    );
  }
}

function renderTopBar() {
  const navItems = [
    { id: 'day', label: 'Daily' },
    { id: 'month', label: 'Monthly' },
    { id: 'year', label: 'Yearly' },
    { id: 'habits', label: 'Habits' },
    { id: 'countdowns', label: 'Countdowns' },
  ];

  const isDark = state.theme === 'dark';
  const themeIcon = isDark
    ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`
    : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;

  return `
    <header class="hg-topbar">
      <div class="hg-topbar-inner">
        <button type="button" data-action="nav" data-view="day" class="hg-brand">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M5 4h14M5 20h14M7 4c0 5 5 6.5 5 8s-5 3-5 8M17 4c0 5-5 6.5-5 8s5 3 5 8" />
          </svg>
          <span>Hourglass</span>
        </button>

        <nav class="hg-nav-desktop" aria-label="Primary navigation">
          ${navItems
            .map(
              (item) => `
              <button
                type="button"
                data-action="nav"
                data-view="${item.id}"
                class="hg-nav-link ${state.view === item.id ? 'is-active' : ''}"
              >
                ${item.label}
              </button>
            `,
            )
            .join('')}
        </nav>

        <div class="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-action="nav"
            data-view="categories"
            class="hg-btn-icon ${state.view === 'categories' ? 'border-blue-600 text-blue-600 dark:text-blue-400' : ''}"
            aria-label="Categories palette"
            title="Categories palette"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/>
              <circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/>
              <circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>
              <circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/>
              <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>
            </svg>
          </button>

          <button
            type="button"
            data-action="toggle-theme"
            class="hg-btn-icon"
            aria-label="Switch to ${isDark ? 'light' : 'dark'} theme"
            title="Switch to ${isDark ? 'light' : 'dark'} theme"
          >
            ${themeIcon}
          </button>

          <button type="button" data-action="logout" class="hg-btn hg-btn-secondary hg-btn-sm">
            Sign Out
          </button>
        </div>
      </div>
    </header>
  `;
}

function renderBottomNav() {
  const tabs = [
    {
      id: 'day',
      label: 'Day',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/></svg>`,
    },
    {
      id: 'month',
      label: 'Month',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>`,
    },
    {
      id: 'year',
      label: 'Year',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`,
    },
    {
      id: 'habits',
      label: 'Habits',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`,
    },
    {
      id: 'countdowns',
      label: 'Events',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>`,
    },
  ];

  return `
    <nav class="hg-bottom-nav" aria-label="Mobile navigation">
      ${tabs
        .map(
          (tab) => `
          <button
            type="button"
            data-action="nav"
            data-view="${tab.id}"
            class="hg-bottom-tab ${state.view === tab.id ? 'is-active' : ''}"
            aria-current="${state.view === tab.id ? 'page' : 'false'}"
          >
            ${tab.icon}
            <span>${tab.label}</span>
          </button>
        `,
        )
        .join('')}
    </nav>
  `;
}

function syncCountdownTicker() {
  if (state.user && state.view === 'countdowns') {
    if (!countdownTicker) {
      countdownTicker = setInterval(refreshCountdownDomNodes, 1000);
    }
  } else if (countdownTicker) {
    clearInterval(countdownTicker);
    countdownTicker = null;
  }
}

function renderApp() {
  window.__HOURGLASS_MOUNTED__ = true;
  if (!state.authReady) {
    root.innerHTML = `
      <div class="min-h-dvh flex items-center justify-center p-6">
        <div class="text-sm text-slate-500 dark:text-slate-400">Loading Hourglass...</div>
      </div>
    `;
    return;
  }

  if (!state.user) {
    syncCountdownTicker();
    root.innerHTML = renderAuthView(state);
    return;
  }

  let viewHtml = '';
  if (state.view === 'day') {
    viewHtml = renderDailyView(state);
  } else if (state.view === 'month') {
    viewHtml = renderMonthlyView(state);
  } else if (state.view === 'year') {
    viewHtml = renderYearlyView(state);
  } else if (state.view === 'habits') {
    viewHtml = renderHabitsView(state);
  } else if (state.view === 'countdowns') {
    viewHtml = renderCountdownsView(state);
  } else if (state.view === 'categories') {
    viewHtml = renderCategoriesView(state);
  }

  root.innerHTML = `
    <div class="hg-shell">
      ${renderTopBar()}
      <main class="hg-main">
        ${
          state.fatalError
            ? `
          <div class="mb-4 rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/60 px-4 py-3 text-sm text-red-800 dark:text-red-200 flex items-center justify-between gap-3" role="alert">
            <span>${escapeHtml(state.fatalError)}</span>
            <button type="button" data-action="dismiss-error" class="hg-btn hg-btn-ghost hg-btn-sm text-red-800 dark:text-red-200">Dismiss</button>
          </div>
        `
            : ''
        }
        ${viewHtml}
      </main>
      ${renderBottomNav()}
      ${renderHourSheet(state)}
      ${state.toastMessage ? `<div class="hg-toast" role="status">${escapeHtml(state.toastMessage)}</div>` : ''}
    </div>
  `;

  syncCountdownTicker();
}

function formatFirebaseAuthError(err) {
  const code = err?.code || '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Incorrect email or password.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password provider (auth/operation-not-allowed) is not enabled yet in Firebase Console.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized yet in Firebase Console → Authentication → Settings → Authorized domains.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in window was closed before completing.';
  }
  return err?.message || 'Authentication failed. Please try again.';
}

// Event Delegation: Clicks
root.addEventListener('click', async (event) => {
  const backdrop = event.target.closest('[data-action="close-hour-backdrop"]');
  if (backdrop && event.target === backdrop) {
    setState({ activeHour: null, editingActivityId: null, confirmDeleteActivityId: null });
    return;
  }

  const target = event.target.closest('[data-action]');
  if (!target) return;

  const action = target.dataset.action;

  if (action === 'toggle-theme') {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    return;
  }

  if (action === 'auth-mode') {
    setState({ authMode: target.dataset.mode, authError: '', authNotice: '' });
    return;
  }

  if (action === 'google-signin') {
    setState({ authBusy: true, authError: '', authNotice: '' });
    try {
      await signInWithGoogle();
    } catch (err) {
      setState({ authError: formatFirebaseAuthError(err) });
    } finally {
      setState({ authBusy: false });
    }
    return;
  }

  if (action === 'logout') {
    try {
      await logoutUser();
      setState({
        activeHour: null,
        editingActivityId: null,
        categories: [],
        dayActivities: [],
        monthActivities: [],
        yearSummaries: [],
        habits: [],
        habitLogs: [],
        countdowns: [],
        fatalError: '',
      });
    } catch (err) {
      showToast(err?.message || 'Unable to sign out.');
    }
    return;
  }

  if (action === 'dismiss-error') {
    setState({ fatalError: '' });
    return;
  }

  if (action === 'nav') {
    const view = target.dataset.view;
    setState({
      view,
      activeHour: null,
      editingActivityId: null,
      confirmDeleteActivityId: null,
      confirmDeleteCategoryId: null,
      confirmDeleteHabitId: null,
      confirmDeleteCountdownId: null,
    });
    window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }

  if (action === 'shift-day') {
    const delta = Number(target.dataset.delta) || 0;
    const nextDate = shiftDateKey(state.selectedDateKey, delta);
    setState({
      selectedDateKey: nextDate,
      selectedMonthKey: nextDate.slice(0, 7),
      selectedYear: Number(nextDate.slice(0, 4)),
    });
    return;
  }

  if (action === 'select-date') {
    const nextDate = target.dataset.date;
    if (nextDate) {
      setState({
        selectedDateKey: nextDate,
        selectedMonthKey: nextDate.slice(0, 7),
        selectedYear: Number(nextDate.slice(0, 4)),
      });
    }
    return;
  }

  if (action === 'go-today') {
    const today = getTodayKey();
    setState({
      selectedDateKey: today,
      selectedMonthKey: today.slice(0, 7),
      selectedYear: Number(today.slice(0, 4)),
    });
    return;
  }

  if (action === 'open-hour') {
    const hour = Number(target.dataset.hour);
    setState({
      activeHour: hour,
      editingActivityId: null,
      confirmDeleteActivityId: null,
    });
    return;
  }

  if (action === 'close-hour') {
    setState({
      activeHour: null,
      editingActivityId: null,
      confirmDeleteActivityId: null,
    });
    return;
  }

  if (action === 'go-categories-from-sheet') {
    setState({
      view: 'categories',
      activeHour: null,
      editingActivityId: null,
      confirmDeleteActivityId: null,
    });
    return;
  }

  if (action === 'preset-minutes') {
    const minsInput = document.getElementById('activity-minutes');
    if (minsInput && !target.disabled) {
      minsInput.value = target.dataset.minutes;
    }
    return;
  }

  if (action === 'edit-activity') {
    setState({
      editingActivityId: target.dataset.id,
      confirmDeleteActivityId: null,
    });
    return;
  }

  if (action === 'cancel-edit-activity') {
    setState({ editingActivityId: null });
    return;
  }

  if (action === 'ask-delete-activity') {
    setState({ confirmDeleteActivityId: target.dataset.id });
    return;
  }

  if (action === 'cancel-delete-activity') {
    setState({ confirmDeleteActivityId: null });
    return;
  }

  if (action === 'confirm-delete-activity') {
    const id = target.dataset.id;
    try {
      await deleteActivityAndSyncSummary(
        state.user.uid,
        state.selectedDateKey,
        state.dayActivities,
        id,
      );
      setState({
        confirmDeleteActivityId: null,
        editingActivityId: state.editingActivityId === id ? null : state.editingActivityId,
      });
      showToast('Activity removed');
    } catch (err) {
      showToast(err?.message || 'Could not delete activity.');
    }
    return;
  }

  // Monthly actions
  if (action === 'shift-month') {
    const delta = Number(target.dataset.delta) || 0;
    const nextMonth = shiftMonthKey(state.selectedMonthKey, delta);
    setState({
      selectedMonthKey: nextMonth,
      selectedYear: Number(nextMonth.slice(0, 4)),
    });
    return;
  }

  if (action === 'go-current-month') {
    const cm = getCurrentMonthKey();
    setState({
      selectedMonthKey: cm,
      selectedYear: Number(cm.slice(0, 4)),
    });
    return;
  }

  if (action === 'open-day-from-month') {
    const nextDate = target.dataset.date;
    if (nextDate) {
      setState({
        view: 'day',
        selectedDateKey: nextDate,
        selectedMonthKey: nextDate.slice(0, 7),
        selectedYear: Number(nextDate.slice(0, 4)),
      });
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    return;
  }

  // Yearly actions
  if (action === 'shift-year') {
    const delta = Number(target.dataset.delta) || 0;
    setState({ selectedYear: Number(state.selectedYear) + delta });
    return;
  }

  if (action === 'go-current-year') {
    setState({ selectedYear: Number(getTodayKey().slice(0, 4)) });
    return;
  }

  if (action === 'open-month-from-year') {
    const nextMonth = target.dataset.month;
    if (nextMonth) {
      setState({
        view: 'month',
        selectedMonthKey: nextMonth,
        selectedYear: Number(nextMonth.slice(0, 4)),
      });
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    return;
  }

  // Category actions
  if (action === 'pick-category-color') {
    const color = target.dataset.color;
    state.categoryDraftColor = color;
    const picker = document.getElementById('category-color-picker');
    const hexLabel = document.getElementById('category-color-hex');
    if (picker) picker.value = color;
    if (hexLabel) hexLabel.textContent = color;
    root.querySelectorAll('[data-action="pick-category-color"]').forEach((btn) => {
      const active = btn.dataset.color?.toUpperCase() === color.toUpperCase();
      btn.classList.toggle('scale-110', active);
      btn.classList.toggle('ring-2', active);
      btn.classList.toggle('ring-slate-900', active);
      btn.classList.toggle('dark:ring-slate-100', active);
      btn.classList.toggle('ring-offset-1', active);
    });
    return;
  }

  if (action === 'edit-category') {
    const cat = state.categories.find((c) => c.id === target.dataset.id);
    if (cat) {
      setState({
        editingCategoryId: cat.id,
        categoryDraftColor: cat.color,
        confirmDeleteCategoryId: null,
      });
    }
    return;
  }

  if (action === 'cancel-edit-category') {
    setState({
      editingCategoryId: null,
      categoryDraftColor: '#1D4ED8',
    });
    return;
  }

  if (action === 'ask-delete-category') {
    setState({ confirmDeleteCategoryId: target.dataset.id });
    return;
  }

  if (action === 'cancel-delete-category') {
    setState({ confirmDeleteCategoryId: null });
    return;
  }

  if (action === 'confirm-delete-category') {
    const id = target.dataset.id;
    try {
      await deleteCategory(state.user.uid, id);
      setState({
        confirmDeleteCategoryId: null,
        editingCategoryId: state.editingCategoryId === id ? null : state.editingCategoryId,
      });
      showToast('Category deleted');
    } catch (err) {
      showToast(err?.message || 'Could not delete category.');
    }
    return;
  }

  // Habit actions
  if (action === 'shift-habit-day') {
    const delta = Number(target.dataset.delta) || 0;
    setState({ habitSelectedDateKey: shiftDateKey(state.habitSelectedDateKey, delta) });
    return;
  }

  if (action === 'go-habit-today') {
    setState({ habitSelectedDateKey: getTodayKey() });
    return;
  }

  if (action === 'toggle-habit-day') {
    const habitId = target.dataset.habitId;
    const dateKey = target.dataset.date;
    const isDone = target.dataset.done === '1';
    try {
      const nextDone = await toggleHabitLog(state.user.uid, habitId, dateKey, isDone);
      showToast(nextDone ? 'Habit checked off' : 'Check-in removed');
    } catch (err) {
      showToast(err?.message || 'Unable to update habit log.');
    }
    return;
  }

  if (action === 'pick-habit-color') {
    const color = target.dataset.color;
    state.habitDraftColor = color;
    const picker = document.getElementById('habit-color-picker');
    const hexLabel = document.getElementById('habit-color-hex');
    if (picker) picker.value = color;
    if (hexLabel) hexLabel.textContent = color;
    root.querySelectorAll('[data-action="pick-habit-color"]').forEach((btn) => {
      const active = btn.dataset.color?.toUpperCase() === color.toUpperCase();
      btn.classList.toggle('scale-110', active);
      btn.classList.toggle('ring-2', active);
      btn.classList.toggle('ring-slate-900', active);
      btn.classList.toggle('dark:ring-slate-100', active);
      btn.classList.toggle('ring-offset-1', active);
    });
    return;
  }

  if (action === 'edit-habit') {
    const hab = state.habits.find((h) => h.id === target.dataset.id);
    if (hab) {
      setState({
        editingHabitId: hab.id,
        habitDraftColor: hab.color,
        habitDraftTarget: hab.targetPerWeek,
        confirmDeleteHabitId: null,
      });
    }
    return;
  }

  if (action === 'cancel-edit-habit') {
    setState({
      editingHabitId: null,
      habitDraftColor: '#059669',
      habitDraftTarget: 7,
    });
    return;
  }

  if (action === 'ask-delete-habit') {
    setState({ confirmDeleteHabitId: target.dataset.id });
    return;
  }

  if (action === 'cancel-delete-habit') {
    setState({ confirmDeleteHabitId: null });
    return;
  }

  if (action === 'confirm-delete-habit') {
    const id = target.dataset.id;
    try {
      await deleteHabitAndLogs(state.user.uid, id, state.habitLogs);
      setState({
        confirmDeleteHabitId: null,
        editingHabitId: state.editingHabitId === id ? null : state.editingHabitId,
      });
      showToast('Habit deleted');
    } catch (err) {
      showToast(err?.message || 'Could not delete habit.');
    }
    return;
  }

  // Countdown actions
  if (action === 'pick-countdown-color') {
    const color = target.dataset.color;
    state.countdownDraftColor = color;
    const picker = document.getElementById('countdown-color-picker');
    const hexLabel = document.getElementById('countdown-color-hex');
    if (picker) picker.value = color;
    if (hexLabel) hexLabel.textContent = color;
    root.querySelectorAll('[data-action="pick-countdown-color"]').forEach((btn) => {
      const active = btn.dataset.color?.toUpperCase() === color.toUpperCase();
      btn.classList.toggle('scale-110', active);
      btn.classList.toggle('ring-2', active);
      btn.classList.toggle('ring-slate-900', active);
      btn.classList.toggle('dark:ring-slate-100', active);
      btn.classList.toggle('ring-offset-1', active);
    });
    return;
  }

  if (action === 'edit-countdown') {
    const evt = state.countdowns.find((c) => c.id === target.dataset.id);
    if (evt) {
      setState({
        editingCountdownId: evt.id,
        countdownDraftColor: evt.color,
        confirmDeleteCountdownId: null,
      });
    }
    return;
  }

  if (action === 'cancel-edit-countdown') {
    setState({
      editingCountdownId: null,
      countdownDraftColor: '#1D4ED8',
    });
    return;
  }

  if (action === 'ask-delete-countdown') {
    setState({ confirmDeleteCountdownId: target.dataset.id });
    return;
  }

  if (action === 'cancel-delete-countdown') {
    setState({ confirmDeleteCountdownId: null });
    return;
  }

  if (action === 'confirm-delete-countdown') {
    const id = target.dataset.id;
    try {
      await deleteCountdown(state.user.uid, id);
      setState({
        confirmDeleteCountdownId: null,
        editingCountdownId: state.editingCountdownId === id ? null : state.editingCountdownId,
      });
      showToast('Countdown removed');
    } catch (err) {
      showToast(err?.message || 'Could not delete countdown.');
    }
  }
});

// Event Delegation: Input events (live range slider label)
root.addEventListener('input', (event) => {
  const target = event.target;
  if (target.id === 'habit-target') {
    state.habitDraftTarget = Number(target.value);
    const lbl = document.getElementById('habit-target-label');
    if (lbl) lbl.textContent = `${target.value} days / week`;
  }
});

// Event Delegation: Change events (date input, radio category picker, color inputs)
root.addEventListener('change', (event) => {
  const target = event.target;

  if (target.id === 'daily-date-picker' && target.value) {
    setState({
      selectedDateKey: target.value,
      selectedMonthKey: target.value.slice(0, 7),
      selectedYear: Number(target.value.slice(0, 4)),
    });
    return;
  }

  if (target.name === 'categoryId' && target.closest('#sheet-category-picker')) {
    const labels = root.querySelectorAll('#sheet-category-picker label');
    labels.forEach((lbl) => {
      const radio = lbl.querySelector('input[type="radio"]');
      const checked = Boolean(radio?.checked);
      lbl.className = `flex items-center gap-2 min-h-[42px] px-3 py-2 rounded-xl border cursor-pointer text-xs font-medium transition-colors ${
        checked
          ? 'border-slate-900 dark:border-slate-100 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
      }`;
    });
    return;
  }

  if (target.id === 'category-color-picker') {
    const color = target.value.toUpperCase();
    state.categoryDraftColor = color;
    const hexLabel = document.getElementById('category-color-hex');
    if (hexLabel) hexLabel.textContent = color;
    return;
  }

  if (target.id === 'habit-color-picker') {
    const color = target.value.toUpperCase();
    state.habitDraftColor = color;
    const hexLabel = document.getElementById('habit-color-hex');
    if (hexLabel) hexLabel.textContent = color;
    return;
  }

  if (target.id === 'countdown-color-picker') {
    const color = target.value.toUpperCase();
    state.countdownDraftColor = color;
    const hexLabel = document.getElementById('countdown-color-hex');
    if (hexLabel) hexLabel.textContent = color;
  }
});

// Event Delegation: Form Submissions
root.addEventListener('submit', async (event) => {
  const form = event.target;
  event.preventDefault();

  if (form.id === 'auth-form') {
    const data = new FormData(form);
    const email = String(data.get('email') || '').trim();
    const password = String(data.get('password') || '');
    const displayName = String(data.get('displayName') || '').trim();

    setState({ authBusy: true, authError: '', authNotice: '' });
    try {
      if (state.authMode === 'signup') {
        await signUpWithEmail(email, password, displayName);
      } else {
        await signInWithEmail(email, password);
      }
    } catch (err) {
      setState({ authError: formatFirebaseAuthError(err) });
    } finally {
      setState({ authBusy: false });
    }
    return;
  }

  if (form.id === 'auth-reset-form') {
    const data = new FormData(form);
    const email = String(data.get('email') || '').trim();
    setState({ authBusy: true, authError: '', authNotice: '' });
    try {
      await resetPassword(email);
      setState({
        authMode: 'signin',
        authNotice: 'Password reset link sent. Check your email inbox.',
      });
    } catch (err) {
      setState({ authError: formatFirebaseAuthError(err) });
    } finally {
      setState({ authBusy: false });
    }
    return;
  }

  if (form.id === 'hour-activity-form') {
    const data = new FormData(form);
    const categoryId = String(data.get('categoryId') || '');
    const description = String(data.get('description') || '').trim();
    const minutes = Number(data.get('minutes'));
    const category = state.categories.find((c) => c.id === categoryId);

    if (!category) {
      showToast('Please select a category.');
      return;
    }

    try {
      await saveActivityAndSyncSummary(
        state.user.uid,
        state.selectedDateKey,
        state.dayActivities,
        {
          hour: state.activeHour,
          minutes,
          description,
          categoryId: category.id,
          categoryName: category.name,
          color: category.color,
        },
        state.editingActivityId,
      );
      const wasEditing = Boolean(state.editingActivityId);
      setState({ editingActivityId: null });
      showToast(wasEditing ? 'Activity updated' : 'Activity logged');
    } catch (err) {
      showToast(err?.message || 'Unable to save activity.');
    }
    return;
  }

  if (form.id === 'category-form') {
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const color = String(data.get('color') || state.categoryDraftColor || '#1D4ED8').toUpperCase();

    try {
      if (state.editingCategoryId) {
        await updateCategory(state.user.uid, state.editingCategoryId, { name, color });
        setState({ editingCategoryId: null, categoryDraftColor: '#1D4ED8' });
        showToast('Category updated');
      } else {
        await createCategory(state.user.uid, { name, color });
        setState({ categoryDraftColor: '#1D4ED8' });
        showToast('Category created');
      }
    } catch (err) {
      showToast(err?.message || 'Unable to save category.');
    }
    return;
  }

  if (form.id === 'habit-form') {
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const targetPerWeek = Number(data.get('targetPerWeek') || 7);
    const color = String(data.get('color') || state.habitDraftColor || '#059669').toUpperCase();

    try {
      if (state.editingHabitId) {
        await updateHabit(state.user.uid, state.editingHabitId, { name, color, targetPerWeek });
        setState({ editingHabitId: null, habitDraftColor: '#059669', habitDraftTarget: 7 });
        showToast('Habit updated');
      } else {
        await createHabit(state.user.uid, { name, color, targetPerWeek });
        setState({ habitDraftColor: '#059669', habitDraftTarget: 7 });
        showToast('Habit created');
      }
    } catch (err) {
      showToast(err?.message || 'Unable to save habit.');
    }
    return;
  }

  if (form.id === 'countdown-form') {
    const data = new FormData(form);
    const title = String(data.get('title') || '').trim();
    const targetDate = String(data.get('targetDate') || '').trim();
    const targetTime = String(data.get('targetTime') || '09:00').trim();
    const note = String(data.get('note') || '').trim();
    const color = String(data.get('color') || state.countdownDraftColor || '#1D4ED8').toUpperCase();

    try {
      if (state.editingCountdownId) {
        await updateCountdown(state.user.uid, state.editingCountdownId, {
          title,
          targetDate,
          targetTime,
          color,
          note,
        });
        setState({ editingCountdownId: null, countdownDraftColor: '#1D4ED8' });
        showToast('Countdown updated');
      } else {
        await createCountdown(state.user.uid, {
          title,
          targetDate,
          targetTime,
          color,
          note,
        });
        setState({ countdownDraftColor: '#1D4ED8' });
        showToast('Countdown added');
      }
    } catch (err) {
      showToast(err?.message || 'Unable to save countdown.');
    }
  }
});

// Keyboard Escape closes open modal sheet
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && state.activeHour !== null) {
    setState({
      activeHour: null,
      editingActivityId: null,
      confirmDeleteActivityId: null,
    });
  }
});

subscribeState(() => {
  syncFirestoreSubscriptions();
  renderApp();
});

subscribeAuth(async (user) => {
  if (user) {
    try {
      await ensureUserProfileAndDefaults(user);
    } catch (err) {
      handleSubscriptionError(err);
    }
  }
  setState({
    authReady: true,
    user: user
      ? {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          emailVerified: user.emailVerified,
        }
      : null,
  });
});

renderApp();
