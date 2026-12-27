(function () {
  // 이어 보는 소식 — 홈 화면 카드. assets/follow.json을 읽어, 보고 있는 날짜 기준으로
  // 그날 새 소식이 있는 것을 먼저, 나머지는 다음 일정 순으로 보여 준다.
  const script = document.currentScript;
  const base = new URL('.', script.src);
  const appRoot = new URL('..', base);
  const src = new URL('follow.json', base);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const CAT = { financial: '파이낸셜', tech: '테크·AI', health: '헬스', realestate: '부동산', weather: '웨더', international: '인터내셔널', liquor: '리쿼', medpolicy: '의료', sports: '스포츠', parenting: '육아·교육' };
  const days = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
  const SHOW = 4; // 처음에 펼쳐 보일 수(오늘 새 소식이 먼저)
  const mdText = (d) => { const p = d.split('-'); return Number(p[1]) + '/' + Number(p[2]); };

  function shownDate() {
    const m = document.querySelector('#main');
    if (m && /^\d{4}-\d{2}-\d{2}$/.test((m.dataset && m.dataset.briefingDate) || '')) return m.dataset.briefingDate;
    const q = new URLSearchParams(location.search).get('date');
    return q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : null;
  }

  function link(u, date) {
    if (!u || !u.cat) return '';
    const url = new URL(u.cat + '/', appRoot);
    url.searchParams.set('date', u.on || u.date || date);
    if (u.id) url.hash = u.id;
    return url.href;
  }

  function card(data, date) {
    const list = (data.issues || []).map((it) => {
      if (it.since && it.since > date) return null;
      if (it.closed && it.closed.date < date) return null;
      const ups = (it.updates || []).filter((u) => u.date <= date).sort((a, b) => (a.date < b.date ? 1 : -1));
      const last = ups[0] || null;
      const today = !!(last && last.date === date);
      const nx = (it.next || []).filter((n) => n.date >= date).sort((a, b) => (a.date < b.date ? -1 : 1))[0] || null;
      const closedToday = !!(it.closed && it.closed.date === date);
      return { it, last, today, nx, closedToday };
    }).filter(Boolean);
    if (!list.length) return '';
    list.sort((a, b) => (b.today - a.today) || ((a.nx ? a.nx.date : '9') < (b.nx ? b.nx.date : '9') ? -1 : 1));
    const row = (x) => {
      const href = link(x.last, date);
      const state = x.closedToday ? '<span class="fw-st done">일단락</span>'
        : x.today ? '<span class="fw-st new">오늘 새 소식</span>'
        : '<span class="fw-st">' + (x.last ? days(x.last.date, date) + '일째 소식 없음' : '새 소식 없음') + '</span>';
      const body = x.closedToday ? (x.it.closed.text || '') : (x.last ? x.last.text : (x.it.why || ''));
      return '<li class="fw-row' + (x.today || x.closedToday ? ' is-new' : '') + '">' +
        '<div class="fw-top">' + state + '<span class="fw-cat">' + esc(CAT[x.it.cat] || '') + '</span></div>' +
        '<h3 class="fw-title">' + esc(x.it.title) + '</h3>' +
        (body ? '<p class="fw-body">' + (x.last && !x.today && !x.closedToday ? '<span class="fw-when">' + mdText(x.last.date) + '</span> ' : '') + md(body) + '</p>' : '') +
        '<div class="fw-foot">' + (x.nx && !x.closedToday ? '<span class="fw-next">다음 일정 <b>' + mdText(x.nx.date) + '</b> ' + esc(x.nx.text) + '</span>' : '<span></span>') +
        (href ? '<a class="fw-go" href="' + esc(href) + '">기사 보기</a>' : '') + '</div></li>';
    };
    const fresh = list.filter((x) => x.today || x.closedToday).length;
    return '<section class="follow-card" id="follow-card" aria-labelledby="follow-title">' +
      '<div class="fw-head"><h2 id="follow-title">이어 보는 소식</h2><span>' + list.length + '건' + (fresh ? ' · 오늘 새 소식 ' + fresh + '건' : '') + '</span></div>' +
      '<ol class="fw-list">' + list.slice(0, SHOW).map(row).join('') + '</ol>' +
      (list.length > SHOW ? '<details class="fw-more"><summary>나머지 ' + (list.length - SHOW) + '건 보기</summary><ol class="fw-list">' + list.slice(SHOW).map(row).join('') + '</ol></details>' : '') + '</section>';
  }

  let data = null;
  let drawn = '';
  function draw() {
    if (document.body.getAttribute('data-page') !== 'home' || !data) return;
    const date = shownDate();
    const host = document.querySelector('.home-feed');
    const feed = document.getElementById('feed');
    const slot = document.getElementById('follow-slot'); // 새 화면 틀: 분야 묶음 아래, 듣기 칸 옆 자리
    const old = document.getElementById('follow-card');
    if (!date) { if (old) old.remove(); drawn = ''; return; }
    if (!host || !feed) return;
    if (old && drawn === date && old.isConnected) return;
    const html = card(data, date);
    if (old) old.remove();
    drawn = date;
    if (!html) return;
    if (slot) slot.innerHTML = html; else feed.insertAdjacentHTML('beforebegin', html);
  }

  fetch(src.href, { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      data = d;
      let t = null;
      const run = () => { clearTimeout(t); t = setTimeout(draw, 40); };
      run();
      const watch = () => {
        ['app', 'main', 'feed', 'home-stack'].forEach((id) => {
          const el = document.getElementById(id);
          if (el && !el.dataset.fwWatch) { el.dataset.fwWatch = '1'; new MutationObserver(() => { watch(); run(); }).observe(el, { childList: true }); }
        });
      };
      watch();
      document.addEventListener('briefing-date-change', run);
      window.addEventListener('popstate', run);
    })
    .catch(() => {});
})();
