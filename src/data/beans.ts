import ethiopia from '../assets/photos/bag-ethiopia.jpg';
import espresso from '../assets/photos/bag-espresso.jpg';
import decaf from '../assets/photos/bag-decaf.jpg';

// ASSUMED roasts, notes and prices for the fictional brand.
export const roasts = [
  {
    id: 'ethiopia-yirgacheffe',
    name: 'Ethiopia Yirgacheffe',
    profile: 'Light roast · Washed',
    notes: 'Jasmine, bergamot, ripe peach',
    weight: '12 oz',
    price: 21,
    price2lb: 48,
    photo: ethiopia,
    alt: 'Kraft paper Kora Coffee bag of Ethiopia Yirgacheffe beans on a cafe counter',
    status: 'active',
  },
  {
    id: 'house-espresso',
    name: 'House Espresso Blend',
    profile: 'Medium-dark roast · Brazil & Guatemala',
    notes: 'Dark chocolate, cherry, almond',
    weight: '12 oz',
    price: 18,
    price2lb: 40,
    photo: espresso,
    alt: 'Dark brown Kora Coffee bag of House Espresso Blend beans on a cafe table',
    status: 'active',
  },
  {
    id: 'colombia-huila-decaf',
    name: 'Colombia Huila Decaf',
    profile: 'Medium roast · Sugarcane process',
    notes: 'Panela, red apple, cocoa nib',
    weight: '12 oz',
    price: 19,
    price2lb: 43,
    photo: decaf,
    alt: 'Black Kora Coffee bag of Colombia Huila Decaf beans on a cafe table',
    status: 'active',
  },
];

// Shop options (ASSUMED). Prices per bag in USD.
export const sizes = [
  { id: '12oz', label: '12 oz' },
  { id: '2lb', label: '2 lb' },
] as const;
export const grinds = ['Whole Bean', 'Espresso', 'Pour Over'] as const;
/**
 * Catering boxes, sold through the same cart (ASSUMED prices).
 * `status` mirrors the Stripe product: 'archived' renders as Sold Out.
 */
export const cateringItems = [
  {
    id: 'traveler-box',
    name: 'Traveler Coffee Box',
    desc: '96 oz, serves 12. Cups, lids, oat milk, cream and sugar included.',
    price: 42,
    status: 'active',
  },
  {
    id: 'pastry-platter',
    name: 'Pastry Platter',
    desc: '12 pieces from the morning bake. A gluten-free option is available.',
    price: 48,
    status: 'active',
  },
];

/** Catering boxes: made to order, delivered locally. */
export const shopNotice = '24h minimum notice required. Local delivery or in-cafe pickup. Paid securely via Stripe.';
/** Whole bean coffee: shipped by mail. */
export const beansNotice = 'Ships within 1–2 business days. Nationwide US shipping or free in-cafe pickup. Paid securely via Stripe.';

export const shop = {
  shippingFee: 6, // US shipping (beans) or local delivery (catering), flat rate
  freeShippingMin: 45, // orders at or above this ship/deliver free
  currency: 'USD',
};
