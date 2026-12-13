// Личный кабинет: обзор и скачивание, статистика Dota (OpenDota по Steam ID), история скачиваний, настройки.
import { cfg, client, downloadInstaller, isAdmin, reason } from './runa-auth.js';
import { $, $$, countTo, fmtDate, gate, onSubmit, watchSession } from './pages.js';

const MEDALS = ['', 'Рекрут', 'Страж', 'Рыцарь', 'Герой', 'Легенда', 'Властелин', 'Божество', 'Титан'];
const OD = 'https://api.opendota.com/api';

/** Steam ID: 64-битный (7656…) переводим в номер аккаунта Dota, как на OpenDota. */
function accountId(v) {
  const s = String(v || '').trim();
  if (!/^\d{5,20}$/.test(s)) return null;
  return s.length >= 16 ? String(BigInt(s) - 76561197960265728n) : s;
}
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k != null)); return e; };

let user = null;

async function show(u) {
  user = u;
  if (!u) { gate('out'); $('[data-lead]').textContent = 'Войдите тем же аккаунтом, что и на главной.'; return; }
  gate('in');
  const m = u.user_metadata ?? {};
  $('[data-lead]').textContent = 'Вы вошли как ' + (u.email || 'игрок') + '.';
  $('[data-initial]').textContent = (u.email || 'R')[0].toUpperCase();
  $('[data-email]').textContent = u.email || '';
  $('[data-version]').textContent = cfg.version;
  countTo($('[data-downloads]'), Number(m.downloads) || 0);
  $('[data-last]').textContent = m.lastVersion || '—';
  $('[data-since]').textContent = fmtDate(u.created_at);
  const steam = $('[data-steam]').elements.steam;
  if (document.activeElement !== steam) steam.value = m.steam || '';
  isAdmin().then((a) => { $('[data-admin]').hidden = !a; });
  loadHistory();
  loadDota(m.steam);
}

async function loadHistory() {
  const body = $('[data-history]');
  try {
    const { data, error } = await (await client()).from('downloads').select('version, created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50);
    if (error) throw error;
    body.replaceChildren(...(data.length ? data.map((r) => el('tr', {}, el('td', { textContent: fmtDate(r.created_at, true) }), el('td', { textContent: r.version })))
      : [el('tr', {}, el('td', { colSpan: 2, className: 'muted', textContent: 'Вы ещё ничего не скачивали.' }))]));
  } catch (e) { body.replaceChildren(el('tr', {}, el('td', { colSpan: 2, className: 'muted', textContent: reason(e) }))); }
}

let heroes = null;
async function heroNames() {
  if (heroes) return heroes;
  try { heroes = new Map((await (await fetch(OD + '/heroes')).json()).map((h) => [h.id, h.localized_name])); } catch { heroes = new Map(); }
  return heroes;
}

async function loadDota(steam) {
  const box = $('[data-dota]');
  const id = accountId(steam);
  if (!id) { box.replaceChildren(el('p', { className: 'muted', textContent: 'Укажите Steam ID во вкладке «Настройки», и здесь появится ваша статистика.' })); return; }
  box.replaceChildren(el('p', { className: 'muted', textContent: 'Загружаю статистику OpenDota…' }));
  try {
    const [p, wl, recent, names] = await Promise.all([
      fetch(`${OD}/players/${id}`).then((r) => r.json()),
      fetch(`${OD}/players/${id}/wl`).then((r) => r.json()),
      fetch(`${OD}/players/${id}/recentMatches`).then((r) => r.json()),
      heroNames(),
    ]);
    const prof = p?.profile;
    if (!prof) { box.replaceChildren(el('p', { className: 'muted', textContent: 'OpenDota не знает этот аккаунт или профиль скрыт. В Dota: Настройки → Общедоступная история матчей.' })); return; }
    const total = (wl.win || 0) + (wl.lose || 0);
    const rate = total ? wl.win / total : 0;
    const tier = Number(p.rank_tier) || 0;
    const rank = tier ? MEDALS[Math.floor(tier / 10)] + (tier % 10 ? ' ' + (tier % 10) : '') : 'без ранга';
    const ns = 'http://www.w3.org/2000/svg';
    const ring = document.createElementNS(ns, 'svg');
    ring.setAttribute('viewBox', '0 0 120 120'); ring.setAttribute('class', 'ring'); ring.setAttribute('role', 'img'); ring.setAttribute('aria-label', 'Винрейт ' + Math.round(rate * 100) + '%');
    ring.innerHTML = '<circle class="bg" cx="60" cy="60" r="50"/><circle class="fg" cx="60" cy="60" r="50"/><text x="60" y="62"></text>';
    ring.querySelector('text').textContent = Math.round(rate * 100) + '%';
    const list = el('ul', { className: 'matches' });
    (Array.isArray(recent) ? recent.slice(0, 10) : []).forEach((m, i) => {
      const win = (m.player_slot < 128) === m.radiant_win;
      const li = el('li', { className: win ? 'w' : '' },
        el('i', { ariaHidden: 'true' }),
        el('span', {}, el('b', { textContent: names.get(m.hero_id) || 'Герой ' + m.hero_id }), el('span', { className: 'muted', textContent: ' · ' + (m.game_mode === 19 ? 'Балаган безумия · ' : m.game_mode === 23 ? 'турбо · ' : '') + (win ? 'победа' : 'поражение') + ' · ' + Math.round(m.duration / 60) + ' мин' })),
        el('span', { className: 'num', textContent: m.game_mode === 19 ? `${m.last_hits ?? 0} добито` : `${m.kills}/${m.deaths}/${m.assists}` }),
        el('a', { href: 'https://www.opendota.com/matches/' + m.match_id, textContent: 'Матч', target: '_blank', rel: 'noopener' }));
      li.style.setProperty('--d', i * 60 + 'ms');
      list.append(li);
    });
    const who = el('div', { className: 'dota-who' },
      prof.avatarmedium ? el('img', { src: prof.avatarmedium, alt: '', width: 56, height: 56 }) : null,
      el('div', {}, el('h2', { textContent: prof.personaname || 'Игрок' }), el('p', { className: 'muted', textContent: `Ранг: ${rank} · ${total} матчей · ${wl.win || 0} побед` })));
    box.replaceChildren(
      el('div', { className: 'dota-top' }, ring, who, el('a', { className: 'btn btn--secondary', href: 'https://www.opendota.com/players/' + id, target: '_blank', rel: 'noopener', textContent: 'Профиль на OpenDota' })),
      el('h2', { textContent: 'Последние матчи' }),
      list.children.length ? list : el('p', { className: 'muted', textContent: 'Нет недавних матчей.' }));
    requestAnimationFrame(() => requestAnimationFrame(() => ring.style.setProperty('--v', String(rate))));
    // кольцо в SVG: переменная должна дойти до circle
    ring.querySelector('.fg').style.strokeDashoffset = '';
  } catch {
    box.replaceChildren(el('p', { className: 'muted', textContent: 'OpenDota сейчас не отвечает. Попробуйте позже.' }));
  }
}

onSubmit($('[data-steam]'), async (s, f) => {
  const v = f.elements.steam.value.trim();
  const { data, error } = await s.auth.updateUser({ data: { steam: v } });
  if (error) throw error;
  show(data.user);
  return v ? 'Сохранено. Статистика — во вкладке «Статистика Dota».' : 'Steam ID удалён.';
});
onSubmit($('[data-pass]'), async (s, f) => {
  const { error } = await s.auth.updateUser({ password: f.elements.password.value });
  if (error) throw error;
  f.reset();
  return 'Пароль изменён.';
});

const dlBtn = $('[data-download]'), bar = $('[data-progress]'), dlStatus = $('[data-download-status]');
dlBtn.addEventListener('click', async () => {
  dlBtn.disabled = true; dlBtn.setAttribute('aria-busy', 'true');
  bar.hidden = false;
  try {
    await downloadInstaller((p, text) => { bar.style.setProperty('--p', (p * 100).toFixed(1) + '%'); dlStatus.textContent = text; });
    const { data } = await (await client()).auth.getUser();
    if (data.user) show(data.user);
  } catch (e) { dlStatus.textContent = reason(e); }
  finally { dlBtn.disabled = false; dlBtn.removeAttribute('aria-busy'); }
});
$('[data-logout]').addEventListener('click', async () => {
  try { await (await client()).auth.signOut(); } catch { /* всё равно показываем вход */ }
  dlStatus.textContent = ''; bar.hidden = true; show(null);
});
// вкладку можно открыть ссылкой: account.html#dota
const tab = { '#dota': 't-dota', '#downloads': 't-dl', '#settings': 't-set' }[location.hash];
if (tab) setTimeout(() => document.getElementById(tab)?.click(), 0);

// Демо для проверки вёрстки — только на локальном сервере (127.0.0.1/?demo), на сайте не срабатывает.
const demo = location.hostname === '127.0.0.1' && new URLSearchParams(location.search).has('demo');
if (demo) {
  user = { id: 'demo', email: 'player@mail.ru', created_at: '2026-12-13T16:14:37Z', user_metadata: { downloads: 3, lastVersion: '0.9.1', steam: '86745912' } };
  gate('in'); $('[data-lead]').textContent = 'Демо: player@mail.ru'; $('[data-version]').textContent = cfg.version;
  countTo($('[data-downloads]'), 3); $('[data-last]').textContent = '0.9.1'; $('[data-since]').textContent = fmtDate(user.created_at);
  $('[data-history]').replaceChildren(el('tr', {}, el('td', { textContent: fmtDate('2026-12-13T18:00:00Z', true) }), el('td', { textContent: '0.9.1' })));
  loadDota('86745912');
} else watchSession(show);
