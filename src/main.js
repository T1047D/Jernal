import './index.css';
import {
  createCategory,
  deleteActivityAndSyncSummary,
  deleteCategory,
  ensureUserProfileAndDefaults,
  logoutUser,
  resetPassword,
  saveActivityAndSyncSummary,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  subscribeAuth,
  subscribeCategories,
  subscribeDayActivities,
  subscribeMonthActivities,
  subscribeYearSummaries,
  updateCategory,
} from './js/firebase.js';
import { setState, showToast, state, subscribeState } from './js/state.js';
import {
  escapeHtml,
  getCurrentMonthKey,
  getTodayKey,
  shiftDateKey,
  shiftMonthKey,
} from './js/utils/date.js';
import { renderAuthView } from './js/views/auth.js';
import { renderCategoriesView } from './js/views/categories.js';
import { renderDailyView } from './js/views/daily.js';
import { renderHourSheet } from './js/views/hourSheet.js';
import { renderMonthlyView } from './js/views/monthly.js';
import { renderYearlyView } from './js/views/yearly.js';

const root = document.getElementById('app');

let unsubCategories = null;
let unsubDay = null;
let unsubMonth = null;
let unsubYear = null;

let activeUid = null;
let activeDayKey = null;
let activeMonthKey = null;
let activeYear = null;

function clearAllDataSubscriptions() {
  if (unsubCategories) unsubCategories();
  if (unsubDay) unsubDay();
  if (unsubMonth) unsubMonth();
  if (unsubYear) unsubYear();
  unsubCategories = null;
  unsubDay = null;
  unsubMonth = null;
  unsubYear = null;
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

    unsubCategories = subscribeCategories(
      uid,
      (categories) => {
        setState({ categories });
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
    { id: 'categories', label: 'Categories' },
  ];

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

        <div class="flex items-center gap-3 shrink-0">
          <span class="hidden sm:inline text-xs text-gray-500 max-w-[160px] truncate">
            ${escapeHtml(state.user?.displayName || state.user?.email || '')}
          </span>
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
      id: 'categories',
      label: 'Categories',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>`,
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

function renderApp() {
  window.__HOURGLASS_MOUNTED__ = true;
  if (!state.authReady) {
    root.innerHTML = `
      <div class="min-h-dvh flex items-center justify-center p-6">
        <div class="text-sm text-gray-500">Loading Hourglass...</div>
      </div>
    `;
    return;
  }

  if (!state.user) {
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
          <div class="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-center justify-between gap-3" role="alert">
            <span>${escapeHtml(state.fatalError)}</span>
            <button type="button" data-action="dismiss-error" class="hg-btn hg-btn-ghost hg-btn-sm text-red-800">Dismiss</button>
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
      btn.classList.toggle('ring-gray-900', active);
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
  }
});

// Event Delegation: Change events (date input, radio category picker, color input)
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
          ? 'border-gray-900 bg-gray-900 text-white'
          : 'border-gray-200 bg-white text-gray-800 hover:bg-gray-50'
      }`;
    });
  }

  if (target.id === 'category-color-picker') {
    const color = target.value.toUpperCase();
    state.categoryDraftColor = color;
    const hexLabel = document.getElementById('category-color-hex');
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
