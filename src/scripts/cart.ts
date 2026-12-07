import { earliestDay, longDay, lockDateInput } from './dates';
/**
 * Kora Coffee demo store: cart drawer with pickup/shipping choice and a
 * checkout preview. No payment provider is called and no card data is asked
 * for: "Continue to Payment" simulates the hand-off to Stripe Checkout and
 * shows a confirmation. On launch it redirects to the client's Stripe/Square.
 */
type SizeId = '12oz' | '2lb';
interface Product { id: string; name: string; thumb: string; prices: Record<SizeId, number> }
interface Config { catalog: Product[]; sizes: Record<SizeId, string>; shippingFee: number; freeShippingMin: number; street: string }
type Ship = 'pickup' | 'shipping';
interface Line { key: string; id: string; size: SizeId; grind: string; qty: number }

const STORE_KEY = 'kora-cart-v1';
const SHIP_KEY = 'kora-ship-v1';
const ORDER_KEY = 'kora-order-no';
const MAX_QTY = 10;
const money = (n: number) => `$${n.toFixed(2)}`;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function initCart() {
  const cfgEl = document.getElementById('cart-config');
  if (!cfgEl) return;
  const cfg: Config = JSON.parse(cfgEl.textContent || '{}');
  const product = (id: string) => cfg.catalog.find((p) => p.id === id)!;
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- State ----------
  let lines: Line[] = [];
  try { lines = JSON.parse(localStorage.getItem(STORE_KEY) || '[]').filter((l: Line) => product(l.id)); } catch { lines = []; }
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(lines)); } catch { /* private mode */ } };
  const unit = (l: Line) => product(l.id).prices[l.size];
  const count = () => lines.reduce((n, l) => n + l.qty, 0);
  const subtotal = () => lines.reduce((n, l) => n + unit(l) * l.qty, 0);
  let ship: Ship = 'pickup';
  try { if (localStorage.getItem(SHIP_KEY) === 'shipping') ship = 'shipping'; } catch { /* ignore */ }
  const shipFee = () => (ship === 'shipping' && subtotal() < cfg.freeShippingMin ? cfg.shippingFee : 0);
  const total = () => subtotal() + shipFee();
  const shipName = () => (ship === 'shipping' ? 'US Standard Shipping' : 'Local Pickup');
  const shipMeta = () =>
    ship === 'shipping'
      ? `Order by 3 PM PT and it ships the next morning, ${longDay(earliestDay())}.`
      : `Collect at ${cfg.street} from ${longDay(earliestDay())} morning (order by 3 PM). Pick your day at checkout.`;

  // ---------- Elements ----------
  const drawer = document.querySelector<HTMLDialogElement>('[data-cart-drawer]')!;
  const listEl = drawer.querySelector<HTMLUListElement>('[data-cart-lines]')!;
  const emptyEl = drawer.querySelector<HTMLElement>('[data-cart-empty]')!;
  const footEl = drawer.querySelector<HTMLElement>('[data-cart-foot]')!;
  const announce = document.querySelector<HTMLElement>('[data-cart-announce]')!;
  const checkout = document.querySelector<HTMLDialogElement>('[data-checkout]')!;
  const form = checkout.querySelector<HTMLFormElement>('[data-co-form]')!;
  const payBtn = form.querySelector<HTMLButtonElement>('[data-pay]')!;
  const payLabel = form.querySelector<HTMLElement>('[data-pay-label]')!;
  const payStatus = form.querySelector<HTMLElement>('[data-pay-status]')!;
  const addressField = form.querySelector<HTMLElement>('[data-address-field]')!;
  const addrInputs = Array.from(form.querySelectorAll<HTMLInputElement>('[data-addr]'));
  const pickupField = form.querySelector<HTMLElement>('[data-pickup-field]')!;
  const pickupDate = form.querySelector<HTMLInputElement>('#co-pickup-date')!;
  lockDateInput(pickupDate);
  const stepPay = checkout.querySelector<HTMLElement>('[data-co-step="pay"]')!;
  const stepDone = checkout.querySelector<HTMLElement>('[data-co-step="done"]')!;
  let lastTrigger: HTMLElement | null = null;

  const say = (msg: string) => { announce.textContent = ''; requestAnimationFrame(() => (announce.textContent = msg)); };
  const lock = (on: boolean) => document.documentElement.classList.toggle('has-modal', on);

  // ---------- Rendering ----------
  function renderBadges() {
    const n = count();
    document.querySelectorAll<HTMLElement>('[data-cart-count]').forEach((b) => {
      b.textContent = String(n);
      b.hidden = n === 0;
    });
    document.querySelectorAll<HTMLButtonElement>('[data-cart-toggle]').forEach((b) =>
      b.setAttribute('aria-label', n ? `Open cart, ${n} ${n === 1 ? 'bag' : 'bags'}` : 'Open cart, empty'),
    );
    drawer.querySelector('[data-cart-count-label]')!.textContent = n ? `(${n})` : '';
  }

  function renderDrawer(newKey?: string) {
    const empty = lines.length === 0;
    emptyEl.hidden = !empty;
    footEl.hidden = empty;
    listEl.innerHTML = lines
      .map((l) => {
        const p = product(l.id);
        return `<li data-key="${esc(l.key)}"${l.key === newKey ? ' class="is-new"' : ''}>
          <img class="line-thumb" src="${p.thumb}" alt="" width="64" height="80" loading="lazy" />
          <div>
            <p class="line-name">${esc(p.name)}</p>
            <p class="line-meta">${cfg.sizes[l.size]} · ${esc(l.grind)} · ${money(unit(l))} each</p>
            <div class="line-controls">
              <div class="qty" role="group" aria-label="Quantity for ${esc(p.name)}, ${cfg.sizes[l.size]}">
                <button type="button" data-qty="-1" aria-label="Decrease quantity"${l.qty <= 1 ? ' disabled' : ''}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 12h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>
                <output aria-live="polite">${l.qty}</output>
                <button type="button" data-qty="1" aria-label="Increase quantity"${l.qty >= MAX_QTY ? ' disabled' : ''}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 12h12M12 6v12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>
              </div>
              <button type="button" class="line-remove" data-remove>Remove<span class="sr-only"> ${esc(p.name)}</span></button>
            </div>
          </div>
          <p class="line-price">${money(unit(l) * l.qty)}</p>
        </li>`;
      })
      .join('');
    renderShip();
    renderBadges();
  }

  function renderShip() {
    drawer.querySelectorAll<HTMLInputElement>('input[name="cart-ship"]').forEach((r) => (r.checked = r.value === ship));
    const sub = subtotal();
    const free = sub >= cfg.freeShippingMin;
    drawer.querySelector('[data-ship-seg-price]')!.textContent = free ? 'Free' : money(cfg.shippingFee);
    drawer.querySelector('[data-ship-detail]')!.textContent = shipMeta();
    const fs = drawer.querySelector<HTMLElement>('[data-free-ship]')!;
    fs.hidden = ship !== 'shipping';
    fs.querySelector('[data-free-ship-note]')!.textContent = free
      ? 'Your order ships free.'
      : `Add ${money(cfg.freeShippingMin - sub)} more for free US shipping.`;
    fs.querySelector<HTMLElement>('[data-free-bar]')!.style.width = `${Math.min(100, (sub / cfg.freeShippingMin) * 100)}%`;
    drawer.querySelector('[data-cart-subtotal]')!.textContent = money(sub);
    drawer.querySelector('[data-cart-ship-label]')!.textContent = ship === 'shipping' ? 'Shipping' : 'Pickup';
    drawer.querySelector('[data-cart-ship]')!.textContent = shipFee() ? money(shipFee()) : 'Free';
    drawer.querySelector('[data-cart-total]')!.textContent = money(total());
  }
  drawer.querySelectorAll<HTMLInputElement>('input[name="cart-ship"]').forEach((r) =>
    r.addEventListener('change', () => {
      ship = r.value as Ship;
      try { localStorage.setItem(SHIP_KEY, ship); } catch { /* ignore */ }
      renderShip();
      say(`${shipName()} selected. Total ${money(total())}.`);
    }),
  );

  const summaryLines = () =>
    lines
      .map((l) => {
        const p = product(l.id);
        return `<li>
          <span class="co-thumb"><img src="${p.thumb}" alt="" width="52" height="64" /><span class="co-qty" aria-label="Quantity ${l.qty}">${l.qty}</span></span>
          <span><span class="co-name">${esc(p.name)}</span><br /><span class="co-meta">${cfg.sizes[l.size]} · ${esc(l.grind)}</span></span>
          <span class="co-price">${money(unit(l) * l.qty)}</span>
        </li>`;
      })
      .join('');


  function renderCheckout() {
    checkout.querySelector('[data-co-lines]')!.innerHTML = summaryLines();
    checkout.querySelector('[data-co-subtotal]')!.textContent = money(subtotal());
    checkout.querySelector('[data-co-ship-label]')!.textContent = ship === 'shipping' ? 'US Standard Shipping' : 'Local Pickup';
    checkout.querySelector('[data-co-ship]')!.textContent = shipFee() ? money(shipFee()) : 'Free';
    checkout.querySelector('[data-co-total]')!.textContent = money(total());
    checkout.querySelector('[data-co-total-mini]')!.textContent = money(total());
    checkout.querySelector('[data-co-method-name]')!.textContent = `${shipName()} · ${shipFee() ? money(shipFee()) : 'Free'}`;
    checkout.querySelector('[data-co-method-meta]')!.textContent = ship === 'shipping' ? shipMeta() : `Collect at ${cfg.street}, 7 AM – 6 PM.`;
    payLabel.textContent = `Continue to Payment — ${money(total())}`;
    const shipping = ship === 'shipping';
    addressField.hidden = !shipping;
    addrInputs.forEach((i) => (i.required = shipping));
    pickupField.hidden = shipping;
    pickupDate.required = !shipping;
  }

  // ---------- Cart mutations ----------
  function add(id: string, size: SizeId, grind: string) {
    const key = `${id}|${size}|${grind}`;
    const line = lines.find((l) => l.key === key);
    if (line) line.qty = Math.min(MAX_QTY, line.qty + 1);
    else lines.push({ key, id, size, grind, qty: 1 });
    save();
    renderDrawer(line ? undefined : key);
    say(`Added ${product(id).name}, ${cfg.sizes[size]}, ${grind} to your cart. ${count()} in cart.`);
  }

  listEl.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest('button');
    const li = t?.closest('li');
    if (!t || !li) return;
    const line = lines.find((l) => l.key === li.dataset.key);
    if (!line) return;
    const name = product(line.id).name;
    if (t.dataset.qty) {
      line.qty = Math.max(1, Math.min(MAX_QTY, line.qty + Number(t.dataset.qty)));
      save(); renderDrawer();
      listEl.querySelector<HTMLButtonElement>(`li[data-key="${CSS.escape(line.key)}"] [data-qty="${t.dataset.qty}"]:not(:disabled)`)?.focus()
        ?? listEl.querySelector<HTMLButtonElement>(`li[data-key="${CSS.escape(line.key)}"] [data-qty]:not(:disabled)`)?.focus();
      say(`${name}: quantity ${line.qty}. Subtotal ${money(subtotal())}.`);
    } else if ('remove' in t.dataset) {
      lines = lines.filter((l) => l !== line);
      save(); renderDrawer();
      say(`Removed ${name}. ${lines.length ? `Subtotal ${money(subtotal())}.` : 'Your cart is empty.'}`);
      (listEl.querySelector<HTMLElement>('.line-remove') ?? drawer.querySelector<HTMLElement>('[data-cart-shop]'))?.focus();
    }
  });

  // ---------- Drawer open/close ----------
  function openDrawer(trigger?: HTMLElement | null) {
    if (trigger) lastTrigger = trigger;
    renderDrawer();
    if (!drawer.open) { drawer.showModal(); lock(true); }
    drawer.querySelector<HTMLElement>('[data-cart-close]')!.focus();
  }
  function closeDrawer(then?: () => void) {
    if (!drawer.open) { then?.(); return; }
    const finish = () => {
      drawer.classList.remove('is-closing');
      drawer.close();
      if (then) then(); else { lock(false); lastTrigger?.focus(); }
    };
    if (reduceMotion()) return finish();
    drawer.classList.add('is-closing');
    setTimeout(finish, 320);
  }
  drawer.addEventListener('cancel', (e) => { e.preventDefault(); closeDrawer(); });
  drawer.addEventListener('click', (e) => { if (e.target === drawer) closeDrawer(); });
  drawer.querySelector('[data-cart-close]')!.addEventListener('click', () => closeDrawer());
  drawer.querySelector('[data-cart-shop]')!.addEventListener('click', () =>
    closeDrawer(() => { lock(false); document.getElementById('beans')?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' }); }),
  );
  document.querySelectorAll<HTMLButtonElement>('[data-cart-toggle]').forEach((b) => b.addEventListener('click', () => openDrawer(b)));

  // ---------- Product cards ----------
  document.querySelectorAll<HTMLFormElement>('[data-add-to-cart]').forEach((f) => {
    const id = f.dataset.id!;
    const btn = document.querySelector<HTMLButtonElement>(`button[form="${f.id}"]`)!;
    const linePrice = btn.querySelector<HTMLElement>('[data-line-price]')!;
    const cardPrice = document.querySelector<HTMLElement>(`[data-card-price="${id}"]`);
    const sync = () => {
      const size = (f.elements.namedItem('size') as RadioNodeList).value as SizeId;
      const price = product(id).prices[size];
      linePrice.textContent = `$${price}`;
      if (cardPrice) cardPrice.textContent = String(price);
    };
    f.addEventListener('change', sync);
    sync();
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const size = (f.elements.namedItem('size') as RadioNodeList).value as SizeId;
      const grind = (f.elements.namedItem('grind') as HTMLSelectElement).value;
      add(id, size, grind);
      btn.classList.add('is-added');
      setTimeout(() => btn.classList.remove('is-added'), 900);
      openDrawer(btn);
    });
  });

  // ---------- Checkout ----------
  function showStep(step: 'pay' | 'done') {
    stepPay.hidden = step !== 'pay';
    stepDone.hidden = step !== 'done';
  }
  function openCheckout() {
    if (!lines.length) return;
    closeDrawer(() => {
      showStep('pay');
      form.classList.remove('is-busy');
      payBtn.classList.remove('is-busy', 'is-paid');
      renderCheckout();
      setSummary(false);
      checkout.showModal();
      lock(true);
      checkout.scrollTop = 0;
      checkout.querySelector<HTMLElement>('#checkout-title')!.focus();
    });
  }
  function closeCheckout() {
    checkout.close();
  }
  checkout.addEventListener('close', () => {
    if (!stepDone.hidden) showStep('pay');
    if (drawer.open) return; // went back to the cart via "Change"
    lock(false);
    lastTrigger?.focus();
  });
  checkout.addEventListener('click', (e) => { if (e.target === checkout && !form.classList.contains('is-busy')) closeCheckout(); });
  checkout.addEventListener('cancel', (e) => { if (form.classList.contains('is-busy')) e.preventDefault(); });
  checkout.querySelectorAll('[data-checkout-close]').forEach((b) => b.addEventListener('click', closeCheckout));
  drawer.querySelector('[data-checkout-open]')!.addEventListener('click', openCheckout);
  // "Change" goes back to the cart drawer, where pickup/shipping is chosen.
  form.querySelector('[data-co-change]')!.addEventListener('click', () => {
    checkout.close();
    openDrawer();
    drawer.querySelector<HTMLInputElement>('input[name="cart-ship"]:checked')?.focus();
  });

  // Mobile: order summary collapses behind a toggle.
  const sumToggle = checkout.querySelector<HTMLButtonElement>('[data-summary-toggle]')!;
  const sumBody = checkout.querySelector<HTMLElement>('#co-summary-body')!;
  const sumLabel = sumToggle.querySelector<HTMLElement>('[data-summary-toggle-label]')!;
  const setSummary = (open: boolean) => {
    sumToggle.setAttribute('aria-expanded', String(open));
    sumLabel.textContent = open ? 'Hide order summary' : 'Show order summary';
    sumBody.toggleAttribute('data-collapsed', !open && matchMedia('(max-width: 859px)').matches);
  };
  sumToggle.addEventListener('click', () => setSummary(sumToggle.getAttribute('aria-expanded') !== 'true'));
  matchMedia('(max-width: 859px)').addEventListener('change', () => setSummary(false));
  setSummary(false);

  // Validation: errors under each field, rechecked as the visitor types.
  const fields = () => [form.querySelector<HTMLInputElement>('#co-name')!, form.querySelector<HTMLInputElement>('#co-email')!, pickupDate, ...addrInputs];
  const check = (input: HTMLInputElement) => {
    const err = form.querySelector<HTMLElement>(`#${input.id}-error`)!;
    let ok = true;
    if (input.required) {
      const v = input.value.trim();
      ok = input.type === 'date' ? !!v && v >= input.min && v <= input.max
        : input.type === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)
        : input.dataset.kind === 'state' ? /^[A-Za-z]{2}$/.test(v)
        : input.dataset.kind === 'zip' ? /^\d{5}(-\d{4})?$/.test(v)
        : v.length > 1;
    }
    input.setAttribute('aria-invalid', String(!ok));
    err.textContent = ok ? '' : input.dataset.msg || 'Required.';
    return ok;
  };
  fields().forEach((i) => i.addEventListener('input', () => i.getAttribute('aria-invalid') === 'true' && check(i)));

  function nextOrderNo() {
    let n = 1042;
    try { n = Math.max(1042, Number(localStorage.getItem(ORDER_KEY)) || 0); localStorage.setItem(ORDER_KEY, String(n + 1)); } catch { /* ignore */ }
    return `#${n}`;
  }

  function submitOrder() {
    const name = form.querySelector<HTMLInputElement>('#co-name')!.value.trim();
    const email = form.querySelector<HTMLInputElement>('#co-email')!.value.trim();
    const shipping = ship === 'shipping';
    const [street, city, state, zip] = addrInputs.map((i) => i.value.trim());
    const address = `${street}, ${city}, ${state.toUpperCase()} ${zip}`;
    const paid = total();
    const fee = shipFee();
    const orderNo = nextOrderNo();
    const receipt = summaryLines();
    const day = longDay(earliestDay());
    const pickDay = longDay(new Date(`${pickupDate.value}T12:00:00Z`));

    form.classList.add('is-busy');
    payBtn.classList.add('is-busy');
    payLabel.textContent = 'Redirecting to secure payment…';
    payStatus.textContent = 'Redirecting to Stripe Checkout.';

    setTimeout(() => {
      payBtn.classList.remove('is-busy');
      payBtn.classList.add('is-paid');
      payLabel.textContent = 'Payment confirmed';
      payStatus.textContent = 'Payment confirmed.';
    }, 1600);

    setTimeout(() => {
      const first = name.split(/\s+/)[0];
      checkout.querySelector('[data-done-title]')!.textContent = first ? `Thank you, ${first}.` : 'Thank you.';
      checkout.querySelector('[data-done-lead]')!.textContent = `Order ${orderNo} is confirmed. A receipt is on its way to ${email}.`;
      checkout.querySelector('[data-done-order]')!.textContent = orderNo;
      checkout.querySelector('[data-done-method]')!.textContent = 'Stripe Checkout';
      checkout.querySelector('[data-done-ship-label]')!.textContent = shipping ? `Shipping · ${fee ? money(fee) : 'Free'}` : 'Local Pickup · Free';
      checkout.querySelector('[data-done-ship]')!.textContent = shipping ? `Ships ${day} to ${address}` : `${pickDay}, 7 AM – 6 PM · ${cfg.street}`;
      checkout.querySelector('[data-done-lines]')!.innerHTML = receipt;
      checkout.querySelector('[data-done-total]')!.textContent = money(paid);

      lines = []; save(); renderDrawer();
      form.reset(); fields().forEach((i) => { i.removeAttribute('aria-invalid'); form.querySelector(`#${i.id}-error`)!.textContent = ''; });
      form.classList.remove('is-busy'); payBtn.classList.remove('is-paid');
      showStep('done');
      checkout.scrollTop = 0;
      checkout.querySelector<HTMLElement>('[data-done-title]')!.focus();
    }, reduceMotion() ? 1700 : 2300);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (form.classList.contains('is-busy')) return;
    const active = fields().filter((i) => !i.closest('[hidden]'));
    const results = active.map(check);
    const bad = results.indexOf(false);
    if (bad !== -1) { active[bad].focus(); return; }
    submitOrder();
  });

  renderDrawer();
}
