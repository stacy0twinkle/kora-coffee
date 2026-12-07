/**
 * Kora Coffee demo store: cart drawer + simulated card checkout.
 * No payment provider is called; "Pay" simulates processing and shows a receipt.
 * On launch, the pay step is wired to the client's Stripe or Square account.
 */
type SizeId = '12oz' | '2lb';
interface Product { id: string; name: string; thumb: string; prices: Record<SizeId, number> }
interface Config { catalog: Product[]; sizes: Record<SizeId, string>; deliveryFee: number; street: string }
interface Line { key: string; id: string; size: SizeId; grind: string; qty: number }

const STORE_KEY = 'kora-cart-v1';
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
  const addressInput = form.querySelector<HTMLInputElement>('#co-address')!;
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
    drawer.querySelector('[data-cart-subtotal]')!.textContent = money(subtotal());
    renderBadges();
  }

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

  const shipping = () => (form.elements.namedItem('ship') as RadioNodeList).value as 'pickup' | 'delivery';
  const shipFee = () => (shipping() === 'delivery' ? cfg.deliveryFee : 0);
  const total = () => subtotal() + shipFee();

  function renderCheckout() {
    checkout.querySelector('[data-co-lines]')!.innerHTML = summaryLines();
    checkout.querySelector('[data-co-subtotal]')!.textContent = money(subtotal());
    checkout.querySelector('[data-co-ship-label]')!.textContent = shipping() === 'delivery' ? 'Local delivery' : 'Pickup';
    checkout.querySelector('[data-co-ship]')!.textContent = shipFee() ? money(shipFee()) : 'Free';
    checkout.querySelector('[data-co-total]')!.textContent = money(total());
    checkout.querySelector('[data-co-total-mini]')!.textContent = money(total());
    payLabel.textContent = `Pay ${money(total())}`;
    const delivery = shipping() === 'delivery';
    addressField.hidden = !delivery;
    addressInput.required = delivery;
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
    lock(false);
    if (!stepDone.hidden) showStep('pay');
    lastTrigger?.focus();
  });
  checkout.addEventListener('click', (e) => { if (e.target === checkout && !form.classList.contains('is-busy')) closeCheckout(); });
  checkout.addEventListener('cancel', (e) => { if (form.classList.contains('is-busy')) e.preventDefault(); });
  checkout.querySelectorAll('[data-checkout-close]').forEach((b) => b.addEventListener('click', closeCheckout));
  drawer.querySelector('[data-checkout-open]')!.addEventListener('click', openCheckout);
  form.addEventListener('change', (e) => { if ((e.target as HTMLInputElement).name === 'ship') renderCheckout(); });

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
  const fields = () => ['co-name', 'co-email', 'co-address'].map((id) => form.querySelector<HTMLInputElement>(`#${id}`)!);
  const check = (input: HTMLInputElement) => {
    const err = form.querySelector<HTMLElement>(`#${input.id}-error`)!;
    let ok = true;
    if (input.required) {
      const v = input.value.trim();
      ok = input.type === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) : v.length > 1;
    }
    input.setAttribute('aria-invalid', String(!ok));
    err.textContent = ok ? '' : input.dataset.msg || 'Required.';
    return ok;
  };
  fields().forEach((i) => i.addEventListener('input', () => i.getAttribute('aria-invalid') === 'true' && check(i)));

  function pay(method: string) {
    const name = (form.querySelector<HTMLInputElement>('#co-name')!.value || '').trim();
    const email = (form.querySelector<HTMLInputElement>('#co-email')!.value || '').trim();
    const delivery = shipping() === 'delivery';
    const address = addressInput.value.trim();
    const paid = total();
    const orderNo = `KORA-${Math.floor(100000 + Math.random() * 900000)}`;
    const receipt = summaryLines();

    form.classList.add('is-busy');
    payBtn.classList.add('is-busy');
    payLabel.textContent = method === 'card' ? 'Processing…' : `Confirming with ${method}…`;
    payStatus.textContent = 'Processing payment.';

    setTimeout(() => {
      payBtn.classList.remove('is-busy');
      payBtn.classList.add('is-paid');
      payLabel.textContent = 'Payment approved';
      payStatus.textContent = 'Payment approved.';
    }, 1600);

    setTimeout(() => {
      const first = name.split(/\s+/)[0];
      const ready = new Date(Date.now() + 24 * 36e5).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'America/Los_Angeles' });
      checkout.querySelector('[data-done-title]')!.textContent = first ? `Thank you, ${first}.` : 'Thank you.';
      checkout.querySelector('[data-done-lead]')!.textContent = `Order ${orderNo} is confirmed. ${email ? `A receipt is on its way to ${email}.` : `Your receipt is in your ${method} wallet.`}`;
      checkout.querySelector('[data-done-order]')!.textContent = orderNo;
      checkout.querySelector('[data-done-method]')!.textContent = method === 'card' ? 'Visa •••• 4242' : method;
      checkout.querySelector('[data-done-ship-label]')!.textContent = delivery ? 'Delivery' : 'Pickup';
      checkout.querySelector('[data-done-ship]')!.textContent = delivery ? `${ready}, ${address}` : `From ${ready} · ${cfg.street}`;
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
    const bad = fields().filter((i) => !i.closest('[hidden]')).map(check).indexOf(false);
    if (bad !== -1) { fields().filter((i) => !i.closest('[hidden]'))[bad].focus(); return; }
    pay('card');
  });
  form.querySelectorAll<HTMLButtonElement>('[data-express]').forEach((b) =>
    b.addEventListener('click', () => {
      if (form.classList.contains('is-busy')) return;
      // Wallets supply contact details; only a delivery address is still needed.
      if (shipping() === 'delivery' && !check(addressInput)) { addressInput.focus(); return; }
      pay(b.dataset.express!);
    }),
  );

  renderDrawer();
}
