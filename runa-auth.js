// Общее для главной и личного кабинета: клиент Supabase, сообщения об ошибках по-русски и скачивание установщика.
import cfg from './auth-config.js';

export { cfg };
export const ready = !!(cfg.url && cfg.anonKey);

let sb = null;
export async function client() {
  if (!sb) {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    sb = createClient(cfg.url, cfg.anonKey);
  }
  return sb;
}

/** Сообщения Supabase — по-русски. */
export function reason(e) {
  const m = String(e?.message || e || '');
  if (/already registered|already been registered/i.test(m)) return 'Этот адрес уже зарегистрирован. Откройте «Вход».';
  if (/invalid login credentials/i.test(m)) return 'Неверная почта или пароль.';
  if (/email not confirmed/i.test(m)) return 'Почта не подтверждена: откройте письмо от Runa и нажмите ссылку.';
  if (/should be different|same as the old/i.test(m)) return 'Новый пароль совпадает со старым.';
  if (/password should be|weak/i.test(m)) return 'Пароль слишком простой: нужно от 8 символов, лучше с цифрами.';
  if (/rate limit|too many/i.test(m)) return 'Слишком много попыток. Подождите минуту и попробуйте снова.';
  if (/not found|object not found/i.test(m)) return 'Файл установщика ещё не загружен на сервер. Попробуйте позже.';
  if (/fetch|network/i.test(m)) return 'Нет связи с сервером. Проверьте интернет и попробуйте снова.';
  return 'Не получилось: ' + m;
}

const mb = (n) => (n / 1048576).toFixed(0);

/** Админ ли вошедший (таблица admins, функция is_admin в Supabase). */
export async function isAdmin() {
  try {
    const { data, error } = await (await client()).rpc('is_admin');
    return !error && data === true;
  } catch { return false; }
}

/** Объявление на главной из настроек сайта (меняется в админке). */
export async function announcement() {
  try {
    const { data } = await (await client()).from('site_config').select('value').eq('key', 'announcement').maybeSingle();
    return data?.value ?? null;
  } catch { return null; }
}

/**
 * Качает части установщика по временным ссылкам (10 минут), сохраняет одним файлом
 * и отмечает скачивание в профиле (user_metadata: downloads, lastDownload, lastVersion).
 * onProgress(доля 0..1, текст) — для полосы и строки состояния.
 */
export async function downloadInstaller(onProgress) {
  const s = await client();
  const chunks = [];
  let got = 0;
  onProgress(0, 'Готовлю скачивание…');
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
      onProgress(Math.min(1, got / cfg.size), `Скачано ${mb(got)} из ${mb(cfg.size)} МБ`);
    }
  }
  const url = URL.createObjectURL(new Blob(chunks, { type: 'application/octet-stream' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: cfg.fileName });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 120000);
  try { await s.from('downloads').insert({ version: cfg.version }); } catch { /* для статистики, не обязательно */ }
  try {
    const { data } = await s.auth.getUser();
    const meta = data.user?.user_metadata ?? {};
    await s.auth.updateUser({ data: { downloads: (Number(meta.downloads) || 0) + 1, lastDownload: new Date().toISOString(), lastVersion: cfg.version } });
  } catch { /* отметка не обязательна */ }
  onProgress(1, `Готово: «${cfg.fileName}» в папке загрузок. Запустите его, чтобы поставить Runa.`);
}
