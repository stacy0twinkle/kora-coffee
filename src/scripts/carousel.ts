// Prev/next arrows for horizontally scrolling lists (mouse users in narrow windows).
export function initCarousels() {
  document.querySelectorAll<HTMLElement>('[data-carousel-nav]').forEach((nav) => {
    const list = document.getElementById(nav.dataset.carouselNav || '');
    if (!list) return;
    const [prev, next] = Array.from(nav.querySelectorAll<HTMLButtonElement>('button'));

    const step = () => {
      const card = list.firstElementChild as HTMLElement | null;
      const gap = parseFloat(getComputedStyle(list).columnGap) || 16;
      return card ? card.getBoundingClientRect().width + gap : list.clientWidth * 0.8;
    };
    const update = () => {
      const max = list.scrollWidth - list.clientWidth;
      const overflow = max > 4 && getComputedStyle(list).overflowX !== 'visible';
      nav.hidden = !overflow;
      prev.disabled = list.scrollLeft <= 4;
      next.disabled = list.scrollLeft >= max - 4;
    };
    const go = (dir: number) => {
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      list.scrollBy({ left: dir * step(), behavior: reduce ? 'auto' : 'smooth' });
    };

    prev.addEventListener('click', () => go(-1));
    next.addEventListener('click', () => go(1));
    list.addEventListener('keydown', (e) => {
      if (e.target !== list) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    });
    list.addEventListener('scroll', update, { passive: true });
    new ResizeObserver(update).observe(list);
    update();
  });
}
