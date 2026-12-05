/**
 * Central business facts. Everything marked ASSUMED is placeholder data
 * for the fictional brand and should be confirmed before launch.
 */
export const site = {
  name: 'Kora Coffee',
  tagline: 'Small-batch roastery and café in the Pearl District, Portland.',
  address: {
    street: '418 NW 11th Ave',
    city: 'Portland',
    region: 'OR',
    district: 'Pearl District',
  },
  // ASSUMED: open daily 7 AM – 6 PM (Pacific time).
  hours: { open: 7, close: 18, label: '7 AM – 6 PM', days: 'Every day' },
  timeZone: 'America/Los_Angeles',
  email: 'hello@kora-coffee.example',
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=418+NW+11th+Ave+Portland+OR',
  // Point this at an online-ordering provider when one exists.
  orderUrl: '/#reserve',
  social: [
    // ASSUMED handles: replace with the real profiles.
    { label: 'Instagram', href: 'https://www.instagram.com/' },
    { label: 'TikTok', href: 'https://www.tiktok.com/' },
    { label: 'Google reviews', href: 'https://www.google.com/maps/search/?api=1&query=418+NW+11th+Ave+Portland+OR' },
  ],
  /**
   * Form webhooks. Leave empty to run in demo mode (instant local confirmation).
   * Set to a Google Apps Script web-app URL, Zapier/Make hook, or a
   * Cloudflare Pages Function. Each receives a JSON POST:
   * { form, submittedAt, ...fields }
   */
  endpoints: {
    pickup: '',
    catering: '',
  },
} as const;

export const nav = [
  { label: 'Menu', href: '/#menu' },
  { label: 'Beans & Pickup', href: '/#beans' },
  { label: 'Catering', href: '/#catering' },
  { label: 'Visit', href: '/#visit' },
];
