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
    if (m && m.hasAttribute('data-briefing-date')) return m.dataset.briefingDate || null;
    const q = new URLSearchParams(location.search).get('date');
    return q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : null;
  }
  function href(x, date) {
    const u = new URL(x.cat + '/', appRoot);
    u.searchParams.set('date', date);
    if (x.id) u.hash = x.id;
    return u.href;
  }
  // Calendar slots are publication dates. Do not interpolate absent days,
  // coerce percentage changes into levels or mix a spot quote with a close.
  function market(date) {
    const end=Date.parse(date+'T00:00:00Z');
    if(!Number.isFinite(end))return '';
    const days=Array.from({length:14},(_,i)=>new Date(end-(13-i)*86400000).toISOString().slice(0,10));
    const series=[
      ['원·달러 주간 종가',/^원·달러 (?:\d{1,2}일 )?주간 종가$/,'원'],
      ['필라델피아 반도체',/^필라델피아 반도체(?: 지수)?$/,'pt'],
      ['나스닥 종합',/^나스닥 종합$/,'pt'],
      ['S&P500',/^S&P500$/,'pt'],
      ['다우',/^다우$/,'pt']
    ].map(([label,re,unit])=>{
      const points=[];
      days.forEach((day,i)=>{
        const items=Array.isArray(nums[day])?nums[day]:[];
        const matches=items.filter(x=>x?.cat==='financial'&&re.test(x.label));
        if(matches.length!==1)return;
        const item=matches[0],raw=String(item.value).trim();
        if((unit==='원')!==raw.endsWith('원'))return;
        const n=raw.replace(/원$/,'');
        if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(n))return;
        const value=Number(n.replace(/,/g,''));
        if(Number.isFinite(value)&&value>0)points.push({i,day,value,display:n+' '+unit,url:href(item,day)});
      });
      return {label,points,last:points[points.length-1]};
    });
    const index=series.slice(1).filter(s=>s.points.length>=2).sort((a,b)=>b.last.i-a.last.i||b.points.length-a.points.length)[0];
    function plot(s,name){
      if(!s||s.points.length<2){
        const last=s?.last;
        return '<div><b>'+esc(s?.label||name)+'</b><p>비교할 수치가 부족합니다.</p><small>'+(last?esc(last.day+' · '+last.display):'최근 14일 자료 없음')+'</small></div>';
      }
      const values=s.points.map(p=>p.value),min=Math.min(...values),max=Math.max(...values);
      const dots=s.points.map((p,k)=>{
        const x=6+p.i*16,y=min===max?25:44-38*(p.value-min)/(max-min),prior=s.points[k-1];
        const line=prior&&prior.i===p.i-1?'<line x1="'+(x-16)+'" y1="'+prior.y+'" x2="'+x+'" y2="'+y+'" stroke="currentColor" stroke-width="2"/>':'';
        p.y=y;
        return line+'<circle cx="'+x+'" cy="'+y+'" r="3.4" fill="currentColor"><title>'+esc(p.day+' '+p.display)+'</title></circle>';
      }).join('');
      const bound=n=>esc(n.toLocaleString('ko-KR',{maximumFractionDigits:6}));
      return '<div><b>'+s.label+'</b><p>'+esc(s.last.display)+' <small>'+s.last.day+' 발행</small></p>'
        +'<small>최저 '+bound(min)+' · 최고 '+bound(max)+'</small>'
        +'<svg aria-hidden="true" viewBox="0 0 220 50"><path d="M6 6H214 M6 25H214 M6 44H214" stroke="currentColor" stroke-opacity=".17" stroke-dasharray="2 3"/>'+dots+'</svg>'
        +'<small class="market-days"><span>'+days[0].slice(5)+'</span><span>'+date.slice(5)+'</span></small>'
        +'<details><summary>수치와 기사 · '+values.length+'건</summary>'+s.points.map(p=>'<a href="'+esc(p.url)+'">'+esc(p.day+' · '+p.display)+' ↗</a>').join('')+'</details></div>';
    }
    const fallback=series.slice(1).find(s=>s.last);
    return '<section class="public-market" aria-label="시장 지수와 환율"><h2>지수와 환율</h2><small>파이낸셜 발행일 기준 · '+days[0]+' ~ '+date+'<br>지표별 눈금은 서로 다르며, 자료가 없는 날은 비웠습니다.</small><div class="market-grid">'+plot(index||fallback,'주가 지수')+plot(series[0],'원·달러 주간 종가')+'</div></section>';
  }
  function drawNums() {
    if (page() !== 'home' || !nums) return;
    const date = shownDate();
    const cats = document.querySelector('.cat-rounds');
    const old = document.getElementById('key-numbers');
    if (old && old.dataset.date === date && old.isConnected) return;
    if (old) old.remove();
    const list = date && nums[date];
    if (!cats || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const tile = (x) => '<a class="kn-tile' + (x.tone ? ' kn-' + esc(x.tone) : '') + '"' + (x.cat ? ' data-cat="' + esc(x.cat) + '"' : '') + ' href="' + esc(href(x, date)) + '">' +
      '<span class="kn-label">' + esc(x.label) + '</span>' +
      '<b class="kn-value">' + (x.tone === 'up' ? '<i aria-label="상승">▲</i>' : x.tone === 'down' ? '<i aria-label="하락">▼</i>' : '') + esc(x.value) + '</b>' +
      (x.note ? '<span class="kn-note">' + esc(x.note) + '</span>' : '') + '</a>';
    const html = '<section id="key-numbers" class="key-numbers" data-date="' + esc(date) + '" aria-labelledby="kn-title"><h2 id="kn-title" class="kn-title">'+esc(date)+' 주요 수치</h2>'
      +(Array.isArray(list)&&list.length?'<div class="kn-grid">'+list.slice(0,4).map(tile).join('')+'</div>':'<p>해당 호의 주요 수치를 불러오지 못했습니다.</p>')+market(date)+'</section>';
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
  fetch(new URL('key-numbers.json', base).href, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((d) => { nums = d || {}; run(); }).catch(() => { nums = {}; run(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { watch(); run(); }); else { watch(); run(); }
  document.addEventListener('briefing-date-change', run);
  window.addEventListener('popstate', run);
})();
