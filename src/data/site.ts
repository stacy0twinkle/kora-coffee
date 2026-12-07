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
  // Daily café pickup runs through the POS provider (Toast, Square or Clover).
  // Leave empty to show the demo explainer modal instead.
  posOrderUrl: '',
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
    catering: '',
    /**
     * Stock check, e.g. a Cloudflare Pages Function that lists Stripe products.
     * Must return JSON: { "soldOut": ["product-id", ...] }. Products that are
     * archived in Stripe, or whose checkout session fails, show as Sold Out.
     */
    stock: '',
  },
} as const;

export type Page = 'home' | 'shop' | 'catering' | 'other';
export const nav: { label: string; href: string; page: Page }[] = [
  { label: 'Menu', href: '/#menu', page: 'home' },
  { label: 'Coffee Beans', href: '/shop', page: 'shop' },
  { label: 'Catering', href: '/catering', page: 'catering' },
  { label: 'Visit', href: '/#visit', page: 'other' },
];
