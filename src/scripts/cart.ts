import { earliestDay, longDay, lockDateInput } from './dates';
/**
 * Kora Coffee demo store: cart drawer with pickup/shipping choice and a
 * checkout preview. No payment provider is called and no card data is asked
 * for: "Continue to Payment" simulates the hand-off to Stripe Checkout and
 * shows a confirmation. On launch it redirects to the client's Stripe/Square.
 */
type SizeId = '12oz' | '2lb' | 'each';
interface Product { id: string; name: string; thumb: string; prices: Partial<Record<SizeId, number>>; soldOut?: boolean }
interface Config { catalog: Product[]; sizes: Record<SizeId, string>; shippingFee: number; freeShippingMin: number; street: string; stockUrl?: string }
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
  const unit = (l: Line) => product(l.id).prices[l.size] ?? 0;
  const lineMeta = (l: Line) => [cfg.sizes[l.size], l.grind].filter(Boolean).join(' · ');
  const count = () => lines.reduce((n, l) => n + l.qty, 0);
  const subtotal = () => lines.reduce((n, l) => n + unit(l) * l.qty, 0);
  // ---------- Availability ----------
  // A product is Sold Out when it is archived in Stripe (build data or the
  // stock endpoint) or when a checkout attempt for it comes back with an error.
  // Demo switches: ?soldout=id1,id2 marks products sold out on load;
  // ?stripe_error=1 makes the next checkout fail for the first bag in the cart.
  const params = new URLSearchParams(location.search);
  const soldOut = new Set<string>(cfg.catalog.filter((p) => p.soldOut).map((p) => p.id));
  (params.get('soldout') || '').split(',').map((x) => x.trim()).filter((x) => product(x)).forEach((x) => soldOut.add(x));
  let demoStripeError = params.get('stripe_error') === '1';

  async function fetchSoldOut(): Promise<string[]> {
    if (!cfg.stockUrl) return [];
    try {
      const res = await fetch(cfg.stockUrl, { headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data?.soldOut) ? data.soldOut.filter((x: unknown) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  }

  let ship: Ship = 'pickup';
  try { if (localStorage.getItem(SHIP_KEY) === 'shipping') ship = 'shipping'; } catch { /* ignore */ }
  const shipFee = () => (ship === 'shipping' && subtotal() < cfg.freeShippingMin ? cfg.shippingFee : 0);
  const total = () => subtotal() + shipFee();
  const hasCatering = () => lines.some((l) => l.size === 'each');
  const deliveryName = () => (hasCatering() ? 'Local Delivery' : 'US Shipping');
  const shipName = () => (ship === 'shipping' ? deliveryName() : 'In-cafe Pickup');
  const shipMeta = () => {
    if (!hasCatering()) {
      return ship === 'shipping'
        ? 'Nationwide US shipping. Ships within 1–2 business days.'
        : `Free pickup at ${cfg.street}. Ready within 1–2 business days; we email you when it is.`;
    }
    return ship === 'shipping'
      ? `Catering delivers within 3 miles of the café. 24h minimum notice: earliest ${longDay(earliestDay())}.`
      : `Collect at ${cfg.street}, 7 AM – 6 PM. 24h minimum notice: earliest ${longDay(earliestDay())}.`;
  };
  const NOTICE_BEANS = 'Ships within 1–2 business days. Nationwide US shipping or free in-cafe pickup. Paid securely via Stripe.';
  const NOTICE_CATERING = '24h minimum notice required. Local delivery or in-cafe pickup. Paid securely via Stripe.';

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
  const pickupDate = form.querySelector<HTMLInputElement>('#co-pickup-date')!;
  const dayField = form.querySelector<HTMLElement>('[data-pickup-field]')!;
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
            <p class="line-meta">${[lineMeta(l), `${money(unit(l))} each`].filter(Boolean).map(esc).join(' · ')}</p>
            <div class="line-controls">
              <div class="qty" role="group" aria-label="Quantity for ${esc([p.name, cfg.sizes[l.size]].filter(Boolean).join(', '))}">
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
    drawer.querySelector('[data-drawer-notice]')!.textContent = hasCatering() ? NOTICE_CATERING : NOTICE_BEANS;
    drawer.querySelector('[data-ship-seg-name]')!.textContent = deliveryName();
    const fs = drawer.querySelector<HTMLElement>('[data-free-ship]')!;
    fs.hidden = ship !== 'shipping';
    fs.querySelector('[data-free-ship-note]')!.textContent = free
      ? `${hasCatering() ? 'Local delivery' : 'Shipping'} is free on this order.`
      : `Add ${money(cfg.freeShippingMin - sub)} more for free ${hasCatering() ? 'local delivery' : 'US shipping'}.`;
    fs.querySelector<HTMLElement>('[data-free-bar]')!.style.width = `${Math.min(100, (sub / cfg.freeShippingMin) * 100)}%`;
    drawer.querySelector('[data-cart-subtotal]')!.textContent = money(sub);
    drawer.querySelector('[data-cart-ship-label]')!.textContent = ship === 'shipping' ? (hasCatering() ? 'Delivery' : 'Shipping') : 'Pickup';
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
          <span><span class="co-name">${esc(p.name)}</span>${lineMeta(l) ? `<br /><span class="co-meta">${esc(lineMeta(l))}</span>` : ''}</span>
          <span class="co-price">${money(unit(l) * l.qty)}</span>
        </li>`;
      })
      .join('');


  function renderCheckout() {
    checkout.querySelector('[data-co-lines]')!.innerHTML = summaryLines();
    checkout.querySelector('[data-co-subtotal]')!.textContent = money(subtotal());
    checkout.querySelector('[data-co-ship-label]')!.textContent = shipName();
    checkout.querySelector('[data-co-ship]')!.textContent = shipFee() ? money(shipFee()) : 'Free';
    checkout.querySelector('[data-co-total]')!.textContent = money(total());
    checkout.querySelector('[data-co-total-mini]')!.textContent = money(total());
    checkout.querySelector('[data-co-method-name]')!.textContent = `${shipName()} · ${shipFee() ? money(shipFee()) : 'Free'}`;
    const catering = hasCatering();
    checkout.querySelector('[data-co-method-meta]')!.textContent = !catering
      ? (ship === 'shipping' ? 'Nationwide. Ships within 1–2 business days.' : `Collect at ${cfg.street}. Ready within 1–2 business days.`)
      : (ship === 'shipping' ? 'Within 3 miles of the café, delivered in the morning.' : `Collect at ${cfg.street}, 7 AM – 6 PM.`);
    payLabel.textContent = `Continue to Payment — ${money(total())}`;
    const shipping = ship === 'shipping';
    addressField.hidden = !shipping;
    addrInputs.forEach((i) => (i.required = shipping));
    // A day is only chosen for catering (24h notice); beans ship or are ready in 1–2 business days.
    dayField.hidden = !catering;
    pickupDate.required = catering;
    form.querySelector('[data-address-legend]')!.textContent = shipping && !catering ? 'Shipping address' : 'Delivery address';
    form.querySelector('[data-day-label]')!.textContent = shipping ? 'Delivery day' : 'Pickup day';
    form.querySelector('[data-day-hint]')!.textContent = shipping
      ? '24h minimum notice required. Delivered in the morning, 7 – 11 AM.'
      : '24h minimum notice required. Collect any time that day, 7 AM – 6 PM.';
  }

  /** Marks products Sold Out on the page and drops them from the cart. Returns removed names. */
  function applySoldOut(ids: string[] = []): string[] {
    ids.forEach((id) => product(id) && soldOut.add(id));
    document.querySelectorAll<HTMLFormElement>('[data-add-to-cart]').forEach((f) => {
      const id = f.dataset.id!;
      if (!soldOut.has(id)) return;
      const btn = (f.querySelector<HTMLButtonElement>('button[type="submit"]') ?? document.querySelector<HTMLButtonElement>(`button[form="${f.id}"]`));
      if (btn && !btn.classList.contains('is-soldout')) {
        btn.disabled = true;
        btn.classList.add('is-soldout');
        const text = btn.querySelector<HTMLElement>('[data-add-text]') ?? btn;
        text.textContent = 'Sold Out';
        btn.setAttribute('aria-label', `${product(id).name} is sold out`);
      }
      f.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input:not([type="hidden"]), select').forEach((el) => (el.disabled = true));
      f.closest('li')?.classList.add('is-soldout');
    });
    const removed = lines.filter((l) => soldOut.has(l.id));
    if (removed.length) {
      lines = lines.filter((l) => !soldOut.has(l.id));
      save();
      renderDrawer();
    }
    return [...new Set(removed.map((l) => product(l.id).name))];
  }

  // ---------- Cart mutations ----------
  function add(id: string, size: SizeId, grind: string) {
    const key = `${id}|${size}|${grind}`;
    const line = lines.find((l) => l.key === key);
    if (line) line.qty = Math.min(MAX_QTY, line.qty + 1);
    else lines.push({ key, id, size, grind, qty: 1 });
    save();
    renderDrawer(line ? undefined : key);
    say(`Added ${[product(id).name, cfg.sizes[size], grind].filter(Boolean).join(', ')} to your cart. ${count()} in cart.`);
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
    const btn = (f.querySelector<HTMLButtonElement>('button[type="submit"]') ?? document.querySelector<HTMLButtonElement>(`button[form="${f.id}"]`))!;
    const linePrice = btn.querySelector<HTMLElement>('[data-line-price]');
    const cardPrice = document.querySelector<HTMLElement>(`[data-card-price="${id}"]`);
    const sizeOf = () => (f.elements.namedItem('size') as RadioNodeList | HTMLInputElement).value as SizeId;
    const sync = () => {
      const price = product(id).prices[sizeOf()] ?? 0;
      if (linePrice) linePrice.textContent = `$${price}`;
      if (cardPrice) cardPrice.textContent = String(price);
    };
    f.addEventListener('change', sync);
    sync();
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      if (soldOut.has(id)) return;
      const grind = (f.elements.namedItem('grind') as HTMLSelectElement | null)?.value ?? '';
      add(id, sizeOf(), grind);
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
      showStockMsg([]);
      payBtn.disabled = false;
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

  const stockMsg = form.querySelector<HTMLElement>('[data-stock-msg]')!;
  function showStockMsg(names: string[]) {
    stockMsg.hidden = !names.length;
    if (!names.length) return;
    const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
    stockMsg.textContent = lines.length
      ? `Sorry, ${list} just sold out and was removed from your order. Nothing was charged. Check the new total and continue.`
      : `Sorry, ${list} just sold out and was removed from your order. Nothing was charged.`;
  }

  /** Before handing off to Stripe: re-check stock. Any failure marks the product Sold Out. */
  async function verifyStock(): Promise<string[]> {
    const ids = await fetchSoldOut();
    if (demoStripeError && lines.length) {
      demoStripeError = false; // one simulated failure per page load
      ids.push(lines[0].id);
    }
    return applySoldOut(ids.filter((id) => lines.some((l) => l.id === id)));
  }

  async function submitOrder() {
    form.classList.add('is-busy');
    payBtn.classList.add('is-busy');
    payLabel.textContent = 'Checking availability…';
    const removed = await verifyStock();
    if (removed.length) {
      form.classList.remove('is-busy');
      payBtn.classList.remove('is-busy');
      renderCheckout();
      showStockMsg(removed);
      payBtn.disabled = !lines.length;
      stockMsg.focus?.();
      return;
    }

    const name = form.querySelector<HTMLInputElement>('#co-name')!.value.trim();
    const email = form.querySelector<HTMLInputElement>('#co-email')!.value.trim();
    const shipping = ship === 'shipping';
    const [street, city, state, zip] = addrInputs.map((i) => i.value.trim());
    const address = `${street}, ${city}, ${state.toUpperCase()} ${zip}`;
    const paid = total();
    const fee = shipFee();
    const orderNo = nextOrderNo();
    const receipt = summaryLines();
    const catering = hasCatering();
    const chosenDay = catering ? longDay(new Date(`${pickupDate.value}T12:00:00Z`)) : '';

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
      const label = shipping ? (catering ? 'Local Delivery' : 'US Shipping') : 'In-cafe Pickup';
      checkout.querySelector('[data-done-ship-label]')!.textContent = `${label} · ${fee ? money(fee) : 'Free'}`;
      checkout.querySelector('[data-done-ship]')!.textContent = catering
        ? (shipping ? `${chosenDay}, 7 – 11 AM · ${address}` : `${chosenDay}, 7 AM – 6 PM · ${cfg.street}`)
        : (shipping ? `Ships within 1–2 business days to ${address}` : `Ready within 1–2 business days at ${cfg.street}. We’ll email you when it is.`);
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
  applySoldOut();
  fetchSoldOut().then((ids) => {
    const removed = applySoldOut(ids);
    if (removed.length) say(`${removed.join(', ')} sold out and was removed from your cart.`);
  });
}
