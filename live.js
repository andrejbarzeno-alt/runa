// Runa · живая главная: тур по экранам (вкладки, стрелки, автопереключение только пока вкладку не трогали),
// увеличение любых скриншотов, появление блоков при прокрутке, счётчики, предпросмотр в меню и объявление из админки.
import { announcement } from './runa-auth.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.add('lv-js');

/* ---------- тур по экранам ---------- */
const tour = document.querySelector('[data-tour]');
if (tour) {
  const tabs = [...tour.querySelectorAll('.tour__tab')];
  const imgs = [...tour.querySelectorAll('.tour__frame img')];
  const text = tour.querySelector('.tour__text');
  const slides = [...tour.querySelectorAll('template[data-slide]')];
  let cur = 0, auto = !calm, timer = 0;
  const show = (i, focus = false) => {
    cur = (i + tabs.length) % tabs.length;
    tabs.forEach((t, k) => t.setAttribute('aria-pressed', String(k === cur)));
    imgs.forEach((im, k) => im.classList.toggle('is-on', k === cur));
    text.classList.add('is-swap');
    setTimeout(() => { text.replaceChildren(slides[cur].content.cloneNode(true)); text.classList.remove('is-swap'); }, calm ? 0 : 180);
    if (focus) tabs[cur].focus();
  };
  const stop = () => { auto = false; clearInterval(timer); tour.querySelectorAll('.tour__bar').forEach((b) => b.getAnimations().forEach((a) => a.cancel())); };
  const run = () => {
    if (!auto) return;
    const bar = tabs[cur].querySelector('.tour__bar');
    bar?.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 5000, easing: 'linear' });
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => { stop(); show(i); });
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); stop(); show(cur + d, true); }
    });
  });
  // автопереключение раз в 5 с, пока тур на экране и его не трогали; наведение ставит на паузу
  let visible = false, hover = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.4 }).observe(tour);
  tour.addEventListener('pointerenter', () => { hover = true; });
  tour.addEventListener('pointerleave', () => { hover = false; });
  if (auto) {
    run();
    timer = setInterval(() => { if (auto && visible && !hover && !document.hidden) { show(cur + 1); run(); } }, 5000);
  }
  tour.querySelector('.tour__frame').addEventListener('click', () => { stop(); openZoom(imgs[cur], imgs); });
  tour.querySelector('.tour__frame').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stop(); openZoom(imgs[cur], imgs); } });
  show(0);
}

/* ---------- увеличение скриншотов ---------- */
const dlg = document.createElement('dialog');
dlg.className = 'zoom';
dlg.setAttribute('aria-label', 'Скриншот Runa');
dlg.innerHTML = '<img alt=""><div class="zoom__bar"><span data-cap></span><div class="zoom__nav"><button type="button" data-prev>Назад</button><button type="button" data-next>Дальше</button><button type="button" data-close>Закрыть</button></div></div>';
document.body.append(dlg);
let group = [], at = 0;
function render() {
  const src = group[at];
  const big = (src.currentSrc || src.src).replace(/-(640|1280)\.jpg$/, '.jpg');
  const im = dlg.querySelector('img');
  im.src = big; im.alt = src.alt;
  dlg.querySelector('[data-cap]').textContent = src.alt;
  dlg.querySelector('.zoom__nav [data-prev]').hidden = dlg.querySelector('.zoom__nav [data-next]').hidden = group.length < 2;
}
function openZoom(img, list) {
  group = list && list.length ? list : [img];
  at = Math.max(0, group.indexOf(img));
  render();
  dlg.showModal();
}
dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
dlg.querySelector('[data-prev]').addEventListener('click', () => { at = (at - 1 + group.length) % group.length; render(); });
dlg.querySelector('[data-next]').addEventListener('click', () => { at = (at + 1) % group.length; render(); });
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
dlg.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') dlg.querySelector('[data-next]').click();
  if (e.key === 'ArrowLeft') dlg.querySelector('[data-prev]').click();
});
const shots = [...document.querySelectorAll('main img.shot')].filter((im) => !im.closest('.tour__frame') && !im.closest('.hero__window'));
shots.forEach((im) => {
  im.dataset.zoomable = '';
  im.tabIndex = 0;
  im.setAttribute('role', 'button');
  im.addEventListener('click', () => openZoom(im, shots));
  im.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openZoom(im, shots); } });
});

/* ---------- блоки появляются при прокрутке ---------- */
document.querySelectorAll('[data-rise-group]').forEach((g) => g.querySelectorAll('[data-rise]').forEach((el, i) => el.style.setProperty('--rise-d', i * 90 + 'ms')));
if ('IntersectionObserver' in window && !calm) {
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('is-up'); io.unobserve(e.target); } }, { threshold: 0.15 });
  document.querySelectorAll('[data-rise]').forEach((el) => io.observe(el));
} else document.querySelectorAll('[data-rise]').forEach((el) => el.classList.add('is-up'));

/* ---------- счётчики ---------- */
const fmt = new Intl.NumberFormat('ru-RU');
const countUp = (el) => {
  const to = Number(el.dataset.count), t0 = performance.now(), dur = 1400;
  if (calm) { el.textContent = fmt.format(to); return; }
  const step = (t) => { const k = Math.min(1, (t - t0) / dur); el.textContent = fmt.format(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
};
const cio = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { countUp(e.target); cio.unobserve(e.target); } }, { threshold: 0.6 });
document.querySelectorAll('[data-count]').forEach((el) => { el.textContent = '0'; cio.observe(el); });

/* ---------- предпросмотр в меню ---------- */
document.querySelectorAll('[data-menu-preview]').forEach((box) => {
  const imgs = [...box.querySelectorAll('img')];
  const menu = box.closest('.nav__menu');
  menu?.querySelectorAll('a[data-pv]').forEach((a) => a.addEventListener('pointerenter', () => imgs.forEach((im) => im.classList.toggle('is-on', im.dataset.pv === a.dataset.pv))));
});

/* ---------- объявление из админки ---------- */
const bar = document.querySelector('[data-announce]');
if (bar) announcement().then((a) => {
  if (!a || !String(a.text || '').trim()) return;
  const span = bar.querySelector('span'), link = bar.querySelector('a');
  span.textContent = a.text;
  if (a.link && /^(https:\/\/|#|[a-z0-9-]+\.html)/i.test(a.link)) { link.href = a.link; link.hidden = false; }
  bar.hidden = false;
});
