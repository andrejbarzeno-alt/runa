// Вход, регистрация и скачивание только для вошедших (Supabase Auth + закрытое хранилище).
// Поля проверяет system.js (form.form): если он нашёл ошибки, он отменяет отправку, и мы ничего не делаем.
import { client, downloadInstaller, ready, reason } from './runa-auth.js';

const box = document.querySelector('[data-auth]');
const $ = (s) => box.querySelector(s);
const out = $('[data-auth-out]'), inn = $('[data-auth-in]');
const dlStatus = $('[data-download-status]'), bar = $('[data-progress]'), dlBtn = $('[data-download]');
const navAccount = document.querySelector('[data-nav-account]');

function showIn(user) {
  out.hidden = !!user;
  inn.hidden = !user;
  if (user) $('[data-auth-user]').textContent = user.email || '';
  if (navAccount) navAccount.textContent = user ? 'Кабинет' : 'Войти';
}

async function download() {
  dlBtn.disabled = true; dlBtn.setAttribute('aria-busy', 'true');
  bar.hidden = false;
  try {
    await downloadInstaller((p, text) => { bar.style.setProperty('--p', (p * 100).toFixed(1) + '%'); dlStatus.textContent = text; });
  } catch (e) {
    dlStatus.textContent = reason(e);
  } finally {
    dlBtn.disabled = false; dlBtn.removeAttribute('aria-busy');
  }
}

box.querySelectorAll('form[data-auth-mode]').forEach((form) => {
  const status = form.querySelector('[data-form-status]');
  const button = form.querySelector('[type="submit"]');
  form.addEventListener('submit', async (e) => {
    if (e.defaultPrevented) return;   // system.js нашёл ошибки в полях
    e.preventDefault();
    if (!ready) { status.textContent = 'Вход ещё не подключён. Загляните позже.'; return; }
    const email = form.elements.email.value.trim(), password = form.elements.password.value;
    const wait = setTimeout(() => { status.textContent = 'Отправляю…'; }, 300);
    button.disabled = true; button.setAttribute('aria-busy', 'true');
    try {
      const s = await client();
      const r = form.dataset.authMode === 'signup'
        ? await s.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname + '#download' } })
        : await s.auth.signInWithPassword({ email, password });
      clearTimeout(wait);
      if (r.error) throw r.error;
      if (!r.data.session) { status.textContent = 'Мы отправили письмо на ' + email + '. Нажмите в нём ссылку, и скачивание откроется здесь.'; return; }
      status.textContent = '';
      showIn(r.data.session.user);
      download();
    } catch (err) {
      clearTimeout(wait);
      status.textContent = reason(err);
    } finally {
      button.disabled = false; button.removeAttribute('aria-busy');
    }
  });
});

dlBtn.addEventListener('click', download);
$('[data-logout]').addEventListener('click', async () => {
  try { await (await client()).auth.signOut(); } catch { /* всё равно показываем форму */ }
  dlStatus.textContent = ''; bar.hidden = true; showIn(null);
});

if (ready) {
  client().then(async (s) => {
    const { data } = await s.auth.getSession();
    showIn(data.session?.user ?? null);
    s.auth.onAuthStateChange((_ev, session) => showIn(session?.user ?? null));
  }).catch(() => { /* сеть недоступна: остаётся форма */ });
}
