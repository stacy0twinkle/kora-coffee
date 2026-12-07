// Advance orders need 24 hours' notice. The earliest pickup/delivery day is
// the Portland calendar day of "now + 24h"; if that moment falls after the
// café closes (6 PM), the earliest day moves to the next day.
export const TZ = 'America/Los_Angeles';
export const NOTICE_HOURS = 24;
export const CLOSE_HOUR = 18;

const ymd = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
const hourIn = (d: Date) =>
  Number(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', hourCycle: 'h23' }).format(d));

/** Earliest pickup/delivery day as a Date at noon UTC of that calendar day. */
export function earliestDay(now = new Date()): Date {
  const ready = new Date(now.getTime() + NOTICE_HOURS * 36e5);
  const [y, m, d] = ymd(ready).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + (hourIn(ready) >= CLOSE_HOUR ? 1 : 0), 12));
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
