// Runa · glass and motion on a desktop screen (1024px and wider): blocks rise in once as they enter,
// and each pane of glass carries a light that follows the pointer. Phones and reduced motion get nothing.
(() => {
  const desk = matchMedia('(min-width: 1024px)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  if (!desk.matches || calm.matches || !('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('lg-js');

  // cards in one row come in one after another
  document.querySelectorAll('.grid').forEach((g) => {
    g.querySelectorAll(':scope > [data-reveal]').forEach((el, i) => el.style.setProperty('--lg-d', i * 110 + 'ms'));
  });
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));

  document.addEventListener('pointermove', (ev) => {
    const g = ev.target.closest && ev.target.closest('.glass');
    if (!g) return;
    const r = g.getBoundingClientRect();
    g.style.setProperty('--mx', ev.clientX - r.left + 'px');
    g.style.setProperty('--my', ev.clientY - r.top + 'px');
  }, { passive: true });
})();
