// Order cut-off: orders placed before 3 PM Portland time are ready (or
// delivered) the next morning; later orders roll over one more day.
export const TZ = 'America/Los_Angeles';
export const CUTOFF_HOUR = 15;

const ymd = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
const hourIn = (d: Date) =>
  Number(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', hourCycle: 'h23' }).format(d));

/** Earliest pickup/delivery day as a Date at noon UTC of that calendar day. */
export function earliestDay(now = new Date()): Date {
  const [y, m, d] = ymd(now).split('-').map(Number);
  const days = hourIn(now) < CUTOFF_HOUR ? 1 : 2;
  return new Date(Date.UTC(y, m - 1, d + days, 12));
}

/** yyyy-mm-dd for a Date built by earliestDay (calendar date, no shifting). */
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);

export const longDay = (d: Date) =>
  d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' });

/**
 * Locks a date input to the earliest orderable day: sets min/max, fills in
 * the earliest day by default and, because the iOS date picker ignores
 * `min`, moves any earlier choice forward to the earliest day.
 */
export function lockDateInput(input: HTMLInputElement, daysAhead = 30) {
  const first = earliestDay();
  input.min = isoDay(first);
  input.max = isoDay(new Date(first.getTime() + daysAhead * 864e5));
  input.defaultValue = input.min; // survives form.reset()
  if (!input.value || input.value < input.min) input.value = input.min;
  const clamp = () => {
    if (input.value && input.value < input.min) {
      input.value = input.min;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };
  input.addEventListener('change', clamp);
  input.addEventListener('blur', clamp);
}
