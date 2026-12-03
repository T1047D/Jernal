import { escapeHtml } from '../utils/date.js';

const COLOR_SWATCHES = [
  '#1D4ED8', '#0284C7', '#0D9488', '#059669',
  '#65A30D', '#CA8A04', '#D97706', '#EA580C',
  '#DC2626', '#E11D48', '#DB2777', '#9333EA',
  '#6D28D9', '#4F46E5', '#475569', '#111827',
];

export function renderCategoriesView(state) {
  const editingCategory = state.editingCategoryId
    ? state.categories.find((c) => c.id === state.editingCategoryId) || null
    : null;

  const activeColor = state.categoryDraftColor || editingCategory?.color || '#1D4ED8';

  return `
    <div class="hg-workspace">
      <!-- Category List -->
      <section class="hg-card p-4 sm:p-6 space-y-4">
        <div class="flex items-center justify-between gap-3">
          <div>
            <div class="text-xs text-slate-500 dark:text-slate-400 mb-0.5">Custom Categories · ${state.categories.length} total</div>
            <h1 class="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 m-0">Your Palette</h1>
          </div>
          <button type="button" data-action="nav" data-view="day" class="hg-btn hg-btn-secondary hg-btn-sm">
            Back to Day
          </button>
        </div>

        ${
          state.categories.length === 0
            ? `<div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 p-6 text-center text-sm text-slate-600 dark:text-slate-300">
                No categories yet. Create your first category using the form.
              </div>`
            : `
          <div class="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900/60">
            ${state.categories
              .map((cat) => {
                const isEditing = state.editingCategoryId === cat.id;
                const isConfirming = state.confirmDeleteCategoryId === cat.id;
                return `
                <div class="p-3.5 sm:p-4 flex items-center justify-between gap-3 ${isEditing ? 'bg-blue-50/40 dark:bg-blue-950/30' : ''}">
                  <div class="flex items-center gap-3 min-w-0">
                    <span class="w-6 h-6 rounded-lg shrink-0 border border-black/10 dark:border-white/15" style="background:${escapeHtml(cat.color)};"></span>
                    <div class="min-w-0">
                      <div class="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">${escapeHtml(cat.name)}</div>
                      <div class="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">${escapeHtml(cat.color)}</div>
                    </div>
                  </div>

                  <div class="flex items-center gap-1.5 shrink-0">
                    ${
                      isConfirming
                        ? `
                      <button type="button" data-action="confirm-delete-category" data-id="${escapeHtml(cat.id)}" class="hg-btn hg-btn-danger hg-btn-sm">
                        Delete
                      </button>
                      <button type="button" data-action="cancel-delete-category" class="hg-btn hg-btn-ghost hg-btn-sm">
                        Keep
                      </button>
                    `
                        : `
                      <button type="button" data-action="edit-category" data-id="${escapeHtml(cat.id)}" class="hg-btn hg-btn-secondary hg-btn-sm">
                        Edit
                      </button>
                      <button type="button" data-action="ask-delete-category" data-id="${escapeHtml(cat.id)}" class="hg-btn hg-btn-ghost hg-btn-sm text-red-600 dark:text-red-400">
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
        `
        }
      </section>

      <!-- Create / Edit Form -->
      <aside class="hg-card p-5 space-y-4 lg:sticky lg:top-20">
        <div class="flex items-center justify-between">
          <h2 class="font-display text-base font-bold text-slate-900 dark:text-slate-100 m-0">
            ${editingCategory ? 'Edit Category' : 'New Category'}
          </h2>
          ${
            editingCategory
              ? `<button type="button" data-action="cancel-edit-category" class="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 bg-transparent border-0 p-0 cursor-pointer">Cancel</button>`
              : ''
          }
        </div>

        <form id="category-form" class="space-y-4">
          <div>
            <label for="category-name" class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Category Name</label>
            <input
              id="category-name"
              name="name"
              type="text"
              required
              maxlength="40"
              class="hg-input"
              value="${escapeHtml(editingCategory?.name || '')}"
              placeholder="e.g., Deep Work, Reading, Piano"
            />
          </div>

          <div>
            <div class="flex items-center justify-between mb-2">
              <label for="category-color-picker" class="text-xs font-medium text-slate-700 dark:text-slate-300">Color</label>
              <span class="font-mono-tabular text-xs text-slate-500 dark:text-slate-400" id="category-color-hex">${escapeHtml(activeColor)}</span>
            </div>

            <div class="grid grid-cols-8 gap-2 mb-3">
              ${COLOR_SWATCHES.map((hex) => {
                const selected = hex.toUpperCase() === activeColor.toUpperCase();
                return `
                  <button
                    type="button"
                    data-action="pick-category-color"
                    data-color="${hex}"
                    class="w-full aspect-square rounded-lg border cursor-pointer transition-transform ${
                      selected ? 'scale-110 ring-2 ring-slate-900 dark:ring-slate-100 ring-offset-1 dark:ring-offset-slate-900 border-white' : 'border-black/10 dark:border-white/10 hover:scale-105'
                    }"
                    style="background:${hex};"
                    aria-label="Select color ${hex}"
                  ></button>
                `;
              }).join('')}
            </div>

            <div class="flex items-center gap-3">
              <input
                id="category-color-picker"
                name="color"
                type="color"
                value="${escapeHtml(activeColor)}"
                class="w-11 h-11 p-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer shrink-0"
                aria-label="Custom hex color picker"
              />
              <span class="text-xs text-slate-500 dark:text-slate-400">Pick any preset swatch or choose a custom color.</span>
            </div>
          </div>

          <button type="submit" class="hg-btn hg-btn-primary w-full">
            ${editingCategory ? 'Save Changes' : 'Create Category'}
          </button>
        </form>
      </aside>
    </div>
  `;
}
