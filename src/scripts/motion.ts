/**
 * Cinematic motion layer: IntersectionObserver reveals + light scroll depth.
 * Transform/opacity only; fully disabled under prefers-reduced-motion.
 */
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

function initReveals() {
  const items = document.querySelectorAll<HTMLElement>('[data-reveal]');
  if (reduce.matches || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-in'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      }
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.12 },
  );
  items.forEach((el) => {
    // Anything already on the first screen at load shows right away,
    // even at the very bottom edge; the rest reveals on scroll.
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) el.classList.add('is-in');
    else io.observe(el);
  });
}

/**
 * [data-depth="0.1"]  → vertical parallax relative to viewport centre.
 * [data-drift="0.2"]  → horizontal drift (watermark type).
 * [data-hero-media]   → slow push-in + sink as the hero scrolls away.
 * Only elements currently near the viewport are updated each frame.
 */
function initDepth() {
  if (reduce.matches) return;
  const els = Array.from(document.querySelectorAll<HTMLElement>('[data-depth], [data-drift], [data-hero-media]'));
  if (!els.length) return;
  const active = new Set<HTMLElement>();
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => (e.isIntersecting ? active.add(e.target as HTMLElement) : active.delete(e.target as HTMLElement))),
    { rootMargin: '20% 0px 20% 0px' },
  );
  els.forEach((el) => io.observe(el));

  let ticking = false;
  const update = () => {
    ticking = false;
    const vh = window.innerHeight;
    active.forEach((el) => {
      if (el.dataset.heroMedia !== undefined) {
        const p = Math.min(Math.max(window.scrollY / vh, 0), 1);
        el.style.transform = `translate3d(0, ${(p * vh * 0.28).toFixed(1)}px, 0) scale(${(1 + p * 0.08).toFixed(4)})`;
        el.style.opacity = String(1 - p * 0.55);
        return;
      }
      // Measure against the parent so our own transform doesn't feed back.
      const host = el.parentElement ?? el;
      const r = host.getBoundingClientRect();
      // Clamp so accents never leave their frame.
      const offset = Math.max(-vh, Math.min(vh, r.top + r.height / 2 - vh / 2));
      if (el.dataset.drift !== undefined) {
        const k = parseFloat(el.dataset.drift || '0.2');
        el.style.transform = `translate3d(${(offset * k).toFixed(1)}px, 0, 0)`;
      } else {
        const k = parseFloat(el.dataset.depth || '0.1');
        el.style.transform = `translate3d(0, ${(offset * -k).toFixed(1)}px, 0)`;
      }
    });
  };
  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
}

initReveals();
initDepth();
