(function () {
  // 땡이네 듣기 v2 — 뉴스·공부 공용 재생기.
  // episode.chapters가 있으면 한 음원 안에서 장(챕터)으로 이동한다. 없으면 예전 방식(분야별 클립 파일)으로 동작한다.
  const script = document.currentScript;
  const base = new URL('.', script.src);
  const appRoot = new URL('..', base);
  const localSrc = new URL('podcast-listen.json', base);
  const RATES = [0.85, 0.9, 0.95, 1, 1.1, 1.25, 1.5];
  const RATE_KEY = 'ddang-podcast-rate';
  const DEFAULT_RATE = 0.9;
  const ONLY_KEY = 'ddang-podcast-group-only';
  const SKIP = 10;
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  };
  const savedRate = () => { const v = Number(ls.get(RATE_KEY)); return RATES.indexOf(v) >= 0 ? v : DEFAULT_RATE; };
  const rateText = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v)) + '배';
  const mmss = (sec) => {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(s % 60).padStart(2, '0');
    return h ? h + ':' + String(m).padStart(2, '0') + ':' + r : m + ':' + r;
  };
  const hashId = () => { try { return decodeURIComponent((location.hash || '').slice(1)); } catch (e) { return ''; } };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V2L7 6l5 4V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/><text x="12" y="16.2" text-anchor="middle" font-size="6.5" font-weight="700">10</text></svg>',
    fwd: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V2l5 4-5 4V7a6 6 0 1 0 6 6h2a8 8 0 1 1-8-8z"/><text x="12" y="16.2" text-anchor="middle" font-size="6.5" font-weight="700">10</text></svg>',
  };

  function dateFromPage() {
    const shown = document.querySelector('#main[data-briefing-date], #content[data-briefing-date]');
    if (shown && shown.dataset.briefingDate === '') return null;
    if (shown && shown.dataset && /^\d{4}-\d{2}-\d{2}$/.test(shown.dataset.briefingDate || '')) return shown.dataset.briefingDate;
    const q = new URLSearchParams(location.search).get('date');
    if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) return q;
    const tm = (document.title || '').match(/(\d{4}-\d{2}-\d{2})/);
    if (tm) return tm[1];
    const hd = document.getElementById('h-date') || document.getElementById('hero-date');
    const m = ((hd && hd.textContent) || '').match(/(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
    if (m) return m[1] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[3]).padStart(2, '0');
    return null;
  }

  // 공부 앱은 화면 id가 item-FAMILY-0 형식이라, 목차의 item-SPECIALTY_FAMILY-0도 받아 준다.
  const findItem = (id) => (id && (document.getElementById(id) || document.getElementById(id.replace(/^item-SPECIALTY_/, 'item-')))) || null;
  function openTarget(id) {
    if (!id) return;
    const el = findItem(id);
    if (!el) return;
    if (el.tagName === 'DETAILS') el.open = true;
    el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  // 장 목록을 정리한다: 시작 시각 순, 끝 시각은 다음 장 시작(마지막은 전체 길이).
  function normChapters(ep) {
    const raw = Array.isArray(ep.chapters) ? ep.chapters : [];
    const list = raw
      .map((c, i) => ({
        i,
        start: Math.max(0, Number(c.start) || 0),
        title: String(c.title || ''),
        group: String(c.group || c.cat || ''),
        label: String(c.label || ''),
        cat: c.cat ? String(c.cat) : '',
        id: c.id ? String(c.id) : '',
      }))
      .filter((c) => c.title)
      .sort((a, b) => a.start - b.start);
    const total = Number(ep.durationSec) || 0;
    list.forEach((c, i) => { c.i = i; c.end = i < list.length - 1 ? list[i + 1].start : (total || c.start); });
    return list;
  }

  function groupsOf(chs) {
    const out = [];
    const seen = {};
    chs.forEach((c) => {
      if (!c.group) return;
      if (!seen[c.group]) { seen[c.group] = { key: c.group, label: c.label || c.group, start: c.start, end: c.end, first: c.i, last: c.i }; out.push(seen[c.group]); }
      else { seen[c.group].end = c.end; seen[c.group].last = c.i; }
    });
    return out;
  }

  // 화면에서 보기: 뉴스는 분야 화면의 해당 항목, 공부는 같은 화면의 해당 항목.
  function screenHref(kind, date, ch, pageCat) {
    if (!ch.id) return '';
    if (kind === 'news' && ch.cat && ch.cat !== pageCat) {
      const u = new URL(ch.cat + '/', appRoot);
      u.searchParams.set('date', date);
      u.hash = ch.id;
      return u.href;
    }
    return '#' + encodeURIComponent(ch.id.replace(/^item-SPECIALTY_/, 'item-'));
  }

  /* ---------- 장(챕터) 방식 ---------- */
  function chapterPanel(cfg, ep, kind, pageCat) {
    const chs = normChapters(ep);
    const groups = groupsOf(chs);
    const posKey = 'ddang-pos:' + kind + ':' + ep.date;
    const box = document.createElement('section');
    box.className = 'podcast-listen pl-v2';
    box.id = 'podcast-listen';
    box.setAttribute('aria-labelledby', 'podcast-listen-title');
    const unit = kind === 'study' ? '과목' : '분야';
    const total = Number(ep.durationSec) || (chs.length ? chs[chs.length - 1].end : 0);
    // 분야·과목 화면: 그 분야 장만 듣는 작은 패널
    const G = pageCat ? groups.find((g) => g.key === pageCat) || null : null;
    const lo = G ? G.start : 0;
    const hi = G ? G.end : total;
    const span = Math.max(1, hi - lo);
    const list = G ? chs.slice(G.first, G.last + 1) : chs;
    const homeHref = (function () { try { const u = new URL('./', appRoot); u.searchParams.set('date', ep.date); return u.href; } catch (e) { return ''; } })();
    const chipHtml = (g) => '<button type="button" class="pl-chip" aria-pressed="false" data-pl-group="' + esc(g.key) + '">' + esc(g.label) + '<small>' + mmss(g.end - g.start) + '</small></button>';
    const tocRow = (c) => {
      const href = screenHref(kind, ep.date, c, pageCat);
      return '<li class="pl-toc-row" data-pl-ch="' + c.i + '">' +
        '<button type="button" class="pl-toc-go" data-pl-seek="' + c.i + '"><span class="pl-toc-t">' + mmss(c.start) + '</span>' +
        (c.label ? '<span class="pl-toc-g">' + esc(c.label) + '</span>' : '') +
        '<span class="pl-toc-title">' + esc(c.title) + '</span></button>' +
        (href ? '<a class="pl-toc-read" href="' + esc(href) + '" aria-label="' + esc(c.title) + ' 화면에서 읽기">읽기</a>' : '') + '</li>';
    };
    if (G) box.classList.add('pl-group');
    box.innerHTML =
      (G
        ? '<div class="podcast-listen-head"><h2 id="podcast-listen-title">' + esc(G.label) + ' 듣기</h2><span class="pl-total">' + mmss(span) + ' · ' + list.length + '개 장</span>' + (homeHref ? '<a class="pl-all" href="' + esc(homeHref) + '">전체 듣기</a>' : '') + '</div>'
        : '<div class="podcast-listen-head"><h2 id="podcast-listen-title">' + esc(ep.date) + (kind === 'study' ? ' 공부 듣기' : ' 뉴스 듣기') + '</h2><span class="pl-total">' + (total ? '전체 ' + mmss(total) + ' · ' : '') + chs.length + '개 장</span></div>') +
      '<button type="button" class="pl-resume" data-pl-resume hidden></button>' +
      (G ? '' : '<div class="pl-chips" role="group" aria-label="' + unit + '별로 바로 가기">' +
        '<button type="button" class="pl-chip" aria-pressed="false" data-pl-group="__all">처음부터</button>' + groups.map(chipHtml).join('') + '</div>') +
      '<div class="pl-now" aria-live="polite"><span class="pl-now-g" data-pl-now-g></span><b class="pl-now-t" data-pl-now-t>' + esc(list[0] ? list[0].title : ep.title || '') + '</b><span class="pl-now-n" data-pl-now-n></span></div>' +
      '<div class="pl-bar"><input type="range" class="pl-seek" data-pl-range min="' + Math.floor(lo) + '" max="' + Math.max(1, Math.round(hi)) + '" step="1" value="' + Math.floor(lo) + '" aria-label="재생 위치">' +
        '<div class="pl-ticks" aria-hidden="true">' + list.slice(1).map((c) => '<i style="left:' + ((c.start - lo) / span * 100).toFixed(3) + '%"' + (!G && groups.some((g) => g.start === c.start) ? ' class="g"' : '') + '></i>').join('') + '</div></div>' +
      '<div class="pl-times"><span data-pl-cur>0:00</span><span data-pl-left>' + (hi ? '-' + mmss(span) : '') + '</span></div>' +
      '<div class="pl-ctrl">' +
        '<button type="button" class="pl-btn" data-pl-act="prev" aria-label="이전 장">' + ICON.prev + '</button>' +
        '<button type="button" class="pl-btn" data-pl-act="back" aria-label="10초 뒤로">' + ICON.back + '</button>' +
        '<button type="button" class="pl-btn pl-main" data-pl-act="toggle" aria-label="재생">' + ICON.play + '</button>' +
        '<button type="button" class="pl-btn" data-pl-act="fwd" aria-label="10초 앞으로">' + ICON.fwd + '</button>' +
        '<button type="button" class="pl-btn" data-pl-act="next" aria-label="다음 장">' + ICON.next + '</button>' +
      '</div>' +
      '<div class="pl-actions"><div class="pl-speed" role="group" aria-label="재생 속도">' + RATES.map((r) => '<button type="button" data-pl-rate="' + r + '" aria-pressed="' + (r === savedRate()) + '">' + rateText(r) + '</button>').join('') + '</div>' +
        (G ? '<input type="checkbox" data-pl-only checked hidden>' : '<label class="pl-only"><input type="checkbox" data-pl-only' + (ls.get(ONLY_KEY) === '1' ? ' checked' : '') + '> 이 ' + unit + '만 듣고 멈추기</label>') + '</div>' +
      '<details class="pl-toc"><summary>' + (G ? esc(G.label) + ' 장' : '목차') + ' <small>' + list.length + '</small></summary><ol>' + list.map(tocRow).join('') + '</ol></details>' +
      '<audio preload="metadata" src="' + esc(ep.audio) + '"></audio>';

    const audio = box.querySelector('audio');
    const $ = (s) => box.querySelector(s);
    // 듣기 칸은 화면 맨 아래에 있으므로, 재생 중에 칸이 안 보이면 작은 막대로 따라다닌다.
    document.querySelectorAll('.pl-mini').forEach((el) => el.remove());
    const mini = document.createElement('div');
    mini.className = 'pl-mini';
    mini.hidden = true;
    // 아래 조작 막대(두 줄): 첫 줄 = 재생·지금 장·시간·닫기, 둘째 줄 = 10초 뒤로·위치·10초 앞으로·속도
    mini.innerHTML = '<div class="pl-mini-row"><button type="button" class="pl-mini-btn" data-m="toggle" aria-label="일시정지">' + ICON.pause + '</button>' +
      '<button type="button" class="pl-mini-t" data-m="open" aria-label="목차 열기"><small data-m-g></small><b data-m-t></b></button>' +
      '<span class="pl-mini-time" data-m-time></span>' +
      '<button type="button" class="pl-mini-x" data-m="close" aria-label="멈추고 닫기">✕</button></div>' +
      '<div class="pl-mini-row pl-mini-row2"><button type="button" class="pl-mini-s" data-m="back" aria-label="10초 뒤로">−10초</button>' +
      '<input type="range" class="pl-mini-seek" data-m-range min="' + Math.floor(lo) + '" max="' + Math.max(1, Math.round(hi)) + '" step="1" value="' + Math.floor(lo) + '" aria-label="재생 위치">' +
      '<button type="button" class="pl-mini-s" data-m="fwd" aria-label="10초 앞으로">+10초</button>' +
      '<button type="button" class="pl-mini-s pl-mini-rate" data-m="rate" aria-label="재생 속도">' + rateText(savedRate()) + '</button></div>';
    document.body.appendChild(mini);
    let boxSeen = false;
    let miniOff = false;
    function syncMini() {
      const c = chs[curIdx];
      mini.querySelector('[data-m-g]').textContent = c && c.label ? c.label : '';
      mini.querySelector('[data-m-t]').textContent = c ? c.title : '';
      const b = mini.querySelector('[data-m="toggle"]');
      b.innerHTML = audio.paused ? ICON.play : ICON.pause;
      b.setAttribute('aria-label', audio.paused ? '재생' : '일시정지');
      mini.hidden = miniOff || boxSeen || !box.isConnected || (audio.paused && (audio.currentTime || 0) < 0.5);
    }
    const visibility = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { boxSeen = es.some((e) => e.isIntersecting); syncMini(); }) : null;
    if (visibility) visibility.observe(box);
    mini.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m]');
      if (!b) return;
      const m = b.getAttribute('data-m');
      if (m === 'toggle') { if (audio.paused) { applyRate(); audio.play().catch(() => {}); } else audio.pause(); }
      else if (m === 'open') { const toc = box.querySelector('.pl-toc'); if (toc) toc.open = true; box.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      else if (m === 'back') seek((audio.currentTime || 0) - SKIP, !audio.paused);
      else if (m === 'fwd') seek((audio.currentTime || 0) + SKIP, !audio.paused);
      else if (m === 'rate') {
        const next = RATES[(RATES.indexOf(savedRate()) + 1) % RATES.length];
        ls.set(RATE_KEY, String(next)); applyRate(); b.textContent = rateText(next);
        box.querySelectorAll('[data-pl-rate]').forEach((x) => x.setAttribute('aria-pressed', String(Number(x.getAttribute('data-pl-rate')) === next)));
      }
      else if (m === 'close') { audio.pause(); miniOff = true; syncMini(); }
    });
    audio.addEventListener('play', () => { miniOff = false; syncMini(); });
    audio.addEventListener('pause', syncMini);
    const range = $('[data-pl-range]');
    const mRange = mini.querySelector('[data-m-range]');
    const mTime = mini.querySelector('[data-m-time]');
    let mSeeking = false;
    mRange.addEventListener('input', () => { mSeeking = true; });
    mRange.addEventListener('change', () => { mSeeking = false; seek(Number(mRange.value), !audio.paused); });
    let stopAt = null;      // '고른 분야만' 모드에서 멈출 시각
    let seeking = false;
    let lastSaved = 0;
    let curIdx = -1;
    const defaultGroup = pageCat && groups.some((g) => g.key === pageCat) ? pageCat : '';

    const dur = () => (isFinite(audio.duration) && audio.duration > 0 ? audio.duration : total);
    const chapterAt = (t) => { let k = 0; for (let i = 0; i < chs.length; i++) { if (chs[i].start <= t + 0.25) k = i; else break; } return chs.length ? k : -1; };
    const groupOf = (i) => groups.find((g) => i >= g.first && i <= g.last);
    function applyRate() {
      const r = savedRate();
      audio.defaultPlaybackRate = r;
      audio.playbackRate = r;
      if ('preservesPitch' in audio) audio.preservesPitch = true;
    }
    function setPlayIcon() {
      const b = $('[data-pl-act="toggle"]');
      b.innerHTML = audio.paused ? ICON.play : ICON.pause;
      b.setAttribute('aria-label', audio.paused ? '재생' : '일시정지');
      box.classList.toggle('is-playing', !audio.paused);
    }
    function meta(i) {
      if (!('mediaSession' in navigator) || !window.MediaMetadata) return;
      const c = chs[i];
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: c ? (c.label ? c.label + ' · ' : '') + c.title : (ep.title || ''),
          artist: ep.title || '',
          album: '땡이네 팟캐스트',
          artwork: ep.image ? [{ src: ep.image, sizes: '512x512' }] : [],
        });
      } catch (e) {}
    }
    const idle = () => audio.paused && (audio.currentTime || 0) < 0.5;
    const outside = () => { const t = audio.currentTime || 0; return !!G && (t < lo - 0.3 || t >= hi - 0.5); };
    const pageGroup = () => groups.find((g) => g.key === defaultGroup);
    let disposed = false;
    function show() {
      if (disposed) return;
      const t = audio.currentTime || 0;
      // 아직 듣기 전이면 분야 화면에서는 그 분야 첫 장을 보여 준다.
      const i = G && (idle() || outside()) ? G.first : (idle() && pageGroup() ? pageGroup().first : chapterAt(t));
      const d = dur();
      if (!seeking) range.value = String(Math.round(G ? Math.min(Math.max(t, lo), hi) : t));
      if (!mSeeking) mRange.value = range.value;
      mTime.textContent = mmss(G ? Math.min(Math.max(0, t - lo), span) : t) + ' / ' + mmss(G ? span : (d || total));
      $('[data-pl-cur]').textContent = mmss(G ? Math.min(Math.max(0, t - lo), span) : t);
      $('[data-pl-left]').textContent = G ? '-' + mmss(Math.max(0, hi - Math.max(t, lo))) : (d ? '-' + mmss(d - t) : '');
      if (i !== curIdx) {
        curIdx = i;
        const c = chs[i];
        $('[data-pl-now-g]').textContent = c && c.label ? c.label : '';
        $('[data-pl-now-t]').textContent = c ? c.title : '';
        $('[data-pl-now-n]').textContent = c ? (G ? (i - G.first + 1) + '/' + list.length : (i + 1) + '/' + chs.length) : '';
        box.querySelectorAll('.pl-toc-row').forEach((r) => r.classList.toggle('is-now', Number(r.getAttribute('data-pl-ch')) === i));
        meta(i);
        if (typeof syncMini === 'function') syncMini();
      }
      const g = chs[i] ? groupOf(i) : null;
      box.querySelectorAll('[data-pl-group]').forEach((b) => b.setAttribute('aria-pressed', String(!!g && b.getAttribute('data-pl-group') === g.key)));
      document.querySelectorAll('.pl-item-btn').forEach((b) => b.classList.toggle('is-now', Number(b.getAttribute('data-pl-seek')) === i && !audio.paused));
      if ('mediaSession' in navigator && navigator.mediaSession.setPositionState && d) {
        try { navigator.mediaSession.setPositionState({ duration: d, playbackRate: audio.playbackRate || 1, position: Math.min(t, d) }); } catch (e) {}
      }
    }
    function savePos(force) {
      const t = audio.currentTime || 0;
      const d = dur();
      if (!force && Math.abs(t - lastSaved) < 5) return;
      lastSaved = t;
      // A fixed 15-second end margin discards the middle of short editions.
      if (d && t > d - Math.min(15, d * 0.12)) ls.del(posKey);
      else if (t > Math.min(10, d ? d * 0.2 : 10)) ls.set(posKey, String(Math.floor(t)));
    }
    function seek(t, play) {
      const d = dur();
      const upper = G ? Math.min(hi, d || hi) : d;
      const v = Math.max(G ? lo : 0, upper ? Math.min(t, upper - 0.25) : t);
      try { audio.currentTime = v; } catch (e) {}
      show();
      if (play) { applyRate(); audio.play().catch(() => {}); }
    }
    function goChapter(i, play) { if (i < 0 || i >= chs.length) return; seek(chs[i].start + 0.01, play); }
    function prev() {
      const t = audio.currentTime || 0;
      const i = chapterAt(t);
      const min = G ? G.first : 0;
      if (i > min && t - chs[i].start < 3) goChapter(i - 1, !audio.paused); else goChapter(Math.max(min, i), !audio.paused);
    }
    function next() { const i = chapterAt(audio.currentTime || 0); if (i < (G ? G.last : chs.length - 1)) goChapter(i + 1, !audio.paused); }
    function playGroup(key) {
      if (key === '__all') { stopAt = null; goChapter(0, true); return; }
      const g = groups.find((x) => x.key === key);
      if (!g) return;
      const cur = groupOf(chapterAt(audio.currentTime || 0));
      // 지금 듣는 분야를 다시 누르면 멈춤/이어 듣기
      if (cur && cur.key === key && audio.currentTime > 0) { if (audio.paused) audio.play().catch(() => {}); else audio.pause(); return; }
      stopAt = box.querySelector('[data-pl-only]').checked ? g.end : null;
      goChapter(g.first, true);
    }

    audio.addEventListener('loadedmetadata', () => { applyRate(); if (!total) range.max = String(Math.round(dur())); show(); });
    audio.addEventListener('play', () => { applyRate(); setPlayIcon(); show(); });
    audio.addEventListener('pause', () => { setPlayIcon(); savePos(true); show(); });
    audio.addEventListener('timeupdate', () => {
      if (stopAt != null && audio.currentTime >= stopAt - 0.2) { audio.pause(); stopAt = null; }
      else if (G && !audio.paused && audio.currentTime >= hi - 0.2) audio.pause();
      show();
      savePos(false);
    });
    audio.addEventListener('ended', () => { ls.del(posKey); setPlayIcon(); });
    // 다른 분야 화면으로 넘어가면 소리가 끊기므로, 떠나기 직전 위치를 남겨 그 화면에서 '이어 듣기'로 잇는다.
    const remember = () => { if (audio.currentTime > 0) savePos(true); };
    window.addEventListener('pagehide', remember);
    range.addEventListener('input', () => { seeking = true; $('[data-pl-cur]').textContent = mmss(Number(range.value)); });
    range.addEventListener('change', () => { seeking = false; seek(Number(range.value), !audio.paused); });
    box.querySelectorAll('[data-pl-act]').forEach((b) => b.addEventListener('click', () => {
      const a = b.getAttribute('data-pl-act');
      if (a === 'toggle') {
        if (!audio.paused) { audio.pause(); return; }
        // 분야 화면에서 처음 누르면 그 분야부터
        if ((idle() && pageGroup()) || outside()) { if (G) stopAt = hi; goChapter(G ? G.first : pageGroup().first, true); return; }
        applyRate(); audio.play().catch(() => {});
      }
      else if (a === 'prev') prev();
      else if (a === 'next') next();
      else if (a === 'back') seek((audio.currentTime || 0) - SKIP, !audio.paused);
      else if (a === 'fwd') seek((audio.currentTime || 0) + SKIP, !audio.paused);
    }));
    box.querySelectorAll('[data-pl-group]').forEach((b) => b.addEventListener('click', () => playGroup(b.getAttribute('data-pl-group'))));
    box.querySelectorAll('[data-pl-seek]').forEach((b) => b.addEventListener('click', () => { stopAt = G ? hi : null; goChapter(Number(b.getAttribute('data-pl-seek')), true); }));
    box.querySelector('[data-pl-only]').addEventListener('change', (e) => { ls.set(ONLY_KEY, e.target.checked ? '1' : '0'); if (!e.target.checked) stopAt = null; });
    box.querySelectorAll('[data-pl-rate]').forEach((b) => b.addEventListener('click', () => {
      ls.set(RATE_KEY, b.getAttribute('data-pl-rate'));
      applyRate();
      box.querySelectorAll('[data-pl-rate]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      mini.querySelector('[data-m="rate"]').textContent = rateText(savedRate());
    }));
    // 이어 듣기
    const resumeBtn = $('[data-pl-resume]');
    const saved = Number(ls.get(posKey)) || 0;
    if (saved > Math.min(10, total ? total * 0.2 : 10) && (!total || saved < total) && (!G || (saved >= lo && saved < hi - Math.min(5, span * 0.12)))) {
      const c = chs[chapterAt(saved)];
      resumeBtn.hidden = false;
      resumeBtn.innerHTML = '<b>이어 듣기 ' + mmss(saved) + '</b>' + (c ? '<span>' + esc((c.label ? c.label + ' · ' : '') + c.title) + '</span>' : '');
      resumeBtn.addEventListener('click', () => { resumeBtn.hidden = true; stopAt = null; seek(saved, true); });
      audio.addEventListener('play', () => { resumeBtn.hidden = true; }, { once: true });
    }
    // 잠금 화면·이어폰·차량 버튼: 이전/다음 = 장 이동, 앞/뒤 = 10초
    function bindSession() {
      if (!('mediaSession' in navigator)) return;
      const set = (n, f) => { try { navigator.mediaSession.setActionHandler(n, f); } catch (e) {} };
      set('play', () => {
        if (G && outside()) seek(lo, true);
        else { applyRate(); audio.play().catch(() => {}); }
      });
      set('pause', () => audio.pause());
      set('previoustrack', prev);
      set('nexttrack', next);
      set('seekbackward', (d) => seek((audio.currentTime || 0) - ((d && d.seekOffset) || SKIP), !audio.paused));
      set('seekforward', (d) => seek((audio.currentTime || 0) + ((d && d.seekOffset) || SKIP), !audio.paused));
      set('seekto', (d) => { if (d && typeof d.seekTime === 'number') seek(d.seekTime, !audio.paused); });
    }
    audio.addEventListener('play', bindSession);
    applyRate();
    setPlayIcon();
    show();
    function dispose() {
      disposed = true;
      remember();
      if (visibility) visibility.disconnect();
      window.removeEventListener('pagehide', remember);
    }
    return { box, chs, groups, goChapter, audio, dispose };
  }

  // 분야·과목 화면의 각 항목 머리에 '이 항목 듣기' 버튼을 붙인다.
  function attachItemButtons(api, kind, pageCat, onHome) {
    document.querySelectorAll('.pl-item-btn').forEach((b) => b.remove());
    if (!api) return;
    if (onHome) {
      // 홈: 분야 카드 머리에 '그 분야 듣기' 버튼
      (api.groups || []).forEach((g) => {
        const top = Array.from(document.querySelectorAll('.home-feed .digest-card')).find((card) => card.dataset.category === g.key)?.querySelector('.card-top');
        if (!top) return;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pl-item-btn pl-card-btn';
        b.setAttribute('data-pl-seek', String(g.first));
        b.setAttribute('aria-label', g.label + ' 듣기');
        b.innerHTML = ICON.play + '<span>듣기 ' + mmss(g.end - g.start) + '</span>';
        b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); api.goChapter(g.first, true); });
        top.appendChild(b);
      });
      return;
    }
    api.chs.forEach((c) => {
      if (!c.id) return;
      if (kind === 'news' && c.cat && c.cat !== pageCat) return;
      const el = findItem(c.id);
      if (!el) return;
      const head = el.querySelector(':scope > summary') || el.querySelector('.kicker') || el;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pl-item-btn';
      b.setAttribute('data-pl-seek', String(c.i));
      b.setAttribute('aria-label', c.title + ' 듣기');
      b.innerHTML = ICON.play + '<span>듣기 ' + mmss(c.end - c.start) + '</span>';
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); api.goChapter(c.i, true); });
      if (head.tagName === 'SUMMARY') {
        const h = head.querySelector('h3') || head;
        h.insertAdjacentElement('afterend', b);
      } else head.appendChild(b);
    });
  }

  /* ---------- 예전 방식(분야별 클립 파일) — chapters가 없는 회차용 ---------- */
  function legacyPanel(cfg, ep, kind, pageCat) {
    const box = document.createElement('section');
    box.className = 'podcast-listen';
    box.id = 'podcast-listen';
    box.setAttribute('aria-labelledby', 'podcast-listen-title');
    const clips = Array.isArray(ep.clips) ? ep.clips : [];
    const groups = clips.filter((c) => c.kind === 'group' && c.audio);
    const full = { key: '__full', label: '전체', audio: ep.audio };
    const byKey = { __full: full };
    groups.forEach((g) => { byKey[g.key] = { key: g.key, label: g.label || '', audio: g.audio }; });
    const chip = (key, text, sec) => '<button type="button" class="pl-chip" aria-pressed="false" data-pl-key="' + esc(key) + '">' + esc(text) + (sec ? '<small>' + mmss(sec) + '</small>' : '') + '</button>';
    box.innerHTML =
      '<div class="podcast-listen-head"><h2 id="podcast-listen-title">' + esc(ep.date) + (kind === 'study' ? ' 공부 듣기' : ' 뉴스 듣기') + '</h2></div>' +
      '<p class="pl-hint">\'전체\'는 처음부터 순서대로, ' + (kind === 'study' ? '과목을' : '분야를') + ' 누르면 그것만 바로 재생돼요.</p>' +
      '<div class="pl-chips" role="group">' + (ep.audio ? chip('__full', '전체', 0) : '') + groups.map((g) => chip(g.key, g.label, g.durationSec)).join('') + '</div>' +
      '<div class="pl-actions"><div class="pl-speed" role="group" aria-label="재생 속도">' + RATES.map((r) => '<button type="button" data-pl-rate="' + r + '" aria-pressed="' + (r === savedRate()) + '">' + rateText(r) + '</button>').join('') + '</div></div>' +
      '<p class="pl-now-legacy" data-pl-now hidden></p>' +
      '<audio controls preload="none" src="' + esc(ep.audio) + '"></audio>';
    const audio = box.querySelector('audio');
    const now = box.querySelector('[data-pl-now]');
    const defaultKey = pageCat && byKey['all-' + pageCat] ? 'all-' + pageCat : '';
    let queue = [], pos = -1;
    const applyRate = () => { const r = savedRate(); audio.defaultPlaybackRate = r; audio.playbackRate = r; if ('preservesPitch' in audio) audio.preservesPitch = true; };
    audio.addEventListener('loadedmetadata', applyRate);
    audio.addEventListener('play', applyRate);
    function show() {
      const cur = queue[pos];
      const on = cur ? cur.key : defaultKey;
      box.querySelectorAll('[data-pl-key]').forEach((b) => { const k = b.getAttribute('data-pl-key'); b.classList.toggle('is-playing', !!cur && k === cur.key); b.setAttribute('aria-pressed', String(!!on && k === on)); });
      if (!cur) { now.hidden = true; return; }
      now.hidden = false;
      now.textContent = '지금 듣는 중: ' + cur.label;
    }
    function playAt(i) { if (i < 0 || i >= queue.length) { pos = -1; show(); return; } pos = i; audio.src = queue[i].audio; applyRate(); audio.play().catch(() => {}); show(); }
    audio.addEventListener('ended', () => { if (pos >= 0 && pos < queue.length - 1) playAt(pos + 1); else { pos = -1; show(); } });
    box.querySelectorAll('[data-pl-key]').forEach((b) => b.addEventListener('click', () => {
      const key = b.getAttribute('data-pl-key');
      const cur = queue[pos];
      if (cur && cur.key === key) { if (audio.paused) audio.play().catch(() => {}); else audio.pause(); return; }
      if (byKey[key]) { queue = [byKey[key]]; playAt(0); }
    }));
    box.querySelectorAll('[data-pl-rate]').forEach((b) => b.addEventListener('click', () => {
      ls.set(RATE_KEY, b.getAttribute('data-pl-rate')); applyRate();
      box.querySelectorAll('[data-pl-rate]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }));
    applyRate();
    show();
    return { box, chs: [], goChapter() {}, audio };
  }

  function unmount() {
    const box = document.getElementById('podcast-listen');
    if (current) {
      current.audio.pause();
      if (current.dispose) current.dispose();
      current.audio.removeAttribute('src');
      current.audio.load();
      if ('mediaSession' in navigator) {
        ['play','pause','previoustrack','nexttrack','seekbackward','seekforward','seekto'].forEach((action) => {
          try { navigator.mediaSession.setActionHandler(action, null); } catch (_) {}
        });
        navigator.mediaSession.metadata = null;
        try { navigator.mediaSession.setPositionState(); } catch (_) {}
      }
      current = null;
    }
    if (box) box.remove();
    document.querySelectorAll('.podcast-no,.pl-item-btn,.pl-mini,.pl-top').forEach((el) => el.remove());
  }
  // 화면 맨 위 '듣기' 버튼: 누르면 재생이 시작되고 아래 조작 막대가 뜬다.
  function topButton(api) {
    document.querySelectorAll('.pl-top').forEach((el) => el.remove());
    const tools = document.querySelector('.topbar .tools, .topbar .top-r');
    if (!tools || !api || !api.audio) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pl-top';
    const a = api.audio;
    const sync = () => { b.innerHTML = (a.paused ? ICON.play : ICON.pause) + '<span>' + (a.paused ? '듣기' : '멈춤') + '</span>'; b.setAttribute('aria-label', a.paused ? api.box.querySelector('h2').textContent : '일시정지'); b.classList.toggle('is-playing', !a.paused); };
    b.addEventListener('click', () => {
      if (!a.paused) { a.pause(); return; }
      const r = api.box.querySelector('[data-pl-resume]');
      if (r && !r.hidden) { r.click(); return; }
      const t = api.box.querySelector('[data-pl-act="toggle"]');
      if (t) t.click(); else a.play().catch(() => {});
    });
    a.addEventListener('play', sync);
    a.addEventListener('pause', sync);
    sync();
    tools.insertBefore(b, tools.firstChild);
  }

  // Keep the article and saved position intact if the audio host is unavailable.
  function retryPanel(host, date, message, onRetry) {
    const box = document.createElement('div');
    box.className = 'podcast-no';
    box.dataset.date = date;
    const note = document.createElement('p');
    note.className = 'pl-hint';
    note.setAttribute('role', 'status');
    note.textContent = date + ' · ' + message;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pl-chip';
    button.textContent = '음원만 다시 시도';
    button.addEventListener('click', () => {
      if (date !== dateFromPage()) return;
      box.remove();
      onRetry();
    });
    const actions = document.createElement('div');
    actions.className = 'pl-chips';
    actions.append(button);
    // Open only the app home. Never forward the edition, audio URL or credentials.
    const home = 'https://ddang-podcast.bwkim1025.workers.dev/';
    if (!host.querySelector('a[href="' + home + '"]')) {
      const link = document.createElement('a');
      link.className = 'pl-chip';
      link.href = home;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.referrerPolicy = 'no-referrer';
      link.textContent = '팟캐스트 앱에서 열기';
      actions.append(link);
    }
    box.append(note, actions);
    host.prepend(box);
  }

  let current = null;
  function mount(cfg) {
    const ep = cfg && cfg.episode;
    const date = dateFromPage();
    if (!ep || !date || date !== ep.date) return;
    const kind = cfg.kind;
    const pageCat = document.body.getAttribute('data-page');
    const onHome = pageCat === 'home';
    const host = document.getElementById('content') || document.querySelector('main') || document.getElementById('app');
    if (!host) return;
    const old = document.getElementById('podcast-listen');
    // 같은 회차가 재생 중이면 다시 그리지 않는다(분야 화면을 오가도 소리가 끊기지 않게). 항목 버튼만 다시 붙인다.
    if (old && old.dataset.epKey === kind + ':' + ep.date && old.isConnected && current) {
      const a = old.querySelector('audio');
      if (a && !a.paused) { attachItemButtons(current, kind, pageCat, onHome); return; }
    }
    if (current) unmount();
    const hasCh = Array.isArray(ep.chapters) && ep.chapters.length > 0 && ep.audio;
    const api = hasCh ? chapterPanel(cfg, ep, kind, onHome ? null : pageCat) : legacyPanel(cfg, ep, kind, onHome ? null : pageCat);
    api.box.dataset.epKey = kind + ':' + ep.date;
    const feed = onHome ? document.querySelector('.home-feed') : null;
    if (old) old.remove();
    // 앱에서 직접 들을 일은 드물어 화면 맨 아래에 둔다(재생 중엔 작은 막대가 따라다님).
    (feed || host).appendChild(api.box);
    current = api;
    topButton(api);
    document.querySelectorAll('.podcast-no').forEach((el) => el.remove());
    const audio = api.audio;
    const failed = () => {
      if (current !== api || api.box.querySelector('.podcast-no')) return;
      retryPanel(api.box, date, '재생할 수 없습니다. 연결 상태와 음원 접근 권한을 확인하세요.', () => {
        const position = audio.currentTime;
        audio.load();
        if (position > 0) audio.currentTime = position;
        audio.play().catch(() => { if (audio.error) failed(); });
      });
    };
    audio.addEventListener('error', failed);
    audio.addEventListener('playing', () => api.box.querySelector('.podcast-no')?.remove());
    if (audio.error) failed();
    if (hasCh) attachItemButtons(api, kind, pageCat, onHome);
    const hash = hashId();
    if (hash) openTarget(hash);
  }

  function boot(localCfg) {
    const kind = document.body.hasAttribute('data-page') ? 'news' : 'study';
    if (localCfg.kind && localCfg.kind !== kind) localCfg = {};
    let timer = null;
    let requestVersion = 0;
    let pendingDate = null;
    let emptyDate = null;
    async function loadForPage() {
      const date = dateFromPage();
      const missing = document.querySelector('.podcast-no');
      if (missing && missing.dataset.date !== date) (missing.closest('.pl-missing') || missing).remove();
      if (emptyDate && (date !== emptyDate || !missing)) emptyDate = null;
      if (!date) {
        ++requestVersion;
        pendingDate = null;
        if (current) unmount();
        return;
      }
      const mounted = current && current.box.isConnected && current.box.dataset.epKey === kind + ':' + date;
      if (mounted) {
        if (current.chs.length && !document.querySelector('.pl-item-btn')) {
          const pageCat = document.body.getAttribute('data-page');
          attachItemButtons(current, kind, pageCat, pageCat === 'home');
        }
        return;
      }
      if (current) unmount();
      if (pendingDate === date || emptyDate === date) return;
      pendingDate = date;
      emptyDate = null;
      const version = ++requestVersion;
      const listenBase = String(localCfg.listenBase || '').replace(/\/$/, '');
      const published = localCfg.episodes && localCfg.episodes[date];
      let cfg = null;
      let reason = '해당 호의 음원을 찾지 못했습니다.';
      try {
        if (published && published.date === date && published.audio) {
          const episode = Object.assign({}, published, { audio: new URL(published.audio, appRoot).href });
          cfg = { kind, episode };
        } else if (listenBase) {
          const response = await fetch(listenBase + '/' + kind + '/' + date + '.json', { cache: 'no-cache' });
          if (response.ok) cfg = await response.json();
          else if ([401,403].includes(response.status)) reason = '음원 접근 권한을 확인하세요.';
          else if (response.status !== 404) reason = '음원 목록을 불러오지 못했습니다.';
        }
      } catch (_) { reason = '음원 목록을 불러오지 못했습니다.'; }
      if (version !== requestVersion) return;
      pendingDate = null;
      if (date !== dateFromPage()) return;
      if (!cfg || (cfg.kind && cfg.kind !== kind) || cfg.episode?.date !== date) cfg = localCfg;
      const ep = cfg.episode;
      if (ep && ep.date === date && (ep.audio || (Array.isArray(ep.clips) && ep.clips.some(c => c?.audio)))) {
        mount(Object.assign({}, cfg, { kind }));
      } else {
        emptyDate = date;
        const host = document.querySelector('.home-feed') || document.getElementById('content') || document.querySelector('main');
        if (!host) return;
        const slot = document.createElement('aside');
        slot.className = 'podcast-listen pl-missing';
        host.append(slot);
        retryPanel(slot, date, reason, async () => {
          const attempt = ++requestVersion;
          pendingDate = date;
          slot.remove();
          try {
            const response = await fetch(localSrc.href, { cache: 'no-cache' });
            const fresh = response.ok && await response.json();
            if (attempt === requestVersion && fresh && (!fresh.kind || fresh.kind === kind)) localCfg = fresh;
          } catch (_) { /* Retry the last known episode provider. */ }
          if (attempt !== requestVersion) return;
          emptyDate = pendingDate = null;
          loadForPage();
        });
      }
    }
    const run = () => { clearTimeout(timer); timer = setTimeout(loadForPage, 30); };
    const observe = (el) => { if (el) new MutationObserver(run).observe(el, { childList: true, subtree: false }); };
    run();
    setTimeout(run, 80);
    observe(document.getElementById('content'));
    observe(document.getElementById('app'));
    observe(document.getElementById('main'));
    window.addEventListener('hashchange', () => openTarget(hashId()));
    document.addEventListener('briefing-date-change', () => {
      if (current && current.box.isConnected && current.chs.length && current.box.dataset.epKey === kind + ':' + dateFromPage()) {
        const cat = document.body.getAttribute('data-page');
        attachItemButtons(current, kind, cat, cat === 'home');
      }
      run();
    });
    window.addEventListener('popstate', run);
  }

  fetch(localSrc.href, { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then((cfg) => boot(cfg || {}))
    .catch(() => boot({}));
})();
