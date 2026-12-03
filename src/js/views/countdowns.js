import { escapeHtml, formatShortDate, getTodayKey, pad2 } from '../utils/date.js';

const COUNTDOWN_COLORS = [
  '#1D4ED8', '#0284C7', '#059669', '#D97706',
  '#EA580C', '#E11D48', '#9333EA', '#475569',
];

export function computeCountdownParts(targetDate, targetTime, nowMs = Date.now()) {
  const [y, m, d] = String(targetDate || '2026-12-31').split('-').map(Number);
  const [hh, mm] = String(targetTime || '09:00').split(':').map(Number);
  const targetMs = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0).getTime();
  const diffMs = targetMs - nowMs;
  const isPast = diffMs <= 0;
  const absSec = Math.floor(Math.abs(diffMs) / 1000);

  const days = Math.floor(absSec / 86400);
  const hours = Math.floor((absSec % 86400) / 3600);
  const minutes = Math.floor((absSec % 3600) / 60);
  const seconds = absSec % 60;

  return { targetMs, diffMs, isPast, days, hours, minutes, seconds };
}

export function refreshCountdownDomNodes() {
  const nodes = document.querySelectorAll('[data-countdown-target]');
  if (!nodes.length) return;
  const nowMs = Date.now();
  nodes.forEach((card) => {
    const dt = card.dataset.countdownTarget;
    const tm = card.dataset.countdownTime;
    const parts = computeCountdownParts(dt, tm, nowMs);

    const statusEl = card.querySelector('[data-cd-status]');
    const dEl = card.querySelector('[data-cd-days]');
    const hEl = card.querySelector('[data-cd-hours]');
    const mEl = card.querySelector('[data-cd-minutes]');
    const sEl = card.querySelector('[data-cd-seconds]');

    if (statusEl) {
      statusEl.textContent = parts.isPast ? 'Completed / Elapsed' : 'Upcoming';
    }
    if (dEl) dEl.textContent = String(parts.days);
    if (hEl) hEl.textContent = pad2(parts.hours);
    if (mEl) mEl.textContent = pad2(parts.minutes);
    if (sEl) sEl.textContent = pad2(parts.seconds);
  });
}

export function renderCountdownsView(state) {
  const nowMs = Date.now();
  const todayKey = getTodayKey();

  const sorted = [...state.countdowns].sort((a, b) => {
    const pa = computeCountdownParts(a.targetDate, a.targetTime, nowMs);
    const pb = computeCountdownParts(b.targetDate, b.targetTime, nowMs);
    if (!pa.isPast && pb.isPast) return -1;
    if (pa.isPast && !pb.isPast) return 1;
    if (!pa.isPast && !pb.isPast) return pa.targetMs - pb.targetMs;
    return pb.targetMs - pa.targetMs;
  });

  const upcomingCount = sorted.filter(
    (c) => !computeCountdownParts(c.targetDate, c.targetTime, nowMs).isPast,
  ).length;
  const pastCount = sorted.length - upcomingCount;

  const editing = state.editingCountdownId
    ? state.countdowns.find((c) => c.id === state.editingCountdownId) || null
    : null;

  const activeColor = state.countdownDraftColor || editing?.color || '#1D4ED8';
  const defaultDate = editing?.targetDate || todayKey;
  const defaultTime = editing?.targetTime || '09:00';

  return `
    <div class="hg-workspace">
      <div class="space-y-4">
        <!-- Header -->
        <section class="hg-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-0.5">
              <span>Event Countdowns</span>
              <span aria-hidden="true">·</span>
              <span class="font-mono-tabular">${upcomingCount} upcoming</span>
              ${pastCount > 0 ? `<span aria-hidden="true">·</span><span class="font-mono-tabular">${pastCount} elapsed</span>` : ''}
            </div>
            <h1 class="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 m-0">
              Upcoming Milestones
            </h1>
          </div>
        </section>

        <!-- Countdown Cards -->
        ${
          state.loadingCountdowns && state.countdowns.length === 0
            ? `<div class="hg-card p-8 text-center text-sm text-slate-500 dark:text-slate-400">Loading event countdowns...</div>`
            : sorted.length === 0
              ? `
            <div class="hg-card p-8 text-center space-y-2">
              <h2 class="font-display text-base font-bold text-slate-900 dark:text-slate-100 m-0">No events scheduled</h2>
              <p class="text-sm text-slate-500 dark:text-slate-400 m-0">
                Add a deadline, trip, exam, or personal milestone to watch the live countdown tick down.
              </p>
            </div>
          `
              : `
            <div class="hg-countdown-grid">
              ${sorted
                .map((evt) => {
                  const parts = computeCountdownParts(evt.targetDate, evt.targetTime, nowMs);
                  const isEditing = state.editingCountdownId === evt.id;
                  const isConfirming = state.confirmDeleteCountdownId === evt.id;

                  return `
                  <article
                    class="hg-card p-4 sm:p-5 flex flex-col justify-between gap-4 ${isEditing ? 'ring-2 ring-blue-500/60' : ''}"
                    data-countdown-target="${escapeHtml(evt.targetDate)}"
                    data-countdown-time="${escapeHtml(evt.targetTime)}"
                  >
                    <div class="space-y-2">
                      <div class="flex items-start justify-between gap-3">
                        <div class="min-w-0">
                          <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
                            <span class="w-2.5 h-2.5 rounded-xs shrink-0" style="background:${escapeHtml(evt.color)};"></span>
                            <span data-cd-status>${parts.isPast ? 'Completed / Elapsed' : 'Upcoming'}</span>
                            <span aria-hidden="true">·</span>
                            <span class="font-mono-tabular">${escapeHtml(formatShortDate(evt.targetDate))} ${escapeHtml(evt.targetTime)}</span>
                          </div>
                          <h2 class="font-display text-lg font-bold text-slate-900 dark:text-slate-100 m-0 break-words">
                            ${escapeHtml(evt.title)}
                          </h2>
                        </div>
                      </div>

                      ${
                        evt.note
                          ? `<p class="text-xs text-slate-600 dark:text-slate-300 m-0">${escapeHtml(evt.note)}</p>`
                          : ''
                      }
                    </div>

                    <div class="space-y-3">
                      <div class="hg-countdown-units" aria-label="Live countdown timer">
                        <div class="hg-countdown-unit">
                          <div class="font-mono-tabular text-xl font-bold text-slate-900 dark:text-slate-100" data-cd-days>${parts.days}</div>
                          <div class="text-[11px] text-slate-500 dark:text-slate-400">Days</div>
                        </div>
                        <div class="hg-countdown-unit">
                          <div class="font-mono-tabular text-xl font-bold text-slate-900 dark:text-slate-100" data-cd-hours>${pad2(parts.hours)}</div>
                          <div class="text-[11px] text-slate-500 dark:text-slate-400">Hours</div>
                        </div>
                        <div class="hg-countdown-unit">
                          <div class="font-mono-tabular text-xl font-bold text-slate-900 dark:text-slate-100" data-cd-minutes>${pad2(parts.minutes)}</div>
                          <div class="text-[11px] text-slate-500 dark:text-slate-400">Mins</div>
                        </div>
                        <div class="hg-countdown-unit">
                          <div class="font-mono-tabular text-xl font-bold text-slate-900 dark:text-slate-100" data-cd-seconds>${pad2(parts.seconds)}</div>
                          <div class="text-[11px] text-slate-500 dark:text-slate-400">Secs</div>
                        </div>
                      </div>

                      <div class="flex items-center justify-end gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                        ${
                          isConfirming
                            ? `
                          <button type="button" data-action="confirm-delete-countdown" data-id="${escapeHtml(evt.id)}" class="hg-btn hg-btn-danger hg-btn-sm">
                            Delete
                          </button>
                          <button type="button" data-action="cancel-delete-countdown" class="hg-btn hg-btn-ghost hg-btn-sm">
                            Keep
                          </button>
                        `
                            : `
                          <button type="button" data-action="edit-countdown" data-id="${escapeHtml(evt.id)}" class="hg-btn hg-btn-secondary hg-btn-sm">
                            Edit
                          </button>
                          <button type="button" data-action="ask-delete-countdown" data-id="${escapeHtml(evt.id)}" class="hg-btn hg-btn-ghost hg-btn-sm text-red-600 dark:text-red-400">
                            Delete
                          </button>
                        `
                        }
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

      <!-- Create / Edit Event Countdown Form -->
      <aside class="hg-card p-5 space-y-4 lg:sticky lg:top-20">
        <div class="flex items-center justify-between">
          <h2 class="font-display text-base font-bold text-slate-900 dark:text-slate-100 m-0">
            ${editing ? 'Edit Event' : 'New Countdown'}
          </h2>
          ${
            editing
              ? `<button type="button" data-action="cancel-edit-countdown" class="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 bg-transparent border-0 p-0 cursor-pointer">Cancel</button>`
              : ''
          }
        </div>

        <form id="countdown-form" class="space-y-4">
          <div>
            <label for="countdown-title" class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Event Title</label>
            <input
              id="countdown-title"
              name="title"
              type="text"
              required
              maxlength="80"
              class="hg-input"
              value="${escapeHtml(editing?.title || '')}"
              placeholder="e.g., Product Launch, Marathon, Trip"
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="countdown-date" class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Date</label>
              <input
                id="countdown-date"
                name="targetDate"
                type="date"
                required
                value="${escapeHtml(defaultDate)}"
                class="hg-input font-mono-tabular text-sm"
              />
            </div>
            <div>
              <label for="countdown-time" class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Time</label>
              <input
                id="countdown-time"
                name="targetTime"
                type="time"
                required
                value="${escapeHtml(defaultTime)}"
                class="hg-input font-mono-tabular text-sm"
              />
            </div>
          </div>

          <div>
            <label for="countdown-note" class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Note (optional)</label>
            <input
              id="countdown-note"
              name="note"
              type="text"
              maxlength="160"
              class="hg-input"
              value="${escapeHtml(editing?.note || '')}"
              placeholder="Short reminder or location"
            />
          </div>

          <div>
            <div class="flex items-center justify-between mb-2">
              <label for="countdown-color-picker" class="text-xs font-medium text-slate-700 dark:text-slate-300">Accent Color</label>
              <span class="font-mono-tabular text-xs text-slate-500 dark:text-slate-400" id="countdown-color-hex">${escapeHtml(activeColor)}</span>
            </div>

            <div class="grid grid-cols-8 gap-2 mb-3">
              ${COUNTDOWN_COLORS.map((hex) => {
                const selected = hex.toUpperCase() === activeColor.toUpperCase();
                return `
                  <button
                    type="button"
                    data-action="pick-countdown-color"
                    data-color="${hex}"
                    class="w-full aspect-square rounded-lg border cursor-pointer transition-transform ${
                      selected ? 'scale-110 ring-2 ring-slate-900 dark:ring-slate-100 ring-offset-1 dark:ring-offset-slate-900 border-white' : 'border-black/10 dark:border-white/10 hover:scale-105'
                    }"
                    style="background:${hex};"
                    aria-label="Select event color ${hex}"
                  ></button>
                `;
              }).join('')}
            </div>

            <div class="flex items-center gap-3">
              <input
                id="countdown-color-picker"
                name="color"
                type="color"
                value="${escapeHtml(activeColor)}"
                class="w-11 h-11 p-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer shrink-0"
                aria-label="Custom event color"
              />
              <span class="text-xs text-slate-500 dark:text-slate-400">Pick a color to identify this milestone.</span>
            </div>
          </div>

          <button type="submit" class="hg-btn hg-btn-primary w-full">
            ${editing ? 'Save Changes' : 'Add Countdown'}
          </button>
        </form>
      </aside>
    </div>
  `;
}
