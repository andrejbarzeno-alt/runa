// Админ-панель: статистика (функция admin_stats), пользователи, объявление на сайте (site_config).
// Права проверяет база: admin_stats и запись в site_config работают только для аккаунтов из таблицы admins.
import { announcement, cfg, client, isAdmin, reason } from './runa-auth.js';
import { $, $$, countTo, fmtDate, gate, onSubmit, watchSession } from './pages.js';

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k != null)); return e; };
let users = [], sortKey = 'created_at', sortDir = -1;

async function show(u) {
  if (!u) { gate('out'); $('[data-lead]').textContent = 'Войдите аккаунтом администратора.'; return; }
  if (!(await isAdmin())) { gate('deny'); $('[data-lead]').textContent = 'Вы вошли как ' + (u.email || '') + '.'; return; }
  gate('in');
  $('[data-lead]').textContent = 'Вы вошли как ' + (u.email || '') + '. Данные Supabase, обновляются по кнопке.';
  $('[data-version]').textContent = cfg.version;
  await Promise.all([loadStats(), loadAnnouncement()]);
}

async function loadStats() {
  try {
    const { data, error } = await (await client()).rpc('admin_stats');
    if (error) throw error;
    $$('[data-k]').forEach((d) => countTo(d, Number(data[d.dataset.k]) || 0));
    $$('[data-k7]').forEach((d) => { d.textContent = '+' + (Number(data[d.dataset.k7]) || 0) + ' за 7 дней'; });
    drawChart(data.byDay || []);
    const vb = $('[data-versions]');
    vb.replaceChildren(...((data.byVersion || []).length ? data.byVersion.map((v) => el('tr', {}, el('td', { textContent: v.version }), el('td', { className: 'num', textContent: v.n })))
      : [el('tr', {}, el('td', { colSpan: 2, className: 'muted', textContent: 'Пока пусто' }))]));
    users = data.recent || [];
    renderUsers();
  } catch (e) { $('[data-lead]').textContent = reason(e); }
}

function drawChart(days) {
  const svg = $('[data-chart]');
  const W = 720, H = 220, pad = 24, n = Math.max(days.length, 1);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const max = Math.max(1, ...days.map((d) => Math.max(d.signups, d.downloads)));
  const bw = (W - pad * 2) / n;
  const ns = 'http://www.w3.org/2000/svg';
  const parts = [];
  days.forEach((d, i) => {
    const x = pad + i * bw;
    [['signups', '#a08672', 0], ['downloads', '#6f8a6a', 1]].forEach(([k, c, j]) => {
      const h = (d[k] / max) * (H - pad * 2);
      const r = document.createElementNS(ns, 'rect');
      r.setAttribute('x', String(x + j * (bw / 2) + 1)); r.setAttribute('width', String(Math.max(1, bw / 2 - 2)));
      r.setAttribute('y', String(H - pad)); r.setAttribute('height', '0'); r.setAttribute('rx', '2'); r.setAttribute('fill', c);
      const t = document.createElementNS(ns, 'title'); t.textContent = `${d.day}: ${k === 'signups' ? 'регистраций' : 'скачиваний'} ${d[k]}`; r.append(t);
      parts.push([r, h]);
    });
    if (i % 5 === 0 || i === n - 1) {
      const t = document.createElementNS(ns, 'text');
      t.setAttribute('x', String(x)); t.setAttribute('y', String(H - 6)); t.setAttribute('class', 'ax'); t.textContent = d.day.slice(5).split('-').reverse().join('.');
      parts.push([t, null]);
    }
  });
  svg.replaceChildren(...parts.map(([e]) => e));
  // столбики вырастают снизу: высота и y — через CSS, с переходом
  parts.forEach(([r, h], i) => {
    if (h == null) return;
    r.style.transition = `y .6s cubic-bezier(.2,.7,.2,1) ${i * 12}ms, height .6s cubic-bezier(.2,.7,.2,1) ${i * 12}ms`;
    requestAnimationFrame(() => requestAnimationFrame(() => { r.style.y = (H - pad - h) + 'px'; r.style.height = h + 'px'; }));
  });
}

function renderUsers() {
  const q = ($('[data-q]').value || '').trim().toLowerCase();
  const rows = users.filter((u) => !q || String(u.email || '').toLowerCase().includes(q))
    .sort((a, b) => (a[sortKey] > b[sortKey] ? 1 : a[sortKey] < b[sortKey] ? -1 : 0) * sortDir);
  $('[data-users]').replaceChildren(...(rows.length ? rows.map((u) => el('tr', {},
    el('td', { textContent: u.email || '—' }),
    el('td', { textContent: fmtDate(u.created_at, true) }),
    el('td', { textContent: fmtDate(u.last_sign_in_at, true) }),
    el('td', { className: 'num', textContent: u.downloads }),
    el('td', {}, u.steam ? el('a', { href: 'https://www.opendota.com/players/' + (String(u.steam).length >= 16 ? String(BigInt(u.steam) - 76561197960265728n) : u.steam), target: '_blank', rel: 'noopener', textContent: u.steam }) : '—')))
    : [el('tr', {}, el('td', { colSpan: 5, className: 'muted', textContent: q ? 'Никого не нашлось' : 'Пользователей пока нет' }))]));
}
$('[data-q]').addEventListener('input', renderUsers);
$$('[data-sort]').forEach((b) => b.addEventListener('click', () => {
  sortDir = sortKey === b.dataset.sort ? -sortDir : -1; sortKey = b.dataset.sort; renderUsers();
}));

async function loadAnnouncement() {
  const a = (await announcement()) || { text: '', link: '' };
  const f = $('[data-ann]');
  f.elements.text.value = a.text || ''; f.elements.link.value = a.link || '';
  preview();
}
function preview() {
  const f = $('[data-ann]');
  const t = f.elements.text.value.trim();
  $('[data-ann-preview]').textContent = t ? t + (f.elements.link.value.trim() ? ' · Подробнее' : '') : '';
  $('[data-ann-state]').textContent = t ? 'Включено' : 'Выключено';
}
$('[data-ann]').addEventListener('input', preview);
onSubmit($('[data-ann]'), async (s, f) => {
  const text = f.elements.text.value.trim(), link = f.elements.link.value.trim();
  if (link && !/^(https:\/\/|#|[a-z0-9-]+\.html)/i.test(link)) return 'Ссылка должна начинаться с https://, # или имени страницы.';
  const { error } = await s.from('site_config').upsert({ key: 'announcement', value: { text, link }, updated_at: new Date().toISOString() });
  if (error) throw error;
  preview();
  return text ? 'Сохранено: объявление уже на сайте.' : 'Объявление скрыто.';
});
$('[data-refresh]').addEventListener('click', loadStats);

// Демо для проверки вёрстки — только на локальном сервере (127.0.0.1/?demo), на сайте не срабатывает.
const demo = location.hostname === '127.0.0.1' && new URLSearchParams(location.search).has('demo');
if (demo) {
  gate('in'); $('[data-lead]').textContent = 'Демо-данные'; $('[data-version]').textContent = cfg.version;
  const byDay = Array.from({ length: 30 }, (_, i) => ({ day: new Date(Date.now() - (29 - i) * 864e5).toISOString().slice(0, 10), signups: Math.round(Math.random() * 8), downloads: Math.round(Math.random() * 6) }));
  $$('[data-k]').forEach((d) => countTo(d, d.dataset.k === 'users' ? 142 : 97));
  $$('[data-k7]').forEach((d) => { d.textContent = '+12 за 7 дней'; });
  drawChart(byDay);
  users = [{ email: 'player@mail.ru', created_at: '2026-12-13T16:14:37Z', last_sign_in_at: '2026-12-14T10:00:00Z', downloads: 3, steam: '86745912' }, { email: 'test@mail.ru', created_at: '2026-12-12T10:00:00Z', last_sign_in_at: null, downloads: 0, steam: null }];
  renderUsers();
  $('[data-versions]').replaceChildren(el('tr', {}, el('td', { textContent: '0.9.1' }), el('td', { className: 'num', textContent: '97' })));
  preview();
} else watchSession(show);
