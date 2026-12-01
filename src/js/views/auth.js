import { escapeHtml } from '../utils/date.js';

export function renderAuthView(state) {
  const mode = state.authMode;
  const busy = state.authBusy;
  const err = state.authError;
  const notice = state.authNotice;

  const isOpNotAllowed =
    err.includes('operation-not-allowed') || err.includes('Email/Password provider');

  const sampleHours = [
    { h: '07', color: '#059669', w: '75%' },
    { h: '08', color: '#475569', w: '50%' },
    { h: '09', color: '#1D4ED8', w: '100%' },
    { h: '10', color: '#1D4ED8', w: '100%' },
    { h: '11', color: '#D97706', w: '65%' },
    { h: '12', color: '#0284C7', w: '80%' },
    { h: '13', color: '#1D4ED8', w: '90%' },
    { h: '14', color: '#E11D48', w: '55%' },
  ];

  return `
    <div class="min-h-dvh flex items-center justify-center p-4 sm:p-8" style="background: var(--bg-canvas);">
      <div class="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 items-stretch">
        <!-- Editorial Brand & Visual Preview Panel -->
        <div class="hg-card p-6 sm:p-8 flex flex-col justify-between bg-white">
          <div>
            <div class="flex items-center gap-3 mb-6">
              <div class="w-10 h-10 rounded-xl bg-gray-900 text-white flex items-center justify-center shrink-0">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M5 4h14M5 20h14M7 4c0 5 5 6.5 5 8s-5 3-5 8M17 4c0 5-5 6.5-5 8s5 3 5 8" />
                </svg>
              </div>
              <span class="font-display text-xl font-bold tracking-tight text-gray-900">Hourglass</span>
            </div>

            <h1 class="font-display text-3xl sm:text-4xl font-bold tracking-tight text-gray-900 mb-3">
              See every hour of your life in color.
            </h1>
            <p class="text-sm sm:text-base text-gray-600 leading-relaxed mb-8">
              A quiet, mobile-first visual journal. Log activities minute by minute across 24 daily boxes, then watch your months and year form a living mosaic.
            </p>
          </div>

          <!-- Crafted 24-Hour Preview Graphic -->
          <div class="rounded-xl border border-gray-200/80 bg-gray-50/70 p-4">
            <div class="flex items-center justify-between text-xs text-gray-500 mb-3">
              <span class="font-medium text-gray-700">24-Hour Rhythm Preview</span>
              <span class="font-mono-tabular">60m cap / hr</span>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              ${sampleHours
                .map(
                  (item) => `
                  <div class="rounded-lg bg-white border border-gray-200/80 p-2">
                    <div class="flex items-center justify-between text-[11px] font-mono-tabular text-gray-500 mb-1.5">
                      <span>${item.h}:00</span>
                    </div>
                    <div class="w-full h-1.5 rounded bg-gray-100 overflow-hidden">
                      <div class="h-full rounded" style="width:${item.w};background:${item.color};"></div>
                    </div>
                  </div>
                `,
                )
                .join('')}
            </div>
            <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
              <span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-xs bg-[#1D4ED8]"></span>Deep Work</span>
              <span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-xs bg-[#059669]"></span>Movement</span>
              <span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-xs bg-[#D97706]"></span>Creative</span>
              <span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-xs bg-[#0284C7]"></span>Rest</span>
            </div>
          </div>
        </div>

        <!-- Authentication Card -->
        <div class="hg-card p-6 sm:p-8 flex flex-col justify-center bg-white">
          <div class="flex items-center gap-1 p-1 rounded-xl bg-gray-100 mb-6" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              data-action="auth-mode"
              data-mode="signin"
              class="flex-1 min-h-[40px] rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'signin' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-600 hover:text-gray-900'
              }"
            >
              Sign In
            </button>
            <button
              type="button"
              data-action="auth-mode"
              data-mode="signup"
              class="flex-1 min-h-[40px] rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'signup' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-600 hover:text-gray-900'
              }"
            >
              Create Account
            </button>
          </div>

          ${
            err
              ? `
            <div class="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
              <p class="font-medium m-0">${escapeHtml(err)}</p>
              ${
                isOpNotAllowed
                  ? `<p class="mt-1.5 mb-0 text-xs text-red-700">
                      Enable <strong>Email/Password</strong> under Firebase Console → Authentication → Sign-in method, or use Google Sign-In below.
                    </p>`
                  : ''
              }
            </div>
          `
              : ''
          }

          ${
            notice
              ? `
            <div class="mb-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900" role="status">
              ${escapeHtml(notice)}
            </div>
          `
              : ''
          }

          ${
            mode === 'reset'
              ? `
            <form id="auth-reset-form" class="space-y-4">
              <div>
                <h2 class="font-display text-xl font-bold text-gray-900 mb-1">Reset Password</h2>
                <p class="text-sm text-gray-600 m-0">Enter your email address and we will send a password reset link.</p>
              </div>
              <div>
                <label for="auth-reset-email" class="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
                <input id="auth-reset-email" name="email" type="email" required autocomplete="email" class="hg-input" placeholder="you@example.com" />
              </div>
              <button type="submit" class="hg-btn hg-btn-primary w-full" ${busy ? 'disabled' : ''}>
                ${busy ? 'Sending...' : 'Send Reset Link'}
              </button>
              <button type="button" data-action="auth-mode" data-mode="signin" class="hg-btn hg-btn-ghost w-full">
                Back to Sign In
              </button>
            </form>
          `
              : `
            <form id="auth-form" class="space-y-4">
              ${
                mode === 'signup'
                  ? `
                <div>
                  <label for="auth-name" class="block text-sm font-medium text-gray-700 mb-1.5">Name</label>
                  <input id="auth-name" name="displayName" type="text" required maxlength="80" autocomplete="name" class="hg-input" placeholder="Your name" />
                </div>
              `
                  : ''
              }
              <div>
                <label for="auth-email" class="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
                <input id="auth-email" name="email" type="email" required autocomplete="email" class="hg-input" placeholder="you@example.com" />
              </div>
              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <label for="auth-password" class="block text-sm font-medium text-gray-700">Password</label>
                  ${
                    mode === 'signin'
                      ? `<button type="button" data-action="auth-mode" data-mode="reset" class="text-xs font-medium text-blue-700 hover:underline bg-transparent border-0 p-0 cursor-pointer">Forgot password?</button>`
                      : ''
                  }
                </div>
                <input
                  id="auth-password"
                  name="password"
                  type="password"
                  required
                  minlength="6"
                  autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}"
                  class="hg-input"
                  placeholder="${mode === 'signup' ? 'At least 6 characters' : 'Enter password'}"
                />
              </div>

              <button type="submit" class="hg-btn hg-btn-primary w-full" ${busy ? 'disabled' : ''}>
                ${
                  busy
                    ? mode === 'signup'
                      ? 'Creating account...'
                      : 'Signing in...'
                    : mode === 'signup'
                      ? 'Create Account'
                      : 'Sign In'
                }
              </button>
            </form>

            <div class="relative my-5">
              <div class="absolute inset-0 flex items-center" aria-hidden="true">
                <div class="w-full border-t border-gray-200"></div>
              </div>
              <div class="relative flex justify-center text-xs">
                <span class="bg-white px-3 text-gray-500">or</span>
              </div>
            </div>

            <button
              type="button"
              data-action="google-signin"
              class="hg-btn hg-btn-secondary w-full"
              ${busy ? 'disabled' : ''}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"/>
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"/>
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"/>
              </svg>
              <span>Continue with Google</span>
            </button>
          `
          }
        </div>
      </div>
    </div>
  `;
}
