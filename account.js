// Личный кабинет: вход, скачивание последней версии, Steam ID и смена пароля.
// Поля проверяет system.js (form.form): если он нашёл ошибки, он отменяет отправку.
import { cfg, client, downloadInstaller, ready, reason } from './runa-auth.js';

const $ = (s) => document.querySelector(s);
const lead = $('[data-acc-lead]'), out = $('[data-acc-out]'), inn = $('[data-acc-in]');
const dlBtn = $('[data-download]'), bar = $('[data-progress]'), dlStatus = $('[data-download-status]');
const date = (iso) => iso ? new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }) : '—';

/** Steam ID: 64-битный (7656…) переводим в номер аккаунта Dota, как на OpenDota. */
function accountId(v) {
  const s = String(v || '').trim();
  if (!/^\d{5,20}$/.test(s)) return null;
  return s.length >= 16 ? String(BigInt(s) - 76561197960265728n) : s;
}

function show(user) {
  out.hidden = !!user;
  inn.hidden = !user;
  if (!user) { lead.textContent = ready ? 'Войдите тем же аккаунтом, что и на главной.' : 'Вход ещё не подключён. Загляните позже.'; return; }
  const m = user.user_metadata ?? {};
  lead.textContent = 'Вы вошли как ' + (user.email || 'игрок') + '.';
  $('[data-acc-email]').textContent = user.email || '';
  $('[data-acc-version]').textContent = cfg.version;
  $('[data-acc-downloads]').textContent = String(Number(m.downloads) || 0);
  $('[data-acc-last]').textContent = m.lastVersion ? m.lastVersion : '—';
  $('[data-acc-since]').textContent = date(user.created_at);
  const steam = $('[data-acc-steam]').elements.steam;
  if (document.activeElement !== steam) steam.value = m.steam || '';
  const id = accountId(m.steam);
  const od = $('[data-acc-od]');
  od.hidden = !id;
  if (id) od.href = 'https://www.opendota.com/players/' + id;
}

/** Отправка формы с общими правилами: пропустить при ошибках полей, показать «Отправляю…», ошибку по-русски. */
function onSubmit(form, run) {
  const status = form.querySelector('[data-form-status]');
  const button = form.querySelector('[type="submit"]');
  form.addEventListener('submit', async (e) => {
    if (e.defaultPrevented) return;
    e.preventDefault();
    if (!ready) { status.textContent = 'Вход ещё не подключён. Загляните позже.'; return; }
    const wait = setTimeout(() => { status.textContent = 'Отправляю…'; }, 300);
    button.disabled = true; button.setAttribute('aria-busy', 'true');
    try {
      const msg = await run(await client());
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

onSubmit($('[data-acc-login]'), async (s) => {
  const f = $('[data-acc-login]');
  const { error } = await s.auth.signInWithPassword({ email: f.elements.email.value.trim(), password: f.elements.password.value });
  if (error) throw error;
  return '';
});

onSubmit($('[data-acc-steam]'), async (s) => {
  const v = $('[data-acc-steam]').elements.steam.value.trim();
  const { data, error } = await s.auth.updateUser({ data: { steam: v } });
  if (error) throw error;
  show(data.user);
  return v ? 'Сохранено.' : 'Steam ID удалён.';
});

onSubmit($('[data-acc-pass]'), async (s) => {
  const f = $('[data-acc-pass]');
  const { error } = await s.auth.updateUser({ password: f.elements.password.value });
  if (error) throw error;
  f.reset();
  return 'Пароль изменён.';
});

dlBtn.addEventListener('click', async () => {
  dlBtn.disabled = true; dlBtn.setAttribute('aria-busy', 'true');
  bar.hidden = false;
  try {
    await downloadInstaller((p, text) => { bar.style.setProperty('--p', (p * 100).toFixed(1) + '%'); dlStatus.textContent = text; });
    const { data } = await (await client()).auth.getUser();
    if (data.user) show(data.user);
  } catch (e) {
    dlStatus.textContent = reason(e);
  } finally {
    dlBtn.disabled = false; dlBtn.removeAttribute('aria-busy');
  }
});

$('[data-logout]').addEventListener('click', async () => {
  try { await (await client()).auth.signOut(); } catch { /* всё равно показываем вход */ }
  dlStatus.textContent = ''; bar.hidden = true; show(null);
});

if (ready) {
  client().then(async (s) => {
    const { data } = await s.auth.getSession();
    show(data.session?.user ?? null);
    s.auth.onAuthStateChange((_ev, session) => show(session?.user ?? null));
  }).catch(() => { lead.textContent = 'Нет связи с сервером. Проверьте интернет и обновите страницу.'; out.hidden = false; });
} else show(null);
