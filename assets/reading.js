(function () {
  // 읽기 도우미: 글자 크게(가+), 스포츠 점수 가리기.
  // ('오늘 숫자'는 2026-12-25 새 화면 틀에서 assets/briefings.js가 홈 카드로 그린다. 자료는 그대로 assets/key-numbers.json.)
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const root = document.documentElement;
  const page = () => (document.body && document.body.dataset.page) || '';

  // ── 글자 크게 ─────────────────────────────────────────
  // 화면 어디에 있든 data-act="big" 단추가 켜고 끈다(모바일 위쪽 '가+', PC 왼쪽 '가+ 크게'). 고른 값은 기기에 기억한다.
  const TEXT_KEY = 'ddang-text-large';
  if (ls.get(TEXT_KEY) === '1') root.classList.add('text-l');
  function syncText() {
    const on = root.classList.contains('text-l');
    document.querySelectorAll('[data-act="big"]').forEach((b) => b.setAttribute('aria-pressed', String(on)));
    document.dispatchEvent(new CustomEvent('ddang-text-change'));
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-act="big"]');
    if (!b) return;
    root.classList.toggle('text-l');
    ls.set(TEXT_KEY, root.classList.contains('text-l') ? '1' : '0');
    syncText();
  });

  // ── 스포츠 점수 가리기 ───────────────────────────────────
  const SCORE_KEY = 'ddang-show-scores';
  const SCORE = /(?<![\d.,:–-])\d{1,3}\s?[–-]\s?\d{1,3}(?![\d.,%:–-]|\s?(?:월|일|년|주|분|초|억|만|명|개|시|mm|kg|℃))/;
  const showing = () => ls.get(SCORE_KEY) === '1';
  function wrapScores(el, only) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const hits = [];
    while (walker.nextNode()) { const n = walker.currentNode; if (SCORE.test(n.nodeValue) && !n.parentNode.closest('.sc,.spoil-btn,.pl-item-btn,time') && (!only || n.parentNode.closest(only))) hits.push(n); }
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
    // 스포츠 글이 보이는 모든 곳: 분야 화면의 기사·마지막 한 줄, 홈의 스포츠 묶음·한 줄, 넓은 PC의 읽는 자리, 이어 보는 소식의 스포츠 줄.
    const scopes = Array.from(document.querySelectorAll('.article[data-cat="sports"], .story[data-cat="sports"], .one-liner[data-cat="sports"], .reader-art[data-cat="sports"], .flow-item[data-cat="sports"]'));
    document.querySelectorAll('#follow-card .fw-row').forEach((a) => { if (/스포츠/.test((a.querySelector('.fw-cat') || a).textContent)) scopes.push(a); });
    // 일정 칸의 메모('종료, ○○ 123–113 승')에도 결과가 적힌다: 스포츠 일정 묶음(홈)과 스포츠 화면의 일정 칸도 같이 가린다.
    document.querySelectorAll('.sched-group[data-category="sports"]').forEach((a) => scopes.push(a));
    if (page() === 'sports') document.querySelectorAll('#content .sched-page').forEach((a) => scopes.push(a));
    scopes.forEach((a) => {
      if (a.dataset.spoilChecked) return;
      a.dataset.spoilChecked = '1';
      const sched = a.matches('.sched-group, .sched-page'); // 일정 칸은 메모(small)만 본다: '03:00–12:30' 같은 시각 범위는 점수가 아니다
      if (!wrapScores(a, sched ? '.sch small:not(.more)' : '')) return;
      a.classList.add('spoil');
      if (sched) a.classList.add('sched-spoil');
      const head = a.querySelector(':scope > .sec-h, :scope > h3') || a.querySelector('.article-heading h3') || a.querySelector('.rd-t') || a.querySelector('.lead-t') || a.querySelector('.fw-title') || a.querySelector('.kicker') || a.firstElementChild;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'spoil-btn'; b.textContent = '결과 보기';
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); const open = a.classList.toggle('spoil-open'); b.textContent = open ? '결과 가리기' : '결과 보기'; });
      if (head) head.insertAdjacentElement('afterend', b); else a.appendChild(b);
    });
    // 제목만 옮겨 보여 주는 곳(분야 화면 아래 '다른 분야' 카드의 스포츠 줄, 하늘 아래 머리기사 줄)은 단추 없이 점수만 가린다.
    document.querySelectorAll('#cat-side .oth a[href*="/sports/"], .forme .fm[data-open^="sports|"]').forEach((a) => {
      if (a.dataset.spoilChecked) return;
      a.dataset.spoilChecked = '1';
      if (wrapScores(a)) a.classList.add('spoil');
    });
    root.classList.toggle('scores-hidden', !showing());
    if (page() === 'sports') bar();
  }
  function bar() {
    const content = document.getElementById('content');
    if (!content || document.getElementById('spoil-bar') || !content.querySelector('.spoil')) return;
    const slot = document.getElementById('spoil-slot');
    const first = content.querySelector('.category');
    if (!slot && !first) return;
    const d = document.createElement('div');
    d.id = 'spoil-bar'; d.className = 'spoil-bar';
    d.innerHTML = '<span>경기 결과를 가려 두었어요. 누르면 보입니다.</span><button type="button" aria-pressed="false">모두 보기</button>';
    const b = d.querySelector('button');
    const sync = () => { const on = showing(); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '다시 가리기' : '모두 보기'; d.querySelector('span').textContent = on ? '경기 결과가 모두 보입니다.' : '경기 결과를 가려 두었어요. 누르면 보입니다.'; root.classList.toggle('scores-hidden', !on); };
    b.addEventListener('click', () => { ls.set(SCORE_KEY, showing() ? '0' : '1'); sync(); });
    sync();
    if (slot) slot.appendChild(d); else first.parentNode.insertBefore(d, first);
  }

  let t = null;
  function run() { clearTimeout(t); t = setTimeout(() => { spoilers(); }, 60); }
  const watch = () => {
    ['app', 'main', 'content', 'feed', 'reader', 'follow-slot'].forEach((id) => {
      const el = document.getElementById(id);
      if (el && !el.dataset.rdWatch) { el.dataset.rdWatch = '1'; new MutationObserver(() => { watch(); run(); }).observe(el, { childList: true, subtree: id === 'content' }); }
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { watch(); run(); }); else { watch(); run(); }
  document.addEventListener('briefing-date-change', run);
  document.addEventListener('briefing-content-change', () => { watch(); run(); });
  window.addEventListener('popstate', run);
})();
