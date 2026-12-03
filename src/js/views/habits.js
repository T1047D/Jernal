import {
  WEEKDAY_SHORT,
  escapeHtml,
  formatShortDate,
  getTodayKey,
  parseDateKey,
  shiftDateKey,
} from '../utils/date.js';

const HABIT_COLORS = [
  '#059669', '#0D9488', '#0284C7', '#1D4ED8',
  '#4F46E5', '#9333EA', '#E11D48', '#D97706',
  '#EA580C', '#65A30D', '#DC2626', '#475569',
];

function computeStreak(doneSet, anchorDateKey) {
  let streak = 0;
  let cursor = doneSet.has(anchorDateKey) ? anchorDateKey : shiftDateKey(anchorDateKey, -1);
  while (doneSet.has(cursor)) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

function getRollingDays(endDateKey, count) {
  const days = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const key = shiftDateKey(endDateKey, -i);
    const dt = parseDateKey(key);
    const monIdx = (dt.getDay() + 6) % 7;
    days.push({
      dateKey: key,
      dayNum: dt.getDate(),
      weekdayShort: WEEKDAY_SHORT[monIdx],
    });
  }
  return days;
}

export function renderHabitsView(state) {
  const todayKey = getTodayKey();
  const anchorDateKey = state.habitSelectedDateKey || todayKey;
  const rolling7 = getRollingDays(anchorDateKey, 7);
  const rolling28 = getRollingDays(todayKey, 28);

  const logsByHabit = new Map();
  for (const log of state.habitLogs) {
    if (!log.completed) continue;
    if (!logsByHabit.has(log.habitId)) {
      logsByHabit.set(log.habitId, new Set());
    }
    logsByHabit.get(log.habitId).add(log.dateKey);
  }

  const editingHabit = state.editingHabitId
    ? state.habits.find((h) => h.id === state.editingHabitId) || null
    : null;

  const activeColor = state.habitDraftColor || editingHabit?.color || '#059669';
  const activeTarget = Number(editingHabit?.targetPerWeek ?? state.habitDraftTarget ?? 7);

  let doneAnchorCount = 0;
  let bestStreak = 0;
  let weeklyCompletedTotal = 0;
  let weeklyTargetTotal = 0;

  for (const habit of state.habits) {
    const set = logsByHabit.get(habit.id) || new Set();
    if (set.has(anchorDateKey)) doneAnchorCount += 1;
    const streak = computeStreak(set, todayKey);
    if (streak > bestStreak) bestStreak = streak;

    const doneIn7 = rolling7.filter((d) => set.has(d.dateKey)).length;
    weeklyCompletedTotal += doneIn7;
    weeklyTargetTotal += Number(habit.targetPerWeek) || 7;
  }

  const completionPct =
    state.habits.length > 0 ? Math.round((doneAnchorCount / state.habits.length) * 100) : 0;

  return `
    <div class="hg-workspace">
      <div class="space-y-4">
        <!-- Header & Date Scroller -->
        <section class="hg-card p-4 sm:p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-0.5">
                <span>Habit Tracker</span>
                <span aria-hidden="true">·</span>
                <span class="font-mono-tabular">${doneAnchorCount} of ${state.habits.length} done</span>
              </div>
              <h1 class="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 m-0">
                Daily Habits
              </h1>
            </div>

            <div class="flex items-center gap-2">
              <button
                type="button"
                data-action="shift-habit-day"
                data-delta="-1"
                class="hg-btn-icon"
                aria-label="Previous day"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>

              <span class="font-mono-tabular text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 px-2">
                ${escapeHtml(formatShortDate(anchorDateKey))}
              </span>

              <button
                type="button"
                data-action="shift-habit-day"
                data-delta="1"
                class="hg-btn-icon"
                aria-label="Next day"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </button>

              ${
                anchorDateKey !== todayKey
                  ? `<button type="button" data-action="go-habit-today" class="hg-btn hg-btn-secondary hg-btn-sm">Today</button>`
                  : ''
              }
            </div>
          </div>

          <!-- Summary Stats Strip -->
          <div class="grid grid-cols-3 gap-2.5">
            <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-3">
              <div class="text-xs text-slate-500 dark:text-slate-400 mb-0.5">Selected Day</div>
              <div class="font-mono-tabular text-lg font-bold text-slate-900 dark:text-slate-100">${completionPct}%</div>
            </div>
            <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-3">
              <div class="text-xs text-slate-500 dark:text-slate-400 mb-0.5">Best Streak</div>
              <div class="font-mono-tabular text-lg font-bold text-slate-900 dark:text-slate-100">${bestStreak}d</div>
            </div>
            <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-3">
              <div class="text-xs text-slate-500 dark:text-slate-400 mb-0.5">7-Day Score</div>
              <div class="font-mono-tabular text-lg font-bold text-slate-900 dark:text-slate-100">${weeklyCompletedTotal}/${weeklyTargetTotal || 0}</div>
            </div>
          </div>
        </section>

        <!-- Habit Cards List -->
        ${
          state.loadingHabits && state.habits.length === 0
            ? `<div class="hg-card p-8 text-center text-sm text-slate-500 dark:text-slate-400">Loading habits...</div>`
            : state.habits.length === 0
              ? `
            <div class="hg-card p-8 text-center space-y-2">
              <h2 class="font-display text-base font-bold text-slate-900 dark:text-slate-100 m-0">No habits yet</h2>
              <p class="text-sm text-slate-500 dark:text-slate-400 m-0">
                Create your first daily habit in the panel to start tracking streaks and consistency.
              </p>
            </div>
          `
              : `
            <div class="space-y-3">
              ${state.habits
                .map((habit) => {
                  const doneSet = logsByHabit.get(habit.id) || new Set();
                  const streak = computeStreak(doneSet, todayKey);
                  const doneIn7 = rolling7.filter((d) => doneSet.has(d.dateKey)).length;
                  const target = Number(habit.targetPerWeek) || 7;
                  const isEditing = state.editingHabitId === habit.id;
                  const isConfirming = state.confirmDeleteHabitId === habit.id;
                  const isDoneAnchor = doneSet.has(anchorDateKey);

                  return `
                  <article class="hg-card p-4 sm:p-5 space-y-3.5 ${isEditing ? 'ring-2 ring-blue-500/60' : ''}">
                    <div class="flex flex-wrap items-center justify-between gap-3">
                      <div class="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          data-action="toggle-habit-day"
                          data-habit-id="${escapeHtml(habit.id)}"
                          data-date="${anchorDateKey}"
                          data-done="${isDoneAnchor ? '1' : '0'}"
                          class="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                            isDoneAnchor
                              ? 'text-white border-transparent'
                              : 'bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400 hover:border-slate-400'
                          }"
                          style="${isDoneAnchor ? `background:${escapeHtml(habit.color)};` : ''}"
                          aria-pressed="${isDoneAnchor}"
                          aria-label="Mark ${escapeHtml(habit.name)} as ${isDoneAnchor ? 'incomplete' : 'complete'} for ${anchorDateKey}"
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M20 6 9 17l-5-5" />
                          </svg>
                        </button>

                        <div class="min-w-0">
                          <h2 class="font-display text-base font-bold text-slate-900 dark:text-slate-100 m-0 truncate">
                            ${escapeHtml(habit.name)}
                          </h2>
                          <div class="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                            <span class="font-mono-tabular">${streak}d streak</span>
                            <span aria-hidden="true">·</span>
                            <span class="font-mono-tabular">${doneIn7}/${target} this week</span>
                          </div>
                        </div>
                      </div>

                      <div class="flex items-center gap-1.5 shrink-0">
                        ${
                          isConfirming
                            ? `
                          <button type="button" data-action="confirm-delete-habit" data-id="${escapeHtml(habit.id)}" class="hg-btn hg-btn-danger hg-btn-sm">
                            Delete
                          </button>
                          <button type="button" data-action="cancel-delete-habit" class="hg-btn hg-btn-ghost hg-btn-sm">
                            Keep
                          </button>
                        `
                            : `
                          <button type="button" data-action="edit-habit" data-id="${escapeHtml(habit.id)}" class="hg-btn hg-btn-secondary hg-btn-sm">
                            Edit
                          </button>
                          <button type="button" data-action="ask-delete-habit" data-id="${escapeHtml(habit.id)}" class="hg-btn hg-btn-ghost hg-btn-sm text-red-600 dark:text-red-400">
                            Delete
                          </button>
                        `
                        }
                      </div>
                    </div>

                    <!-- 7-Day Interactive Toggle Strip -->
                    <div class="hg-habit-week-grid" role="group" aria-label="7-day check-ins for ${escapeHtml(habit.name)}">
                      ${rolling7
                        .map((d) => {
                          const done = doneSet.has(d.dateKey);
                          const isAnchor = d.dateKey === anchorDateKey;
                          return `
                          <button
                            type="button"
                            data-action="toggle-habit-day"
                            data-habit-id="${escapeHtml(habit.id)}"
                            data-date="${d.dateKey}"
                            data-done="${done ? '1' : '0'}"
                            class="hg-habit-day-btn ${done ? 'is-done' : ''} ${isAnchor && !done ? 'ring-1 ring-slate-400 dark:ring-slate-500' : ''}"
                            style="${done ? `background:${escapeHtml(habit.color)};` : ''}"
                            aria-pressed="${done}"
                            aria-label="${escapeHtml(habit.name)} on ${d.dateKey}: ${done ? 'Completed' : 'Not completed'}"
                          >
                            <span class="text-[10px] font-medium opacity-80">${d.weekdayShort}</span>
                            <span class="font-mono-tabular text-xs font-bold">${d.dayNum}</span>
                          </button>
                        `;
                        })
                        .join('')}
                    </div>

                    <!-- 28-Day Consistency Heatmap -->
                    <div>
                      <div class="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                        <span>Last 28 days</span>
                        <span class="font-mono-tabular">${rolling28.filter((d) => doneSet.has(d.dateKey)).length}/28 days</span>
                      </div>
                      <div class="hg-habit-heatmap" aria-hidden="true">
                        ${rolling28
                          .map((d) => {
                            const done = doneSet.has(d.dateKey);
                            return `<span class="hg-habit-heat-cell" style="${done ? `background:${escapeHtml(habit.color)};` : ''}" title="${d.dateKey}"></span>`;
                          })
                          .join('')}
                      </div>
                    </div>
                  </article>
                `;
                })
                .join('')}
            </div>
          `
        }
      </div>

      <!-- Create / Edit Habit Form -->
      <aside class="hg-card p-5 space-y-4 lg:sticky lg:top-20">
        <div class="flex items-center justify-between">
          <h2 class="font-display text-base font-bold text-slate-900 dark:text-slate-100 m-0">
            ${editingHabit ? 'Edit Habit' : 'New Habit'}
          </h2>
          ${
            editingHabit
              ? `<button type="button" data-action="cancel-edit-habit" class="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 bg-transparent border-0 p-0 cursor-pointer">Cancel</button>`
              : ''
          }
        </div>

        <form id="habit-form" class="space-y-4">
          <div>
            <label for="habit-name" class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Habit Name</label>
            <input
              id="habit-name"
              name="name"
              type="text"
              required
              maxlength="60"
              class="hg-input"
              value="${escapeHtml(editingHabit?.name || '')}"
              placeholder="e.g., Read 20 pages, Drink 2L water"
            />
          </div>

          <div>
            <div class="flex items-center justify-between mb-1.5">
              <label for="habit-target" class="text-xs font-medium text-slate-700 dark:text-slate-300">Weekly Goal</label>
              <span class="font-mono-tabular text-xs text-slate-500 dark:text-slate-400" id="habit-target-label">${activeTarget} days / week</span>
            </div>
            <input
              id="habit-target"
              name="targetPerWeek"
              type="range"
              min="1"
              max="7"
              value="${activeTarget}"
              class="w-full accent-blue-600 cursor-pointer"
            />
          </div>

          <div>
            <div class="flex items-center justify-between mb-2">
              <label for="habit-color-picker" class="text-xs font-medium text-slate-700 dark:text-slate-300">Accent Color</label>
              <span class="font-mono-tabular text-xs text-slate-500 dark:text-slate-400" id="habit-color-hex">${escapeHtml(activeColor)}</span>
            </div>

            <div class="grid grid-cols-6 gap-2 mb-3">
              ${HABIT_COLORS.map((hex) => {
                const selected = hex.toUpperCase() === activeColor.toUpperCase();
                return `
                  <button
                    type="button"
                    data-action="pick-habit-color"
                    data-color="${hex}"
                    class="w-full aspect-square rounded-lg border cursor-pointer transition-transform ${
                      selected ? 'scale-110 ring-2 ring-slate-900 dark:ring-slate-100 ring-offset-1 dark:ring-offset-slate-900 border-white' : 'border-black/10 dark:border-white/10 hover:scale-105'
                    }"
                    style="background:${hex};"
                    aria-label="Select habit color ${hex}"
                  ></button>
                `;
              }).join('')}
            </div>

            <div class="flex items-center gap-3">
              <input
                id="habit-color-picker"
                name="color"
                type="color"
                value="${escapeHtml(activeColor)}"
                class="w-11 h-11 p-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer shrink-0"
                aria-label="Custom habit color"
              />
              <span class="text-xs text-slate-500 dark:text-slate-400">Choose a swatch or custom color.</span>
            </div>
          </div>

          <button type="submit" class="hg-btn hg-btn-primary w-full">
            ${editingHabit ? 'Save Changes' : 'Add Habit'}
          </button>
        </form>
      </aside>
    </div>
  `;
}
