export type Tag = 'GF' | 'V' | 'Oat Available';

export interface MenuItem {
  name: string;
  desc: string;
  price: number;
  tags?: Tag[];
}

export interface MenuCategory {
  id: string;
  label: string;
  items: MenuItem[];
}

// ASSUMED prices and items for the fictional brand.
export const menu: MenuCategory[] = [
  {
    id: 'espresso',
    label: 'Espresso Bar',
    items: [
      { name: 'Espresso', desc: 'Double shot of the House Espresso Blend.', price: 3.5, tags: ['GF', 'V'] },
      { name: 'Americano', desc: 'Double shot over hot water, 12 oz.', price: 3.75, tags: ['GF', 'V'] },
      { name: 'Cortado', desc: 'Equal parts espresso and steamed milk, 4.5 oz.', price: 4.25, tags: ['GF', 'Oat Available'] },
      { name: 'Cappuccino', desc: 'Double shot with dense microfoam, 6 oz.', price: 4.75, tags: ['GF', 'Oat Available'] },
      { name: 'Latte', desc: 'Double shot with silky steamed milk, 12 oz.', price: 5.0, tags: ['GF', 'Oat Available'] },
      { name: 'Pour-over', desc: 'Rotating single origin, brewed to order on a V60.', price: 5.0, tags: ['GF', 'V'] },
    ],
  },
  {
    id: 'signature',
    label: 'Signature & Matcha',
    items: [
      { name: 'Cardamom Honey Cortado', desc: 'Oregon wildflower honey and fresh-ground green cardamom.', price: 5.25, tags: ['GF', 'Oat Available'] },
      { name: 'Vanilla Cream Cold Brew', desc: '18-hour cold brew under Madagascar vanilla cold foam.', price: 5.75, tags: ['GF'] },
      { name: 'Uji Ceremonial Matcha', desc: 'Whisked ceremonial matcha from Uji with steamed milk.', price: 6.0, tags: ['GF', 'Oat Available'] },
      { name: 'Brown Butter Maple Latte', desc: 'House brown-butter maple syrup with a double shot.', price: 5.75, tags: ['GF', 'Oat Available'] },
      { name: 'Hojicha Latte', desc: 'Roasted green tea, toasty and low in caffeine.', price: 5.5, tags: ['GF', 'Oat Available'] },
      { name: 'Espresso Tonic', desc: 'Single-origin espresso over tonic and orange peel.', price: 5.5, tags: ['GF', 'V'] },
    ],
  },
  {
    id: 'bakery',
    label: 'Morning Bakery',
    items: [
      { name: 'Butter Croissant', desc: 'Laminated over three days, baked every morning.', price: 4.25 },
      { name: 'Cardamom Morning Bun', desc: 'Orange zest, cardamom sugar, flaky croissant dough.', price: 4.75 },
      { name: 'Almond Olive Oil Cake', desc: 'Almond flour, Meyer lemon glaze.', price: 4.5, tags: ['GF'] },
      { name: 'Leek & Gruyère Scone', desc: 'Savory, with black pepper and chives.', price: 4.75 },
      { name: 'Seasonal Fruit Galette', desc: 'Oregon fruit in a rye crust; changes weekly.', price: 5.25 },
      { name: 'Banana Walnut Loaf', desc: 'Dairy- and egg-free, toasted walnuts on top.', price: 4.0, tags: ['V'] },
    ],
  },
];

export const tagLabels: Record<Tag, string> = {
  GF: 'Gluten-free',
  V: 'Vegan',
  'Oat Available': 'Oat milk available',
};

export const formatPrice = (n: number) => `$${n.toFixed(2)}`;
