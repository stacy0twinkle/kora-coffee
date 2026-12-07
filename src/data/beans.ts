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
  },
];

// Shop options (ASSUMED). Prices per bag in USD.
export const sizes = [
  { id: '12oz', label: '12 oz' },
  { id: '2lb', label: '2 lb' },
] as const;
export const grinds = ['Whole Bean', 'Espresso', 'Pour Over'] as const;
export const shop = {
  shippingFee: 6, // US Standard Shipping, flat rate
  freeShippingMin: 45, // orders at or above this ship free
  currency: 'USD',
};
