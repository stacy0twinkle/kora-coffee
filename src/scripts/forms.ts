/**
 * Shared form handling for the pickup and catering forms.
 *
 * <form data-kora-form="pickup" data-endpoint="https://…">
 *   - Validates with field-level errors (each error sits under its field).
 *   - POSTs JSON { form, submittedAt, ...fields } to data-endpoint when set
 *     (Google Apps Script, Zapier/Make, or a Cloudflare Pages Function).
 *   - With no endpoint it runs in demo mode and confirms locally.
 *   - On success, hides the form and reveals [data-confirm-for="<form name>"],
 *     filling any [data-field="<name>"] spans from the submitted values.
 */

type Payload = Record<string, string>;

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function errorEl(field: HTMLElement): HTMLElement | null {
  const id = field.dataset.error;
  return id ? document.getElementById(id) : null;
}

function customMessage(field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): string {
  const v = field.value.trim();
  if (field.dataset.validate === 'contact' && v) {
    const digits = v.replace(/\D/g, '');
    if (v.includes('@') ? !emailRe.test(v) : digits.length < 10) {
      return 'Enter a valid email address or a 10-digit phone number.';
    }
  }
  if (field.type === 'email' && v && !emailRe.test(v)) return 'Enter a valid email address, like name@company.com.';
  return '';
}

function checkField(field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): boolean {
  field.setCustomValidity(customMessage(field));
  const ok = field.checkValidity();
  const err = errorEl(field);
  if (field instanceof HTMLInputElement && field.type === 'radio') {
    // Mark the whole group.
    const group = field.form?.querySelectorAll<HTMLInputElement>(`input[name="${field.name}"]`) ?? [];
    group.forEach((r) => (ok ? r.removeAttribute('aria-invalid') : r.setAttribute('aria-invalid', 'true')));
  } else if (ok) {
    field.removeAttribute('aria-invalid');
  } else {
    field.setAttribute('aria-invalid', 'true');
  }
  if (err) err.textContent = ok ? '' : field.dataset.msg && (field.validity.valueMissing || field.validity.rangeUnderflow || field.validity.rangeOverflow) ? field.dataset.msg : field.validationMessage;
  return ok;
}

function fields(form: HTMLFormElement) {
  return Array.from(form.elements).filter(
    (el): el is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement =>
      (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) && el.willValidate,
  );
}

function formatValue(value: string, format?: string): string {
  if (!value) return '—';
  if (format === 'date') {
    const d = new Date(`${value}T12:00:00`);
    return isNaN(d.getTime()) ? value : d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  }
  return value;
}

function showConfirmation(form: HTMLFormElement, payload: Payload) {
  const name = form.dataset.koraForm!;
  const panel = document.querySelector<HTMLElement>(`[data-confirm-for="${name}"]`);
  if (!panel) return;
  panel.querySelectorAll<HTMLElement>('[data-field]').forEach((el) => {
    el.textContent = formatValue(payload[el.dataset.field!] ?? '', el.dataset.format);
  });
  form.hidden = true;
  panel.hidden = false;
  panel.querySelector<HTMLElement>('[data-confirm-focus]')?.focus();

  panel.querySelector<HTMLButtonElement>('[data-reset]')?.addEventListener(
    'click',
    () => {
      form.reset();
      panel.hidden = true;
      form.hidden = false;
      form.querySelector<HTMLElement>('input, select, textarea')?.focus();
    },
    { once: true },
  );
}

export function initForms() {
  document.querySelectorAll<HTMLFormElement>('form[data-kora-form]').forEach((form) => {
    if (form.dataset.bound) return;
    form.dataset.bound = 'true';
    form.noValidate = true;

    form.addEventListener('change', (e) => {
      const t = e.target as HTMLInputElement;
      if (t.getAttribute('aria-invalid') === 'true') checkField(t);
    });
    // Re-check as the user corrects a field (not on blur, which would shift
    // the layout under the pointer mid-click).
    form.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement;
      if (t.getAttribute('aria-invalid') === 'true') checkField(t);
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const status = form.querySelector<HTMLElement>('[data-form-status]');
      if (status) status.textContent = '';

      const list = fields(form);
      const results = list.map((f) => checkField(f));
      const firstBad = list[results.indexOf(false)];
      if (firstBad) {
        firstBad.focus();
        return;
      }

      const data = new FormData(form);
      const payload: Payload = { form: form.dataset.koraForm!, submittedAt: new Date().toISOString() };
      data.forEach((v, k) => (payload[k] = String(v).trim()));

      // Honeypot: silently accept bot submissions without sending.
      if (payload.company_website) return showConfirmation(form, payload);
      delete payload.company_website;

      const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]');
      const label = submit?.innerHTML;
      if (submit) {
        submit.disabled = true;
        submit.textContent = 'Sending…';
      }
      form.setAttribute('aria-busy', 'true');

      try {
        const endpoint = form.dataset.endpoint?.trim();
        if (endpoint) {
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
        } else {
          // Demo mode: no webhook configured yet.
          console.info('[Kora] No endpoint set; demo submission:', payload);
          await new Promise((r) => setTimeout(r, 450));
        }
        showConfirmation(form, payload);
      } catch (err) {
        console.error(err);
        if (status) status.textContent = 'That didn’t go through. Please try again, or email us and we’ll sort it out.';
      } finally {
        form.removeAttribute('aria-busy');
        if (submit && label) {
          submit.disabled = false;
          submit.innerHTML = label;
        }
      }
    });
  });
}

/** Native <dialog> modals with open/close triggers and focus return. */
export function initDialogs() {
  document.querySelectorAll<HTMLButtonElement>('[data-open-dialog]').forEach((btn) => {
    const dialog = document.getElementById(btn.dataset.openDialog!) as HTMLDialogElement | null;
    if (!dialog || btn.dataset.bound) return;
    btn.dataset.bound = 'true';
    btn.addEventListener('click', () => {
      dialog.showModal();
      document.documentElement.classList.add('has-modal');
      dialog.querySelector<HTMLElement>('[autofocus], input, select, textarea')?.focus();
      dialog.addEventListener(
        'close',
        () => {
          document.documentElement.classList.remove('has-modal');
          btn.focus();
        },
        { once: true },
      );
    });
  });
  document.querySelectorAll<HTMLDialogElement>('dialog[data-modal]').forEach((dialog) => {
    if (dialog.dataset.bound) return;
    dialog.dataset.bound = 'true';
    dialog.querySelectorAll('[data-close-dialog]').forEach((b) => b.addEventListener('click', () => dialog.close()));
    // Click on the backdrop closes.
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
  });
}
