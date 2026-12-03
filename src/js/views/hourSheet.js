import { escapeHtml, formatHourLabel, formatShortDate } from '../utils/date.js';
import { resolveCategoryVisual } from '../state.js';

export function renderHourSheet(state) {
  if (state.activeHour === null || state.activeHour === undefined) {
    return '';
  }

  const hour = Number(state.activeHour);
  const hourActivities = state.dayActivities
    .filter((a) => Number(a.hour) === hour)
    .sort((a, b) => (a.createdAt?.seconds ?? Number.MAX_SAFE_INTEGER) - (b.createdAt?.seconds ?? Number.MAX_SAFE_INTEGER));

  const editingActivity = state.editingActivityId
    ? hourActivities.find((a) => a.id === state.editingActivityId) || null
    : null;

  const usedAll = hourActivities.reduce((sum, a) => sum + (Number(a.minutes) || 0), 0);
  const usedExcludingEditing = hourActivities
    .filter((a) => a.id !== state.editingActivityId)
    .reduce((sum, a) => sum + (Number(a.minutes) || 0), 0);
  const availableForForm = Math.max(0, 60 - usedExcludingEditing);

  const defaultMinutes = editingActivity
    ? editingActivity.minutes
    : Math.min(30, Math.max(1, availableForForm));

  const defaultCatId =
    editingActivity?.categoryId || state.categories[0]?.id || '';

  const presets = [5, 10, 15, 30, 45, 60];

  return `
    <div class="hg-modal-backdrop" data-action="close-hour-backdrop" role="dialog" aria-modal="true" aria-labelledby="hour-sheet-title">
      <div class="hg-modal-sheet">
        <!-- Drag handle for mobile feel -->
        <div class="sm:hidden pt-2.5 pb-1 flex justify-center">
          <div class="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600"></div>
        </div>

        <!-- Header -->
        <div class="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <div class="text-xs text-slate-500 dark:text-slate-400">
              ${escapeHtml(formatShortDate(state.selectedDateKey))} · <span class="font-mono-tabular">${usedAll}/60m used</span>
            </div>
            <h2 id="hour-sheet-title" class="font-display text-lg font-bold text-slate-900 dark:text-slate-100 m-0">
              ${formatHourLabel(hour)} – ${String(hour).padStart(2, '0')}:59
            </h2>
          </div>

          <button
            type="button"
            data-action="close-hour"
            class="hg-btn-icon"
            aria-label="Close hour panel"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <!-- Scrollable Body -->
        <div class="p-5 overflow-y-auto space-y-5">
          <!-- 60-Minute Visual Capacity Bar -->
          <div>
            <div class="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 mb-1.5">
              <span>Hour Allocation</span>
              <span class="font-mono-tabular">${Math.max(0, 60 - usedAll)}m remaining</span>
            </div>
            <div class="w-full h-3 rounded-md bg-slate-100 dark:bg-slate-800 overflow-hidden flex gap-0.5">
              ${hourActivities
                .map((act) => {
                  const visual = resolveCategoryVisual(
                    state.categories,
                    act.categoryId,
                    act.categoryName,
                    act.color,
                  );
                  const pct = (Number(act.minutes) / 60) * 100;
                  return `<div class="h-full" style="width:${pct.toFixed(2)}%;background:${escapeHtml(visual.color)};" title="${escapeHtml(act.description)} (${act.minutes}m)"></div>`;
                })
                .join('')}
            </div>
          </div>

          <!-- Existing Activities List -->
          ${
            hourActivities.length > 0
              ? `
            <div class="space-y-2">
              <h3 class="text-xs font-semibold text-slate-500 dark:text-slate-400 m-0">Recorded in this hour</h3>
              <div class="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900/60">
                ${hourActivities
                  .map((act) => {
                    const visual = resolveCategoryVisual(
                      state.categories,
                      act.categoryId,
                      act.categoryName,
                      act.color,
                    );
                    const isConfirming = state.confirmDeleteActivityId === act.id;
                    const isEditing = state.editingActivityId === act.id;

                    return `
                    <div class="p-3 flex items-center justify-between gap-3 ${isEditing ? 'bg-blue-50/40 dark:bg-blue-950/30' : ''}">
                      <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                          <span class="w-2.5 h-2.5 rounded-xs shrink-0" style="background:${escapeHtml(visual.color)};"></span>
                          <span class="truncate">${escapeHtml(act.description)}</span>
                        </div>
                        <div class="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
                          <span>${escapeHtml(visual.name)}</span>
                          <span aria-hidden="true">·</span>
                          <span class="font-mono-tabular">${act.minutes} min</span>
                        </div>
                      </div>

                      <div class="flex items-center gap-1.5 shrink-0">
                        ${
                          isConfirming
                            ? `
                          <button type="button" data-action="confirm-delete-activity" data-id="${act.id}" class="hg-btn hg-btn-danger hg-btn-sm">
                            Delete
                          </button>
                          <button type="button" data-action="cancel-delete-activity" class="hg-btn hg-btn-ghost hg-btn-sm">
                            Keep
                          </button>
                        `
                            : `
                          <button type="button" data-action="edit-activity" data-id="${act.id}" class="hg-btn hg-btn-secondary hg-btn-sm">
                            Edit
                          </button>
                          <button type="button" data-action="ask-delete-activity" data-id="${act.id}" class="hg-btn hg-btn-ghost hg-btn-sm text-red-600 dark:text-red-400">
                            Delete
                          </button>
                        `
                        }
                      </div>
                    </div>
                  `;
                  })
                  .join('')}
              </div>
            </div>
          `
              : ''
          }

          <!-- Add / Edit Activity Form -->
          ${
            availableForForm <= 0 && !editingActivity
              ? `
            <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-4 text-sm text-slate-700 dark:text-slate-300">
              All 60 minutes in ${formatHourLabel(hour)} are allocated. Edit or delete an entry above to free up minutes.
            </div>
          `
              : state.categories.length === 0
                ? `
            <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-4 text-sm text-slate-700 dark:text-slate-300 flex items-center justify-between gap-3">
              <span>Create a category first to log activities.</span>
              <button type="button" data-action="go-categories-from-sheet" class="hg-btn hg-btn-primary hg-btn-sm">
                Create Category
              </button>
            </div>
          `
                : `
            <form id="hour-activity-form" class="space-y-4 pt-1 border-t border-slate-100 dark:border-slate-800">
              <div class="flex items-center justify-between">
                <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100 m-0">
                  ${editingActivity ? 'Edit Activity' : 'Add Activity'}
                </h3>
                ${
                  editingActivity
                    ? `<button type="button" data-action="cancel-edit-activity" class="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 bg-transparent border-0 p-0 cursor-pointer">Cancel edit</button>`
                    : ''
                }
              </div>

              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <label class="text-xs font-medium text-slate-700 dark:text-slate-300">Category</label>
                  <button type="button" data-action="go-categories-from-sheet" class="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline bg-transparent border-0 p-0 cursor-pointer">
                    Manage
                  </button>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2" id="sheet-category-picker">
                  ${state.categories
                    .map((cat) => {
                      const checked = cat.id === defaultCatId;
                      return `
                      <label class="flex items-center gap-2 min-h-[42px] px-3 py-2 rounded-xl border cursor-pointer text-xs font-medium transition-colors ${
                        checked
                          ? 'border-slate-900 dark:border-slate-100 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }">
                        <input
                          type="radio"
                          name="categoryId"
                          value="${escapeHtml(cat.id)}"
                          class="sr-only"
                          ${checked ? 'checked' : ''}
                        />
                        <span class="w-2.5 h-2.5 rounded-xs shrink-0" style="background:${escapeHtml(cat.color)};"></span>
                        <span class="truncate">${escapeHtml(cat.name)}</span>
                      </label>
                    `;
                    })
                    .join('')}
                </div>
              </div>

              <div>
                <label for="activity-description" class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Description</label>
                <input
                  id="activity-description"
                  name="description"
                  type="text"
                  required
                  maxlength="240"
                  class="hg-input"
                  value="${escapeHtml(editingActivity?.description || '')}"
                  placeholder="What did you spend this time on?"
                />
              </div>

              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <label for="activity-minutes" class="text-xs font-medium text-slate-700 dark:text-slate-300">Duration (minutes)</label>
                  <span class="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">Max ${availableForForm}m available</span>
                </div>

                <div class="flex flex-wrap gap-1.5 mb-2.5">
                  ${presets
                    .map((p) => {
                      const disabled = p > availableForForm;
                      return `
                      <button
                        type="button"
                        data-action="preset-minutes"
                        data-minutes="${p}"
                        class="hg-btn hg-btn-secondary hg-btn-sm font-mono-tabular"
                        ${disabled ? 'disabled' : ''}
                      >
                        ${p}m
                      </button>
                    `;
                    })
                    .join('')}
                  <button
                    type="button"
                    data-action="preset-minutes"
                    data-minutes="${availableForForm}"
                    class="hg-btn hg-btn-secondary hg-btn-sm font-mono-tabular"
                    ${availableForForm <= 0 ? 'disabled' : ''}
                  >
                    Fill (${availableForForm}m)
                  </button>
                </div>

                <input
                  id="activity-minutes"
                  name="minutes"
                  type="number"
                  min="1"
                  max="${availableForForm}"
                  required
                  value="${defaultMinutes}"
                  class="hg-input font-mono-tabular"
                />
              </div>

              <div class="flex items-center gap-2 pt-1">
                <button type="submit" class="hg-btn hg-btn-primary flex-1">
                  ${editingActivity ? 'Save Changes' : 'Save Activity'}
                </button>
                <button type="button" data-action="close-hour" class="hg-btn hg-btn-secondary">
                  Done
                </button>
              </div>
            </form>
          `
          }
        </div>
      </div>
    </div>
  `;
}
