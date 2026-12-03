import {
  escapeHtml,
  formatDuration,
  formatHourLabel,
  formatReadableDate,
  getTodayKey,
  getWeekStripDates,
} from '../utils/date.js';
import { resolveCategoryVisual } from '../state.js';

function computeDayBreakdown(activities, categories) {
  const byHour = Array.from({ length: 24 }, () => []);
  const byCategory = new Map();
  let totalMinutes = 0;

  for (const act of activities) {
    const h = Number(act.hour);
    if (h >= 0 && h <= 23) {
      byHour[h].push(act);
    }
    const mins = Number(act.minutes) || 0;
    totalMinutes += mins;

    const visual = resolveCategoryVisual(categories, act.categoryId, act.categoryName, act.color);
    const existing = byCategory.get(act.categoryId) || {
      categoryId: act.categoryId,
      name: visual.name,
      color: visual.color,
      minutes: 0,
      count: 0,
    };
    existing.minutes += mins;
    existing.count += 1;
    byCategory.set(act.categoryId, existing);
  }

  for (const list of byHour) {
    list.sort((a, b) => (a.createdAt?.seconds ?? Number.MAX_SAFE_INTEGER) - (b.createdAt?.seconds ?? Number.MAX_SAFE_INTEGER));
  }

  const activeHours = byHour.filter((arr) => arr.length > 0).length;
  const categoryStats = Array.from(byCategory.values()).sort((a, b) => b.minutes - a.minutes);

  return { byHour, totalMinutes, activeHours, categoryStats };
}

export function renderDailyView(state) {
  const dateKey = state.selectedDateKey;
  const todayKey = getTodayKey();
  const isToday = dateKey === todayKey;
  const currentHour = new Date().getHours();
  const weekStrip = getWeekStripDates(dateKey);
  const { byHour, totalMinutes, activeHours, categoryStats } = computeDayBreakdown(
    state.dayActivities,
    state.categories,
  );

  const summarySidebar = `
    <aside class="hg-card p-5 space-y-5 lg:sticky lg:top-20">
      <div>
        <h2 class="font-display text-base font-bold text-slate-900 dark:text-slate-100 mb-1">Daily Summary</h2>
        <p class="text-xs text-slate-500 dark:text-slate-400 m-0">
          ${escapeHtml(formatReadableDate(dateKey))}
        </p>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 p-3">
          <div class="text-xs text-slate-500 dark:text-slate-400 mb-1">Logged Time</div>
          <div class="font-mono-tabular text-xl font-bold text-slate-900 dark:text-slate-100">${formatDuration(totalMinutes)}</div>
        </div>
        <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 p-3">
          <div class="text-xs text-slate-500 dark:text-slate-400 mb-1">Active Hours</div>
          <div class="font-mono-tabular text-xl font-bold text-slate-900 dark:text-slate-100">${activeHours} <span class="text-sm font-normal text-slate-500 dark:text-slate-400">/ 24</span></div>
        </div>
      </div>

      <div>
        <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
          <span>Day Coverage</span>
          <span class="font-mono-tabular">${Math.round((totalMinutes / 1440) * 100)}% of 24h</span>
        </div>
        <div class="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
          ${categoryStats
            .map((cat) => {
              const pct = (cat.minutes / 1440) * 100;
              return `<div style="width:${pct.toFixed(2)}%;background:${escapeHtml(cat.color)};" title="${escapeHtml(cat.name)}: ${formatDuration(cat.minutes)}"></div>`;
            })
            .join('')}
        </div>
      </div>

      <div class="border-t border-slate-100 dark:border-slate-800 pt-4">
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100 m-0">By Category</h3>
          <button type="button" data-action="nav" data-view="categories" class="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline bg-transparent border-0 p-0 cursor-pointer">
            Edit categories
          </button>
        </div>

        ${
          categoryStats.length === 0
            ? `<p class="text-sm text-slate-500 dark:text-slate-400 m-0">Tap any hour box to record your first activity for this day.</p>`
            : `
          <ul class="space-y-2.5 m-0 p-0 list-none">
            ${categoryStats
              .map((cat) => {
                const share = totalMinutes > 0 ? Math.round((cat.minutes / totalMinutes) * 100) : 0;
                return `
                <li>
                  <div class="flex items-center justify-between text-sm mb-1">
                    <span class="inline-flex items-center gap-2 text-slate-800 dark:text-slate-200 font-medium min-w-0 truncate">
                      <span class="w-2.5 h-2.5 rounded-xs shrink-0" style="background:${escapeHtml(cat.color)};"></span>
                      <span class="truncate">${escapeHtml(cat.name)}</span>
                    </span>
                    <span class="font-mono-tabular text-xs text-slate-600 dark:text-slate-400 shrink-0 ml-2">
                      ${formatDuration(cat.minutes)} · ${share}%
                    </span>
                  </div>
                  <div class="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div class="h-full rounded-full" style="width:${share}%;background:${escapeHtml(cat.color)};"></div>
                  </div>
                </li>
              `;
              })
              .join('')}
          </ul>
        `
        }
      </div>
    </aside>
  `;

  return `
    <div class="hg-workspace">
      <div class="space-y-4">
        <!-- Date Navigation Header -->
        <section class="hg-card p-4 sm:p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-0.5">
                <span>Daily Journal</span>
                <span aria-hidden="true">·</span>
                <span class="font-mono-tabular">${formatDuration(totalMinutes)} logged</span>
              </div>
              <h1 class="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 m-0 truncate">
                ${escapeHtml(formatReadableDate(dateKey))}
              </h1>
            </div>

            <div class="flex items-center gap-2">
              <button
                type="button"
                data-action="shift-day"
                data-delta="-1"
                class="hg-btn-icon"
                aria-label="Previous day"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>

              <input
                type="date"
                id="daily-date-picker"
                value="${escapeHtml(dateKey)}"
                aria-label="Choose date"
                class="hg-input font-mono-tabular text-sm"
                style="width:auto;min-width:142px;padding:6px 10px;"
              />

              <button
                type="button"
                data-action="shift-day"
                data-delta="1"
                class="hg-btn-icon"
                aria-label="Next day"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </button>

              ${
                !isToday
                  ? `<button type="button" data-action="go-today" class="hg-btn hg-btn-secondary hg-btn-sm">Today</button>`
                  : ''
              }
            </div>
          </div>

          <!-- 7-Day Horizontal Quick Scroller -->
          <div class="hg-day-strip" role="group" aria-label="Quick week dates">
            ${weekStrip
              .map((d) => {
                const selected = d.dateKey === dateKey;
                const today = d.dateKey === todayKey;
                return `
                <button
                  type="button"
                  data-action="select-date"
                  data-date="${d.dateKey}"
                  class="hg-day-strip-btn ${selected ? 'is-selected' : ''} ${today ? 'is-today' : ''}"
                  aria-pressed="${selected}"
                >
                  <span class="text-[11px] font-medium opacity-75">${d.weekdayShort}</span>
                  <span class="font-mono-tabular text-sm font-bold">${d.dayNum}</span>
                </button>
              `;
              })
              .join('')}
          </div>
        </section>

        <!-- 24 Hour Boxes Grid -->
        <section aria-label="24-hour activity grid">
          ${
            state.loadingDay && state.dayActivities.length === 0
              ? `<div class="hg-card p-8 text-center text-sm text-slate-500 dark:text-slate-400">Loading your 24-hour journal...</div>`
              : `
            <div class="hg-hours-grid">
              ${byHour
                .map((acts, hour) => {
                  const usedMinutes = acts.reduce((sum, a) => sum + (Number(a.minutes) || 0), 0);
                  const isCurHour = isToday && hour === currentHour;
                  const visibleActs = acts.slice(0, 3);
                  const extraCount = acts.length - visibleActs.length;

                  return `
                  <button
                    type="button"
                    data-action="open-hour"
                    data-hour="${hour}"
                    class="hg-hour-box ${isCurHour ? 'is-current-hour' : ''}"
                    aria-label="${formatHourLabel(hour)}, ${usedMinutes} of 60 minutes used, ${acts.length} activities"
                  >
                    <div class="w-full space-y-2">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-mono-tabular text-sm font-semibold ${isCurHour ? 'text-blue-700 dark:text-blue-400' : 'text-slate-900 dark:text-slate-100'}">
                          ${formatHourLabel(hour)}
                        </span>
                        <span class="font-mono-tabular text-xs ${usedMinutes >= 60 ? 'text-slate-900 dark:text-slate-100 font-semibold' : 'text-slate-500 dark:text-slate-400'}">
                          ${usedMinutes > 0 ? `${usedMinutes}/60m` : 'Add'}
                        </span>
                      </div>

                      <div class="hg-hour-progress" aria-hidden="true">
                        ${acts
                          .map((act) => {
                            const visual = resolveCategoryVisual(
                              state.categories,
                              act.categoryId,
                              act.categoryName,
                              act.color,
                            );
                            const pct = Math.min(100, (Number(act.minutes) / 60) * 100);
                            return `<div class="hg-hour-segment" style="width:${pct.toFixed(2)}%;background:${escapeHtml(visual.color)};"></div>`;
                          })
                          .join('')}
                      </div>

                      ${
                        acts.length === 0
                          ? `<div class="text-xs text-slate-400 dark:text-slate-500 pt-1">Empty hour</div>`
                          : `
                        <div class="space-y-1 pt-0.5">
                          ${visibleActs
                            .map((act) => {
                              const visual = resolveCategoryVisual(
                                state.categories,
                                act.categoryId,
                                act.categoryName,
                                act.color,
                              );
                              return `
                              <div class="flex items-center justify-between gap-1.5 text-xs">
                                <span class="inline-flex items-center gap-1.5 min-w-0 text-slate-800 dark:text-slate-200">
                                  <span class="w-2 h-2 rounded-xs shrink-0" style="background:${escapeHtml(visual.color)};"></span>
                                  <span class="truncate">${escapeHtml(act.description)}</span>
                                </span>
                                <span class="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400 shrink-0">${act.minutes}m</span>
                              </div>
                            `;
                            })
                            .join('')}
                          ${
                            extraCount > 0
                              ? `<div class="text-[11px] text-slate-500 dark:text-slate-400">+${extraCount} more</div>`
                              : ''
                          }
                        </div>
                      `
                      }
                    </div>
                  </button>
                `;
                })
                .join('')}
            </div>
          `
          }
        </section>
      </div>

      ${summarySidebar}
    </div>
  `;
}
