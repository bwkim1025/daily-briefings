/* 내 기록 칸: 연결한 기기에서만 헬스·리쿼 화면 맨 위와 홈의 두 분야 묶음에 한 칸을 더한다.
   이 저장소는 공개라 여기에는 개인 기록도, 기록의 종류를 짐작할 말도 적지 않는다.
   보이는 글과 숫자는 모두 비공개 서버가 만들어 주고, 이 파일은 받은 것을 그리기만 한다.
   기기 키가 없으면 아무것도 부르지 않고 아무것도 그리지 않는다(지금 화면 그대로). */
(function (scope) {
  'use strict';
  const API = 'https://ddang-mine.bwkim1025.workers.dev', KEY = 'ddang-mine-key', PAGES = ['health', 'liquor'];
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TONES = ['rest', 'plain', 'unsure', 'empty'], tone = t => (TONES.includes(t) ? t : 'plain');
  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  const clauses = t => String(t).split(/(?<=,)\s+/).map(x => '<span>' + esc(x) + '</span>').join(' '); // 쉼표 뒤에서만 줄이 갈리게
  const mark = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>';

  function strip(s) {
    if (!s || !Array.isArray(s.days) || !s.days.length) return '';
    const day = d => '<li class="' + (d.level === null ? (d.today ? 'is-open' : 'is-none') : 'is-' + Math.max(0, Math.min(3, Number(d.level) || 0))) + (d.today ? ' is-today' : '') + '"><em aria-hidden="true">' + esc(d.mark) + '</em><span class="mine-b" aria-hidden="true"><i></i><i></i><i></i></span><b aria-hidden="true">' + esc(d.top) + '</b><small class="num" aria-hidden="true">' + esc(d.sub) + '</small><span class="sr-only">' + esc(d.say) + '</span></li>';
    return '<div class="mine-w"><ol>' + s.days.map(day).join('') + '</ol><p>' + esc(s.note) + '</p></div>';
  }
  const facts = list => Array.isArray(list) && list.length ? '<dl class="mine-f" data-n="' + list.length + '">' + list.map(f => '<div><dt>' + esc(f.k) + '</dt><dd class="num">' + esc(f.v) + '</dd><dd class="mine-fs num">' + (esc(f.s) || '&nbsp;') + '</dd></div>').join('') + '</dl>' : '';
  const ask = a => a && Array.isArray(a.options) ? '<div class="mine-a"><p>' + esc(a.text) + '</p><div>' + a.options.map(o => '<button class="tap" type="button" data-mine="' + esc(o.id) + '" data-day="' + esc(o.date) + '">' + esc(o.label) + '</button>').join('') + '</div></div>' : '';
  const bottle = b => b ? '<div class="mine-o"><b>' + esc(b.name) + '</b><p class="num">' + esc(b.sub) + '</p><p class="num">' + [b.when, b.qty].filter(Boolean).map(t => '<span>' + esc(t) + '</span>').join('') + '</p></div>' : '';
  const why = w => w ? '<details class="mine-y"><summary>' + esc(w.title) + '</summary><p>' + esc(w.text) + '</p>' + (w.link && /^https:\/\/doi\.org\//.test(w.link.url) ? '<a href="' + esc(w.link.url) + '" target="_blank" rel="noopener noreferrer">' + esc(w.link.text) + '</a>' : '') + '</details>' : '';
  const label = '<div class="mine-k">' + mark + '<b>내 기록</b><small>연결한 기기에서만 보여요</small></div>';

  function panel(cat, p) {
    return '<section class="card sec wide mine mine-' + cat + ' t-' + tone(p.tone) + '" id="mine" aria-label="내 기록"><div class="mine-g"><div class="mine-l">' + label + '<h2>' + esc(p.title) + '</h2>' + (p.lines || []).map(t => '<p class="mine-s">' + clauses(t) + '</p>').join('') + '</div>' + (strip(p.strip) || bottle(p.bottle)) + facts(p.facts) + '</div>' + ask(p.ask) + why(p.why) + '</section>';
  }
  const row = (cat, h, url) => '<a class="mine-h mine-' + cat + ' t-' + tone(h.tone) + ' tap" href="' + esc(url) + '">' + mark + '<b>' + esc(h.title) + '</b>' + (h.sub ? '<small class="num">' + esc(h.sub) + '</small>' : '') + '</a>';
  const failed = '<section class="card sec wide mine t-empty" id="mine" aria-label="내 기록"><div class="mine-a"><p>내 기록을 불러오지 못했어요</p><div><button class="tap" type="button" data-mine="retry">다시</button></div></div></section>';

  const api = { panel, row, esc };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  const store = { get() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }, set(v) { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) { /* 저장이 막힌 기기는 연결하지 않는다 */ } } };
  // 연결: 비공개 연결 화면이 #mine=<키>를 붙여 보낸다. 받자마자 저장하고 주소에서 지운다(이 뒷부분은 서버로 가지 않는다).
  const linked = /^#mine=([A-Za-z0-9_-]{32,128}|off)$/.exec(location.hash);
  if (linked) { store.set(linked[1] === 'off' ? '' : linked[1]); history.replaceState(history.state, '', location.pathname + location.search); }

  const demo = scope.DDANG_MINE || null; // 미리보기 틀에서만 쓴다. 운영 앱에는 없다.
  let data = null, bad = false, busy = null, at = 0;
  async function call(path, body) {
    if (demo) return demo(path, body);
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 7000);
    try {
      const r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: Object.assign({ authorization: 'Bearer ' + store.get() }, body ? { 'content-type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: stop.signal });
      if (r.status === 401) { store.set(''); return null; } // 끊긴 기기: 칸을 거둔다
      if (!r.ok) throw Error(String(r.status));
      return await r.json();
    } finally { clearTimeout(timer); }
  }
  const load = force => busy || (!force && data && Date.now() - at < 300000 ? Promise.resolve() : busy = call('/v1/today').then(d => { data = d; bad = false; at = Date.now(); }).catch(() => { bad = !data; }).then(() => { busy = null; }));
  // 지난 호를 넘겨 볼 때는 오늘 이야기를 붙이지 않는다. 새 글이 며칠 없는 분야는 가장 새 호에 붙인다.
  const base = new URL('..', document.currentScript.src), today = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  let newest = null;
  const index = () => newest || (newest = fetch(new URL('assets/briefing-index.json', base).href, { cache: 'no-cache' }).then(r => r.json()).then(j => j.categories || {}).catch(() => { newest = null; return {}; }));
  async function current(page) {
    const el = document.getElementById('main'), shown = (el && el.dataset.briefingDate) || '';
    if (!DATE.test(shown) || shown >= today()) return true;
    const cats = await index(), last = page === 'home' ? Object.values(cats).map(d => d[0] || '').sort().pop() : (cats[page] || [])[0];
    return !!last && shown >= last;
  }

  async function draw() {
    const page = document.body.dataset.page, on = (demo || store.get()) && await current(page);
    if (document.body.dataset.page !== page) return; // 기다리는 사이 다른 화면으로 갔다
    document.querySelectorAll('#mine,.mine-h').forEach(el => el.remove());
    if (!on) return;
    if (PAGES.includes(page)) {
      const story = document.getElementById('todays-story'), html = data && data[page] ? panel(page, data[page]) : bad ? failed : '';
      if (story && html) story.insertAdjacentHTML('beforebegin', html);
    } else if (page === 'home' && data && data.home) PAGES.forEach(cat => {
      const head = document.querySelector('#card-' + cat + ':not(.is-loading) .cb-h'), link = head && head.querySelector('h2 a');
      if (link && data.home[cat]) head.insertAdjacentHTML('afterend', row(cat, data.home[cat], link.href));
    });
  }
  const run = force => { if (demo || store.get()) load(force).then(draw); else draw(); };
  document.addEventListener('briefing-content-change', () => run(false));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && data && Date.now() - at > 300000) run(true); });
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-mine]'); if (!b) return;
    if (b.dataset.mine === 'retry') { run(true); return; }
    const box = b.closest('.mine-a'), say = box.querySelector('p');
    box.querySelectorAll('button').forEach(x => { x.disabled = true; });
    call('/v1/act', { date: b.dataset.day, undo: b.dataset.mine === 'undo' }).then(d => { data = d; at = Date.now(); draw(); }).catch(() => { say.textContent = '저장하지 못했어요. 다시 눌러 주세요.'; box.querySelectorAll('button').forEach(x => { x.disabled = false; }); });
  });
  scope.DDANG_MINE_REFRESH = () => run(true);
})(typeof window !== 'undefined' ? window : globalThis);
