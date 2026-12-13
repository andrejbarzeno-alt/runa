// Вход, регистрация и скачивание только для вошедших (Supabase Auth + закрытое хранилище).
// Поля проверяет system.js (form.form): если он нашёл ошибки, он отменяет отправку, и мы ничего не делаем.
// Установщик лежит частями (см. auth-config.js): берём на каждую часть временную ссылку (10 минут),
// качаем по очереди с полосой прогресса и сохраняем одним файлом.
import cfg from './auth-config.js';

const box = document.querySelector('[data-auth]');
const ready = !!(cfg.url && cfg.anonKey);
let sb = null;
async function client() {
  if (!sb) {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    sb = createClient(cfg.url, cfg.anonKey);
  }
  return sb;
}

const $ = (s) => box.querySelector(s);
const out = $('[data-auth-out]'), inn = $('[data-auth-in]');
const dlStatus = $('[data-download-status]'), bar = $('[data-progress]'), dlBtn = $('[data-download]');
const mb = (n) => (n / 1048576).toFixed(0);

/** Сообщения Supabase — по-русски. */
function reason(e) {
  const m = String(e?.message || e || '');
  if (/already registered|already been registered/i.test(m)) return 'Этот адрес уже зарегистрирован. Откройте «Вход».';
  if (/invalid login credentials/i.test(m)) return 'Неверная почта или пароль.';
  if (/email not confirmed/i.test(m)) return 'Почта не подтверждена: откройте письмо от Runa и нажмите ссылку.';
  if (/password should be|weak/i.test(m)) return 'Пароль слишком простой: нужно от 8 символов, лучше с цифрами.';
  if (/rate limit|too many/i.test(m)) return 'Слишком много попыток. Подождите минуту и попробуйте снова.';
  if (/fetch|network/i.test(m)) return 'Нет связи с сервером. Проверьте интернет и попробуйте снова.';
  return 'Не получилось: ' + m;
}

function showIn(user) {
  out.hidden = !!user;
  inn.hidden = !user;
  if (user) $('[data-auth-user]').textContent = user.email || '';
}

async function download() {
  dlBtn.disabled = true; dlBtn.setAttribute('aria-busy', 'true');
  bar.hidden = false; bar.style.setProperty('--p', '0%');
  dlStatus.textContent = 'Готовлю скачивание…';
  try {
    const s = await client();
    const chunks = [];
    let got = 0;
    for (const part of cfg.parts) {
      const { data, error } = await s.storage.from(cfg.bucket).createSignedUrl(part, 600);
      if (error) throw error;
      const res = await fetch(data.signedUrl);
      if (!res.ok || !res.body) throw new Error('сервер ответил ' + res.status);
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value); got += value.length;
        bar.style.setProperty('--p', Math.min(100, got / cfg.size * 100).toFixed(1) + '%');
        dlStatus.textContent = `Скачано ${mb(got)} из ${mb(cfg.size)} МБ`;
      }
    }
    const url = URL.createObjectURL(new Blob(chunks, { type: 'application/octet-stream' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: cfg.fileName });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 120000);
    dlStatus.textContent = `Готово: «${cfg.fileName}» в папке загрузок. Запустите его, чтобы поставить Runa.`;
  } catch (e) {
    dlStatus.textContent = /not found|object not found/i.test(String(e?.message)) ? 'Файл установщика ещё не загружен на сервер. Попробуйте позже.' : reason(e);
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
