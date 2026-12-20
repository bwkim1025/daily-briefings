(function () {
  // 읽기 도우미: 글자 크게(가+), 홈 맨 위 '오늘 숫자', 스포츠 점수 가리기.
  const script = document.currentScript;
  const base = new URL('.', script.src);
  const appRoot = new URL('..', base);
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const root = document.documentElement;
  const page = () => (document.body && document.body.dataset.page) || '';

  // ── 글자 크게 ─────────────────────────────────────────
  const TEXT_KEY = 'ddang-text-large';
  if (ls.get(TEXT_KEY) === '1') root.classList.add('text-l');
  function textButton() {
    const theme = document.getElementById('theme-toggle');
    if (!theme || document.getElementById('text-toggle')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'text-toggle'; b.className = 'icon-btn text-btn';
    const sync = () => { const on = root.classList.contains('text-l'); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? '글자 원래 크기로' : '글자 크게'); b.textContent = on ? '가−' : '가+'; };
    b.addEventListener('click', () => { root.classList.toggle('text-l'); ls.set(TEXT_KEY, root.classList.contains('text-l') ? '1' : '0'); sync(); });
    sync();
    theme.parentNode.insertBefore(b, theme);
  }

  // ── 오늘 숫자(홈) ──────────────────────────────────────
  let nums = null;
  function shownDate() {
    const m = document.querySelector('#main');
    if (m && /^\d{4}-\d{2}-\d{2}$/.test((m.dataset && m.dataset.briefingDate) || '')) return m.dataset.briefingDate;
    const q = new URLSearchParams(location.search).get('date');
    return q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : null;
  }
  function href(x, date) {
    const u = new URL(x.cat + '/', appRoot);
    u.searchParams.set('date', date);
    if (x.id) u.hash = x.id;
    return u.href;
  }
  function drawNums() {
    if (page() !== 'home' || !nums) return;
    const date = shownDate();
    const cats = document.querySelector('.cat-rounds');
    const old = document.getElementById('key-numbers');
    if (old && old.dataset.date === date && old.isConnected) return;
    if (old) old.remove();
    const list = date && nums[date];
    if (!cats || !list || !list.length) return;
    const tile = (x) => '<a class="kn-tile' + (x.tone ? ' kn-' + esc(x.tone) : '') + '"' + (x.cat ? ' data-cat="' + esc(x.cat) + '"' : '') + ' href="' + esc(href(x, date)) + '">' +
      '<span class="kn-label">' + esc(x.label) + '</span>' +
      '<b class="kn-value">' + (x.tone === 'up' ? '<i aria-label="상승">▲</i>' : x.tone === 'down' ? '<i aria-label="하락">▼</i>' : '') + esc(x.value) + '</b>' +
      (x.note ? '<span class="kn-note">' + esc(x.note) + '</span>' : '') + '</a>';
    const html = '<section id="key-numbers" class="key-numbers" data-date="' + esc(date) + '" aria-labelledby="kn-title"><h2 id="kn-title" class="kn-title">오늘 숫자</h2><div class="kn-grid">' + list.slice(0, 4).map(tile).join('') + '</div></section>';
    (document.getElementById('wx-top') || cats).insertAdjacentHTML('afterend', html);
  }

  // ── 스포츠 점수 가리기 ───────────────────────────────────
  const SCORE_KEY = 'ddang-show-scores';
  const SCORE = /(?<![\d.,–-])\d{1,3}\s?[–-]\s?\d{1,3}(?![\d.,%–-]|\s?(?:월|일|년|주|분|초|억|만|명|개|시|mm|kg|℃))/;
  const showing = () => ls.get(SCORE_KEY) === '1';
  function wrapScores(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const hits = [];
    while (walker.nextNode()) { const n = walker.currentNode; if (SCORE.test(n.nodeValue) && !n.parentNode.closest('.sc,.spoil-btn')) hits.push(n); }
    hits.forEach((n) => {
      const text = n.nodeValue;
      const re = new RegExp(SCORE.source, 'g');
      const frag = document.createDocumentFragment();
      let last = 0, m;
      while ((m = re.exec(text))) {
        if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        const s = document.createElement('span'); s.className = 'sc'; s.textContent = m[0]; frag.appendChild(s);
        last = m.index + m[0].length;
      }
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      n.parentNode.replaceChild(frag, n);
    });
    return hits.length > 0;
  }
  function spoilers() {
    const sportsPage = page() === 'sports';
    const scopes = [];
    if (sportsPage) document.querySelectorAll('#content .article, #content .one-liner').forEach((a) => scopes.push(a));
    if (page() === 'home') document.querySelectorAll('#follow-card .fw-item').forEach((a) => { if (/스포츠/.test((a.querySelector('.fw-cat') || a).textContent)) scopes.push(a); });
    scopes.forEach((a) => {
      if (a.dataset.spoilChecked) return;
      a.dataset.spoilChecked = '1';
      if (!wrapScores(a)) return;
      a.classList.add('spoil');
      const head = a.querySelector('.article-heading h3') || a.querySelector('.kicker') || a.firstElementChild;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'spoil-btn'; b.textContent = '결과 보기';
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); const open = a.classList.toggle('spoil-open'); b.textContent = open ? '결과 가리기' : '결과 보기'; });
      if (head) head.insertAdjacentElement('afterend', b);
    });
    root.classList.toggle('scores-hidden', !showing());
    if (sportsPage) bar();
  }
  function bar() {
    const content = document.getElementById('content');
    if (!content || document.getElementById('spoil-bar') || !content.querySelector('.spoil')) return;
    const first = content.querySelector('.category');
    if (!first) return;
    const d = document.createElement('div');
    d.id = 'spoil-bar'; d.className = 'spoil-bar';
    d.innerHTML = '<span>경기 결과를 가려 두었어요. 누르면 보입니다.</span><button type="button" aria-pressed="false">모두 보기</button>';
    const b = d.querySelector('button');
    const sync = () => { const on = showing(); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '다시 가리기' : '모두 보기'; d.querySelector('span').textContent = on ? '경기 결과가 모두 보입니다.' : '경기 결과를 가려 두었어요. 누르면 보입니다.'; root.classList.toggle('scores-hidden', !on); };
    b.addEventListener('click', () => { ls.set(SCORE_KEY, showing() ? '0' : '1'); sync(); });
    sync();
    first.parentNode.insertBefore(d, first);
  }

  let t = null;
  function run() { clearTimeout(t); t = setTimeout(() => { textButton(); drawNums(); spoilers(); }, 60); }
  const watch = () => {
    ['app', 'main', 'content', 'feed'].forEach((id) => {
      const el = document.getElementById(id);
      if (el && !el.dataset.rdWatch) { el.dataset.rdWatch = '1'; new MutationObserver(() => { watch(); run(); }).observe(el, { childList: true, subtree: id === 'content' }); }
    });
  };
  fetch(new URL('key-numbers.json', base).href, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((d) => { nums = d; run(); }).catch(() => {});
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { watch(); run(); }); else { watch(); run(); }
  document.addEventListener('briefing-date-change', run);
  window.addEventListener('popstate', run);
})();
