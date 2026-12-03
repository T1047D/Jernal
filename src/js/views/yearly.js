import {
  MONTH_NAMES,
  WEEKDAY_INITIALS,
  escapeHtml,
  formatDuration,
  getDaysInMonth,
  getLeadingEmptyDays,
  getTodayKey,
  pad2,
} from '../utils/date.js';
import { resolveCategoryVisual } from '../state.js';

export function renderYearlyView(state) {
  const year = Number(state.selectedYear);
  const currentYear = Number(getTodayKey().slice(0, 4));
  const todayKey = getTodayKey();

  const summaryByDate = new Map();
  const monthTotals = Array(12).fill(0);
  const categoryTotals = new Map();
  let totalYearMinutes = 0;

  for (const sum of state.yearSummaries) {
    summaryByDate.set(sum.dateKey, sum);
    const mins = Number(sum.totalMinutes) || 0;
    totalYearMinutes += mins;

    const mIdx = Number(sum.monthKey?.slice(5, 7)) - 1;
    if (mIdx >= 0 && mIdx <= 11) {
      monthTotals[mIdx] += mins;
    }

    const domVisual = resolveCategoryVisual(
      state.categories,
      sum.dominantCategoryId,
      '',
      sum.dominantColor,
    );
    const catKey = sum.dominantCategoryId || domVisual.color;
    const catEntry = categoryTotals.get(catKey) || {
      name: domVisual.name,
      color: domVisual.color,
      days: 0,
      minutes: 0,
    };
    catEntry.days += 1;
    catEntry.minutes += mins;
    categoryTotals.set(catKey, catEntry);
  }

  const activeDaysCount = summaryByDate.size;
  let peakMonthIdx = -1;
  let peakMinutes = 0;
  monthTotals.forEach((m, idx) => {
    if (m > peakMinutes) {
      peakMinutes = m;
      peakMonthIdx = idx;
    }
  });

  const topCategories = Array.from(categoryTotals.values()).sort((a, b) => b.days - a.days);

  const monthsHtml = MONTH_NAMES.map((monthName, monthIndex) => {
    const monthKey = `${year}-${pad2(monthIndex + 1)}`;
    const daysInMonth = getDaysInMonth(year, monthIndex);
    const leadingEmpty = getLeadingEmptyDays(year, monthIndex);
    const monthMins = monthTotals[monthIndex];

    const emptyCells = Array.from({ length: leadingEmpty }, () => `<div></div>`).join('');
    const dayCells = Array.from({ length: daysInMonth }, (_, dIdx) => {
      const dayNum = dIdx + 1;
      const dateKey = `${monthKey}-${pad2(dayNum)}`;
      const summary = summaryByDate.get(dateKey);
      const isToday = dateKey === todayKey;

      let style = '';
      let title = `${monthName} ${dayNum}, ${year}`;
      if (summary) {
        const domVisual = resolveCategoryVisual(
          state.categories,
          summary.dominantCategoryId,
          '',
          summary.dominantColor,
        );
        if (summary.secondaryColor || summary.secondaryCategoryId) {
          const secVisual = resolveCategoryVisual(
            state.categories,
            summary.secondaryCategoryId,
            '',
            summary.secondaryColor,
          );
          style = `background: linear-gradient(135deg, ${escapeHtml(domVisual.color)} 55%, ${escapeHtml(secVisual.color)} 55%);`;
        } else {
          style = `background: ${escapeHtml(domVisual.color)};`;
        }
        title = `${monthName} ${dayNum}, ${year} · ${formatDuration(summary.totalMinutes)}`;
      }

      return `
        <div
          class="hg-year-day-dot ${summary ? 'has-activity' : ''} ${isToday ? 'ring-1 ring-slate-900 dark:ring-slate-100' : ''}"
          style="${style}"
          title="${escapeHtml(title)}"
        >
          ${dayNum}
        </div>
      `;
    }).join('');

    return `
      <button
        type="button"
        data-action="open-month-from-year"
        data-month="${monthKey}"
        class="hg-year-month-card"
        aria-label="Open ${monthName} ${year}, ${formatDuration(monthMins)} logged"
      >
        <div class="flex items-center justify-between gap-2 mb-2.5">
          <span class="font-display text-sm font-bold text-slate-900 dark:text-slate-100">${monthName}</span>
          <span class="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
            ${monthMins > 0 ? formatDuration(monthMins) : '0m'}
          </span>
        </div>

        <div class="hg-year-days-grid mb-1" aria-hidden="true">
          ${WEEKDAY_INITIALS.map(
            (w) => `<div class="text-center text-[9px] font-medium text-slate-400 dark:text-slate-500">${w}</div>`,
          ).join('')}
        </div>

        <div class="hg-year-days-grid">
          ${emptyCells}
          ${dayCells}
        </div>
      </button>
    `;
  }).join('');

  return `
    <div class="hg-workspace">
      <div class="space-y-4">
        <!-- Year Navigation Header -->
        <section class="hg-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-0.5">
              <span>Yearly Overview</span>
              <span aria-hidden="true">·</span>
              <span class="font-mono-tabular">${activeDaysCount} active days</span>
            </div>
            <h1 class="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 m-0 tabular-nums">
              ${year}
            </h1>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              data-action="shift-year"
              data-delta="-1"
              class="hg-btn-icon"
              aria-label="Previous year"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>

            <button
              type="button"
              data-action="shift-year"
              data-delta="1"
              class="hg-btn-icon"
              aria-label="Next year"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>

            ${
              year !== currentYear
                ? `<button type="button" data-action="go-current-year" class="hg-btn hg-btn-secondary hg-btn-sm">This Year</button>`
                : ''
            }
          </div>
        </section>

        <!-- 12-Month Calendar Grid -->
        <section aria-label="12-month yearly calendar">
          ${
            state.loadingYear && state.yearSummaries.length === 0
              ? `<div class="hg-card p-8 text-center text-sm text-slate-500 dark:text-slate-400">Loading ${year} overview...</div>`
              : `<div class="hg-year-grid">${monthsHtml}</div>`
          }
        </section>
      </div>

      <!-- Yearly Summary Sidebar -->
      <aside class="hg-card p-5 space-y-5 lg:sticky lg:top-20">
        <div>
          <h2 class="font-display text-base font-bold text-slate-900 dark:text-slate-100 mb-1">Yearly Summary</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 m-0">${year} Activity Mosaic</p>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 p-3">
            <div class="text-xs text-slate-500 dark:text-slate-400 mb-1">Total Logged</div>
            <div class="font-mono-tabular text-xl font-bold text-slate-900 dark:text-slate-100">${formatDuration(totalYearMinutes)}</div>
          </div>
          <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 p-3">
            <div class="text-xs text-slate-500 dark:text-slate-400 mb-1">Active Days</div>
            <div class="font-mono-tabular text-xl font-bold text-slate-900 dark:text-slate-100">${activeDaysCount}</div>
          </div>
        </div>

        <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 p-3">
          <div class="text-xs text-slate-500 dark:text-slate-400 mb-1">Most Active Month</div>
          <div class="text-sm font-semibold text-slate-900 dark:text-slate-100">
            ${
              peakMonthIdx >= 0
                ? `${MONTH_NAMES[peakMonthIdx]} · <span class="font-mono-tabular">${formatDuration(peakMinutes)}</span>`
                : 'No entries yet'
            }
          </div>
        </div>

        <div class="border-t border-slate-100 dark:border-slate-800 pt-4">
          <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Primary Day Colors</h3>
          ${
            topCategories.length === 0
              ? `<p class="text-sm text-slate-500 dark:text-slate-400 m-0">Tap any month to start filling ${year} with color.</p>`
              : `
            <ul class="space-y-2 m-0 p-0 list-none">
              ${topCategories
                .map(
                  (c) => `
                  <li class="flex items-center justify-between text-sm">
                    <span class="inline-flex items-center gap-2 text-slate-800 dark:text-slate-200 font-medium min-w-0 truncate">
                      <span class="w-2.5 h-2.5 rounded-xs shrink-0" style="background:${escapeHtml(c.color)};"></span>
                      <span class="truncate">${escapeHtml(c.name)}</span>
                    </span>
                    <span class="font-mono-tabular text-xs text-slate-600 dark:text-slate-400 shrink-0 ml-2">
                      ${c.days} ${c.days === 1 ? 'day' : 'days'}
                    </span>
                  </li>
                `,
                )
                .join('')}
            </ul>
          `
          }
        </div>
      </aside>
    </div>
  `;
}
