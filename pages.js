// Общее для кабинета и админки: показ блоков по состоянию входа, отправка форм, вход.
import { client, ready, reason } from './runa-auth.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const fmtDate = (iso, time = false) => iso ? new Date(iso).toLocaleString('ru-RU', time
  ? { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }
  : { day: 'numeric', month: 'long', year: 'numeric' }) : '—';

/** Показать блоки с data-gate="<state>": out — нужен вход, in — вошёл, deny — нет прав. */
export function gate(state) {
  $$('[data-gate]').forEach((el) => { el.hidden = el.dataset.gate !== state; });
}

/** Отправка формы: пропустить при ошибках полей (system.js), «Отправляю…», ошибка по-русски. */
export function onSubmit(form, run) {
  if (!form) return;
  const status = form.querySelector('[data-form-status]');
  const button = form.querySelector('[type="submit"]');
  form.addEventListener('submit', async (e) => {
    if (e.defaultPrevented) return;
    e.preventDefault();
    if (!ready) { status.textContent = 'Вход ещё не подключён. Загляните позже.'; return; }
    const wait = setTimeout(() => { status.textContent = 'Отправляю…'; }, 300);
    button.disabled = true; button.setAttribute('aria-busy', 'true');
    try {
      const msg = await run(await client(), form);
      clearTimeout(wait);
      status.textContent = msg || '';
    } catch (err) {
      clearTimeout(wait);
      status.textContent = reason(err);
    } finally {
      button.disabled = false; button.removeAttribute('aria-busy');
    }
  });
}

/** Подключает форму входа и следит за сессией: onUser(user | null). */
export function watchSession(onUser) {
  onSubmit($('[data-login]'), async (s, f) => {
    const { error } = await s.auth.signInWithPassword({ email: f.elements.email.value.trim(), password: f.elements.password.value });
    if (error) throw error;
    return '';
  });
  if (!ready) { onUser(null); return; }
  client().then(async (s) => {
    const { data } = await s.auth.getSession();
    let last = data.session?.user?.id ?? null;
    await onUser(data.session?.user ?? null);
    s.auth.onAuthStateChange((_ev, session) => {
      const id = session?.user?.id ?? null;
      if (id !== last) { last = id; onUser(session?.user ?? null); }
    });
  }).catch(() => { const l = $('[data-lead]'); if (l) l.textContent = 'Нет связи с сервером. Проверьте интернет и обновите страницу.'; gate('out'); });
}

/** Плавный счёт числа. */
export function countTo(el, to) {
  const fmt = new Intl.NumberFormat('ru-RU');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = fmt.format(to); return; }
  const t0 = performance.now(), dur = 1000;
  const step = (t) => { const k = Math.min(1, (t - t0) / dur); el.textContent = fmt.format(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
