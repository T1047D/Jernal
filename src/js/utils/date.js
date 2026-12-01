const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAY_INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export { MONTH_NAMES, MONTH_SHORT, WEEKDAY_SHORT, WEEKDAY_INITIALS };

export function pad2(n) {
  return String(n).padStart(2, '0');
}

export function toDateKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function toMonthKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

export function getTodayKey() {
  return toDateKey(new Date());
}

export function getCurrentMonthKey() {
  return toMonthKey(new Date());
}

export function parseDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function parseMonthKey(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return { year: y, monthIndex: m - 1 };
}

export function shiftDateKey(dateKey, deltaDays) {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return toDateKey(dt);
}

export function shiftMonthKey(monthKey, deltaMonths) {
  const { year, monthIndex } = parseMonthKey(monthKey);
  const dt = new Date(year, monthIndex + deltaMonths, 1);
  return toMonthKey(dt);
}

export function formatReadableDate(dateKey) {
  const dt = parseDateKey(dateKey);
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(dateKey) {
  const dt = parseDateKey(dateKey);
  return `${MONTH_SHORT[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}`;
}

export function formatMonthTitle(monthKey) {
  const { year, monthIndex } = parseMonthKey(monthKey);
  return `${MONTH_NAMES[monthIndex]} ${year}`;
}

export function getDaysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

/**
 * Returns Monday-first leading empty cells (0..6) for a given month.
 */
export function getLeadingEmptyDays(year, monthIndex) {
  const jsDay = new Date(year, monthIndex, 1).getDay(); // 0=Sun .. 6=Sat
  return (jsDay + 6) % 7; // 0=Mon .. 6=Sun
}

/**
 * Returns 7 consecutive dateKeys centered around dateKey (-3 to +3).
 */
export function getWeekStripDates(dateKey) {
  const result = [];
  for (let offset = -3; offset <= 3; offset += 1) {
    const key = shiftDateKey(dateKey, offset);
    const dt = parseDateKey(key);
    const monIdx = (dt.getDay() + 6) % 7;
    result.push({
      dateKey: key,
      dayNum: dt.getDate(),
      weekdayShort: WEEKDAY_SHORT[monIdx],
    });
  }
  return result;
}

export function formatHourLabel(hour) {
  return `${pad2(hour)}:00`;
}

export function formatDuration(totalMinutes) {
  const mins = Math.max(0, Math.round(Number(totalMinutes) || 0));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
