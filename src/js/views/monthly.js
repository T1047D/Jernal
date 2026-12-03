import {
  WEEKDAY_SHORT,
  escapeHtml,
  formatDuration,
  formatMonthTitle,
  getCurrentMonthKey,
  getDaysInMonth,
  getLeadingEmptyDays,
  getTodayKey,
  pad2,
  parseMonthKey,
} from '../utils/date.js';
import { resolveCategoryVisual } from '../state.js';

function buildHourSegmentStyle(hourActivities, categories) {
  if (!hourActivities || hourActivities.length === 0) {
    return 'background: var(--bg-subtle);';
  }
  if (hourActivities.length === 1) {
    const act = hourActivities[0];
    const visual = resolveCategoryVisual(categories, act.categoryId, act.categoryName, act.color);
    return `background: ${escapeHtml(visual.color)};`;
  }

  const total = hourActivities.reduce((s, a) => s + (Number(a.minutes) || 0), 0) || 1;
  let cursor = 0;
  const stops = [];
  for (const act of hourActivities) {
    const visual = resolveCategoryVisual(categories, act.categoryId, act.categoryName, act.color);
    const start = (cursor / total) * 100;
    cursor += Number(act.minutes) || 0;
    const end = (cursor / total) * 100;
    const safeColor = escapeHtml(visual.color);
    stops.push(`${safeColor} ${start.toFixed(1)}%`, `${safeColor} ${end.toFixed(1)}%`);
  }
  return `background: linear-gradient(90deg, ${stops.join(', ')});`;
}

export function renderMonthlyView(state) {
  const monthKey = state.selectedMonthKey;
  const currentMonthKey = getCurrentMonthKey();
  const todayKey = getTodayKey();
  const { year, monthIndex } = parseMonthKey(monthKey);
  const daysInMonth = getDaysInMonth(year, monthIndex);
  const leadingEmpty = getLeadingEmptyDays(year, monthIndex);

  // Group activities by dateKey -> hour (0..23)
  const byDate = new Map();
  const byCategory = new Map();
  let totalMonthMinutes = 0;

  for (const act of state.monthActivities) {
    const mins = Number(act.minutes) || 0;
    totalMonthMinutes += mins;

    if (!byDate.has(act.dateKey)) {
      byDate.set(act.dateKey, {
        totalMinutes: 0,
        hours: Array.from({ length: 24 }, () => []),
      });
    }
    const dayEntry = byDate.get(act.dateKey);
    dayEntry.totalMinutes += mins;
    const h = Number(act.hour);
    if (h >= 0 && h <= 23) {
      dayEntry.hours[h].push(act);
    }

    const visual = resolveCategoryVisual(state.categories, act.categoryId, act.categoryName, act.color);
    const catStat = byCategory.get(act.categoryId) || {
      categoryId: act.categoryId,
      name: visual.name,
      color: visual.color,
      minutes: 0,
    };
    catStat.minutes += mins;
    byCategory.set(act.categoryId, catStat);
  }

  const activeDaysCount = byDate.size;
  const avgPerActiveDay = activeDaysCount > 0 ? Math.round(totalMonthMinutes / activeDaysCount) : 0;
  const categoryStats = Array.from(byCategory.values()).sort((a, b) => b.minutes - a.minutes);

  const emptyPrefixCells = Array.from({ length: leadingEmpty }, () => `<div aria-hidden="true"></div>`).join('');

  const dayCells = Array.from({ length: daysInMonth }, (_, idx) => {
    const dayNum = idx + 1;
    const dateKey = `${monthKey}-${pad2(dayNum)}`;
    const dayData = byDate.get(dateKey);
    const totalDayMins = dayData ? dayData.totalMinutes : 0;
    const isToday = dateKey === todayKey;

    const segmentsHtml = Array.from({ length: 24 }, (_, hour) => {
      const hourActs = dayData ? dayData.hours[hour] : [];
      const style = buildHourSegmentStyle(hourActs, state.categories);
      return `<span class="hg-24-seg" style="${style}"></span>`;
    }).join('');

    return `
      <button
        type="button"
        data-action="open-day-from-month"
        data-date="${dateKey}"
        class="hg-month-cell ${isToday ? 'is-today' : ''}"
        aria-label="${escapeHtml(formatMonthTitle(monthKey))} ${dayNum}, ${formatDuration(totalDayMins)} logged"
      >
        <div class="flex items-center justify-between gap-1 w-full mb-1.5">
          <span class="font-mono-tabular text-xs font-bold ${isToday ? 'text-blue-700 dark:text-blue-400' : 'text-slate-900 dark:text-slate-100'}">${dayNum}</span>
          ${
            totalDayMins > 0
              ? `<span class="font-mono-tabular text-[10px] text-slate-500 dark:text-slate-400 hidden sm:inline">${formatDuration(totalDayMins)}</span>`
              : ''
          }
        </div>
        <div class="hg-24-segments" aria-hidden="true">
          ${segmentsHtml}
        </div>
      </button>
    `;
  }).join('');

  return `
    <div class="hg-workspace">
      <div class="space-y-4">
        <!-- Month Header -->
        <section class="hg-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-0.5">
              <span>Monthly Overview</span>
              <span aria-hidden="true">·</span>
              <span class="font-mono-tabular">${activeDaysCount} active days</span>
            </div>
            <h1 class="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 m-0">
              ${escapeHtml(formatMonthTitle(monthKey))}
            </h1>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              data-action="shift-month"
              data-delta="-1"
              class="hg-btn-icon"
              aria-label="Previous month"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>

            <button
              type="button"
              data-action="nav"
              data-view="year"
              class="hg-btn hg-btn-secondary hg-btn-sm font-mono-tabular"
              title="Open Yearly Overview"
            >
              ${year}
            </button>

            <button
              type="button"
              data-action="shift-month"
              data-delta="1"
              class="hg-btn-icon"
              aria-label="Next month"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>

            ${
              monthKey !== currentMonthKey
                ? `<button type="button" data-action="go-current-month" class="hg-btn hg-btn-secondary hg-btn-sm">This Month</button>`
                : ''
            }
          </div>
        </section>

        <!-- Calendar Grid with 24 segments per day -->
        <section class="hg-card p-3 sm:p-5">
          <div class="hg-month-grid mb-2" aria-hidden="true">
            ${WEEKDAY_SHORT.map(
              (day) => `<div class="text-center text-xs font-medium text-slate-500 dark:text-slate-400 py-1">${day}</div>`,
            ).join('')}
          </div>

          ${
            state.loadingMonth && state.monthActivities.length === 0
              ? `<div class="py-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading monthly calendar...</div>`
              : `
            <div class="hg-month-grid">
              ${emptyPrefixCells}
              ${dayCells}
            </div>
          `
          }

          <p class="mt-3 mb-0 text-xs text-slate-500 dark:text-slate-400">
            Each day tile displays 24 hourly segments (00:00 top-left to 23:00 bottom-right). Tap any day to open its Daily View.
          </p>
        </section>
      </div>

      <!-- Monthly Summary Sidebar -->
      <aside class="hg-card p-5 space-y-5 lg:sticky lg:top-20">
        <div>
          <h2 class="font-display text-base font-bold text-slate-900 dark:text-slate-100 mb-1">Monthly Summary</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 m-0">${escapeHtml(formatMonthTitle(monthKey))}</p>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 p-3">
            <div class="text-xs text-slate-500 dark:text-slate-400 mb-1">Total Logged</div>
            <div class="font-mono-tabular text-xl font-bold text-slate-900 dark:text-slate-100">${formatDuration(totalMonthMinutes)}</div>
          </div>
          <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 p-3">
            <div class="text-xs text-slate-500 dark:text-slate-400 mb-1">Avg / Active Day</div>
            <div class="font-mono-tabular text-xl font-bold text-slate-900 dark:text-slate-100">${formatDuration(avgPerActiveDay)}</div>
          </div>
        </div>

        <div class="border-t border-slate-100 dark:border-slate-800 pt-4">
          <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Category Totals</h3>
          ${
            categoryStats.length === 0
              ? `<p class="text-sm text-slate-500 dark:text-slate-400 m-0">No activities logged in ${escapeHtml(formatMonthTitle(monthKey))} yet.</p>`
              : `
            <ul class="space-y-2.5 m-0 p-0 list-none">
              ${categoryStats
                .map((cat) => {
                  const share = totalMonthMinutes > 0 ? Math.round((cat.minutes / totalMonthMinutes) * 100) : 0;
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
    </div>
  `;
}
