(function () {
  // 땡이네 듣기 v3 — 뉴스·공부 공용 재생기. 두 저장소의 이 파일은 글자까지 같다. 한쪽을 고치면 다른 쪽에도 그대로 옮긴다.
  // episode.chapters가 있으면 한 음원 안에서 장(챕터)으로 이동한다. 없으면 분야별 파일(clips)을 한 줄로 이어 같은 재생기로 연다.
  // 분야별 파일의 길이까지 없는 아주 오래된 회차만 예전 방식(legacyPanel)으로 연다.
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

  /* ---------- 분야별 파일을 한 줄로 잇기 ----------
     매일 올라오는 목차에는 장(chapters)이 없고 분야별 파일과 글별 길이만 있다. 분야 파일을 차례로 놓아 장과 시각을 만든다.
     (전체 파일에는 앞뒤 인사와 사이 말이 더 있어 분야 시각이 맞지 않으므로 쓰지 않는다.) */
  function fromClips(ep) {
    const clips = Array.isArray(ep.clips) ? ep.clips : [];
    const gs = clips.filter((c) => c.kind === 'group' && c.audio);
    if (!gs.length || gs.some((g) => !(Number(g.durationSec) > 0))) return null;
    const cats = {};
    (Array.isArray(ep.items) ? ep.items : []).forEach((it) => { if (it && it.id && it.cat) cats[it.cat + ' ' + it.id] = it.cat; });
    const tracks = [], chapters = [];
    let at = 0;
    gs.forEach((g) => {
      const key = String(g.group || g.key || '').replace(/^all-/, ''), dur = Number(g.durationSec), label = g.label || key;
      const its = clips.filter((c) => c.kind === 'item' && c.group === g.group && Number(c.durationSec) > 0);
      const sum = its.reduce((n, c) => n + Number(c.durationSec), 0);
      const add = (c, start) => chapters.push({ start, title: (c && c.title) || label, group: key, label, cat: (c && cats[key + ' ' + c.id]) || '', id: (c && c.id) || '' });
      // 글 길이의 합이 분야 길이와 맞을 때만 글 단위로 나눈다. 어긋나면 분야 하나로 둔다.
      if (its.length && Math.abs(sum - dur) <= 2 + its.length) { let t = at; its.forEach((c) => { add(c, t); t += Number(c.durationSec) * dur / sum; }); }
      else add(its.length === 1 ? its[0] : null, at);
      tracks.push({ start: at, dur, src: g.audio });
      at += dur;
    });
    return Object.assign({}, ep, { chapters, tracks, durationSec: at, audio: tracks[0].src });
  }
  // 여러 파일을 음원 하나처럼 다루는 껍데기. 재생기가 쓰는 <audio>의 이름과 사건만 흉내 낸다.
  function chain(el, tracks) {
    const bus = document.createElement('i');
    const total = tracks[tracks.length - 1].start + tracks[tracks.length - 1].dur;
    let i = 0, want = 0, going = false, told = false;   // going = 재생 중(파일을 바꾸는 사이 포함), told = '재생' 사건을 이미 알림
    const say = (type, init) => bus.dispatchEvent(new Event(type, init));
    const start = () => { const p = el.play(); if (p) p.catch((e) => { if (e && e.name === 'AbortError') return; if (going) { going = false; told = false; say('pause'); } }); return p; };
    function load(k, off) { i = k; want = off; el.src = tracks[k].src; if (going) start(); }
    function place(t) {
      const v = Math.max(0, Math.min(t, total));
      let k = 0;
      while (k < tracks.length - 1 && v >= tracks[k + 1].start) k++;
      const off = v - tracks[k].start;
      if (k !== i) load(k, off);
      else if (el.readyState < 1) want = off;
      else { try { el.currentTime = off; } catch (e) { want = off; } }
    }
    const a = {
      get currentTime() { return tracks[i].start + Math.min(want || el.currentTime || 0, tracks[i].dur); },
      set currentTime(t) { place(t); say('timeupdate'); },
      get duration() { return total; },
      get paused() { return !going; },
      get ended() { return el.ended && i === tracks.length - 1; },
      get error() { return el.error; },
      get playbackRate() { return el.playbackRate; }, set playbackRate(v) { el.playbackRate = v; },
      get defaultPlaybackRate() { return el.defaultPlaybackRate; }, set defaultPlaybackRate(v) { el.defaultPlaybackRate = v; },
      preservesPitch: true,
      play() { going = true; if (el.ended && i < tracks.length - 1) { load(i + 1, 0); return Promise.resolve(); } return start() || Promise.resolve(); },
      pause() { const on = going; going = false; told = false; el.pause(); if (on) say('pause'); },
      load() { const t = want || el.currentTime || 0; el.load(); want = t; },
      getAttribute: (n) => el.getAttribute(n), removeAttribute(n) { going = false; el.removeAttribute(n); },
      addEventListener: (...x) => bus.addEventListener(...x), removeEventListener: (...x) => bus.removeEventListener(...x),
    };
    el.addEventListener('loadedmetadata', () => { if (want) { try { el.currentTime = want; } catch (e) {} want = 0; } say('loadedmetadata'); });
    el.addEventListener('ratechange', () => say('ratechange'));
    el.addEventListener('timeupdate', () => { if (!want) say('timeupdate'); });
    el.addEventListener('play', () => { going = true; if (!told) { told = true; say('play'); } });
    // 파일 끝에서 나는 '멈춤'과 파일을 바꾸는 사이의 '멈춤'은 알리지 않는다. 밖에서 멈춘 것(전화, 이어폰 빠짐)만 알린다.
    el.addEventListener('pause', () => { if (el.ended || !el.paused || !going) return; going = false; told = false; say('pause'); });
    el.addEventListener('ended', () => {
      if (i < tracks.length - 1 && say('seam', { cancelable: true })) { load(i + 1, 0); return; }
      const last = i === tracks.length - 1;
      going = false; told = false; say('pause'); if (last) say('ended');
    });
    el.addEventListener('error', () => { if (!el.getAttribute('src')) return; if (going) { going = false; told = false; say('pause'); } say('error'); });
    return a;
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
    // (재생바의 목록에서 다른 분야를 고르면 release()가 이 제한을 푼다)
    let G = pageCat ? groups.find((g) => g.key === pageCat) || null : null;
    let lo = G ? G.start : 0;
    let hi = G ? G.end : total;
    let span = Math.max(1, hi - lo);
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
        : '<div class="podcast-listen-head"><h2 id="podcast-listen-title">' + (kind === 'study' ? '오늘 공부 듣기' : '오늘 브리핑 듣기') + '</h2><span class="pl-total">' + (total ? '전체 ' + mmss(total) + ' · ' : '') + chs.length + '개 장</span></div>') +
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

    const el = box.querySelector('audio');
    const audio = Array.isArray(ep.tracks) && ep.tracks.length ? chain(el, ep.tracks) : el;
    const $ = (s) => box.querySelector(s);
    const range = $('[data-pl-range]');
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
      if (d && t > d - 15) ls.del(posKey); else if (t > 10) ls.set(posKey, String(Math.floor(t)));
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
    // 분야별 파일을 잇는 회차: '이 분야만'이면 파일이 끝난 자리에서 멈추고 다음 분야로 넘기지 않는다.
    audio.addEventListener('seam', (e) => { if (G || (stopAt != null && audio.currentTime >= stopAt - 0.5)) { e.preventDefault(); stopAt = null; } });
    audio.addEventListener('ended', () => { ls.del(posKey); setPlayIcon(); });
    // 다른 분야 화면으로 넘어가면 소리가 끊기므로, 떠나기 직전 위치를 남겨 그 화면에서 '이어 듣기'로 잇는다.
    const remember = () => { if (audio.currentTime > 0) savePos(true); };
    window.addEventListener('pagehide', remember);
    range.addEventListener('input', () => { seeking = true; $('[data-pl-cur]').textContent = mmss(Number(range.value)); });
    range.addEventListener('change', () => { seeking = false; seek(dropAt(range, chs), !audio.paused); });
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
    }));
    // 이어 듣기
    const resumeBtn = $('[data-pl-resume]');
    const saved = Number(ls.get(posKey)) || 0;
    if (saved > 10 && (!G || (saved >= lo && saved < hi - 5))) {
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
      window.removeEventListener('pagehide', remember);
    }
    // 새 화면(study-app.js)은 이 재생기를 그대로 쓰고, 단추만 자기 자리에 그린다.
    const control = {
      ep, kind, unit, total: () => dur() || total, range: () => [lo, hi || dur()], rates: RATES, rate: savedRate, resumeAt: () => (idle() && !resumeBtn.hidden ? saved : 0),
      at: () => audio.currentTime || 0, chapter: () => chapterAt(audio.currentTime || 0), idle,
      toggle: () => $('[data-pl-act="toggle"]').click(), prev, next, seek, playGroup,
      playChapter(i) { if (!chs[i]) return; stopAt = control.only() ? chs[i].end : null; goChapter(i, true); },
      resume: () => resumeBtn.click(),
      only: () => (G ? true : ls.get(ONLY_KEY) === '1'),
      setOnly(v) { const c = box.querySelector('[data-pl-only]'); if (c.checked !== !!v) c.click(); else ls.set(ONLY_KEY, v ? '1' : '0'); if (!v) stopAt = null; },
      // 분야 화면에서 그 분야만 듣던 것을 회차 전체로 넓힌다.
      release() { if (!G) return; G = null; lo = 0; hi = total; span = Math.max(1, total); stopAt = null; range.min = '0'; range.max = String(Math.max(1, Math.round(total))); box.classList.add('pl-free'); box.querySelector('[data-pl-only]').checked = ls.get(ONLY_KEY) === '1'; show(); },
      // 목록에서 고르기: 분야를 누르면 그 분야 처음부터, 꼭지를 누르면 그 꼭지부터. '이 분야만'이 켜져 있으면 그 분야 끝에서 멈춘다.
      pick(i) { if (!chs[i]) return; if (G && (i < G.first || i > G.last)) control.release(); const g = groupOf(i); stopAt = control.only() && g ? g.end : null; goChapter(i, true); },
      setRate(v) { const b = box.querySelector('[data-pl-rate="' + v + '"]'); if (b) b.click(); },
    };
    return { box, chs, groups, goChapter, audio, dispose, control };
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
      '<div class="podcast-listen-head"><h2 id="podcast-listen-title">' + (kind === 'study' ? '오늘 공부 듣기' : '오늘 브리핑 듣기') + '</h2></div>' +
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
    const keys = Object.keys(byKey).filter((k) => byKey[k].audio);
    const control = {
      ep, kind, unit: kind === 'study' ? '과목' : '분야', legacy: true, range: () => [0, control.total()], rates: RATES, rate: savedRate, total: () => (isFinite(audio.duration) ? audio.duration : 0), at: () => audio.currentTime || 0,
      idle: () => audio.paused && (audio.currentTime || 0) < 0.5, resumeAt: () => 0,
      clips: keys.map((k) => ({ key: k, label: byKey[k].label, sec: (groups.find((g) => g.key === k) || {}).durationSec || 0 })),
      current: () => (queue[pos] ? queue[pos].key : ''),
      play(k) { const b = box.querySelector('[data-pl-key="' + k + '"]'); if (b) b.click(); },
      toggle() { if (!queue[pos]) control.play(keys[0]); else if (audio.paused) audio.play().catch(() => {}); else audio.pause(); },
      seek(t) { try { audio.currentTime = Math.max(0, t); } catch (e) {} },
      setRate(v) { const b = box.querySelector('[data-pl-rate="' + v + '"]'); if (b) b.click(); },
    };
    return { box, chs: [], goChapter() {}, audio, control };
  }

  function unmount() {
    const box = document.getElementById('podcast-listen');
    if (current) {
      current.audio.pause();
      if (current.dispose) current.dispose();
      undock();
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
    announce();
  }
  // 재생기가 붙거나 떨어질 때 화면에 알린다. window.DdangListen.current = 지금 붙어 있는 재생기(없으면 null).
  function announce() { document.dispatchEvent(new CustomEvent('ddang-listen-change')); }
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

  /* ---------- 따라다니는 작은 재생바와 목록 창 ----------
     재생바: 듣기를 누르면 아래 고정바 바로 위에 뜨고, 위치를 끌고, 속도를 고르고, 제목을 누르면 목록 창이 열린다.
     목록 창: 분야(과목)와 꼭지를 골라 듣는다. <dialog>라서 뒤로 가기 단추로 창만 닫힌다. */
  let bar = null;
  const held = () => !!(current && bar && !bar.closed && current.box.isConnected && (!current.audio.paused || (current.audio.currentTime || 0) > 0.5));
  const dayText = (d) => { const m = /^\d{4}-(\d\d)-(\d\d)$/.exec(d || ''); return m ? Number(m[1]) + '월 ' + Number(m[2]) + '일' : ''; };
  const UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14.5l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function undock() {
    if (!bar) return;
    bar.stop();
    if (bar.sheet.open) bar.sheet.close();
    bar.el.remove(); bar.sheet.remove();
    document.body.classList.remove('pl-on');
    bar = null;
  }
  function openSheet() { if (bar && !bar.sheet.open) { bar.fill(); bar.sheet.showModal(); bar.reveal(); } }
  // 위치 막대의 경계 표시(유튜브의 단락 표시처럼): 꼭지 사이는 가는 틈, 분야 사이는 굵은 틈.
  function marksHtml(chs, groups, lo, hi) {
    const first = new Set((groups || []).map((g) => g.start)), span = hi - lo;
    return span > 0 ? chs.filter((c) => c.start > lo + 0.5 && c.start < hi - 0.5).map((c) => '<i style="--x:' + ((c.start - lo) / span).toFixed(5) + '"' + (first.has(c.start) ? ' class="g"' : '') + '></i>').join('') : '';
  }
  // 손을 뗀 자리가 경계 바로 옆이면 그 꼭지의 처음으로 맞춘다. 글쇠로 조금씩 옮길 때는 맞추지 않는다.
  function snapTo(r, t, chs) {
    const near = (Number(r.max) - Number(r.min)) / (r.clientWidth || 300) * 7;
    let best = null;
    chs.forEach((c) => { const d = Math.abs(c.start - t); if (d <= near && c.start >= Number(r.min) - 1 && c.start < Number(r.max) && (best == null || d < Math.abs(best - t))) best = c.start; });
    return best == null ? t : best + 0.01;
  }
  // 손가락이나 마우스로 끄는 중인지 적어 둔다(놓을 때만 snapTo).
  document.addEventListener('pointerdown', (e) => { const r = e.target; if (r.matches && r.matches('input[type="range"]')) r.dataset.ptr = '1'; }, true);
  document.addEventListener('keydown', (e) => { const r = e.target; if (r.matches && r.matches('input[type="range"]')) delete r.dataset.ptr; }, true);
  const dropAt = (r, chs) => (r.dataset.ptr ? snapTo(r, Number(r.value), chs) : Number(r.value));

  function dock(api) {
    undock();
    const ct = api.control, au = api.audio, leg = !!ct.legacy, chs = api.chs, groups = api.groups || [];
    const el = document.createElement('div'), sheet = document.createElement('dialog');
    const me = bar = { el, sheet, closed: false, stop, fill, reveal, close };
    const rates = (attr) => ct.rates.map((r) => '<button type="button" ' + attr + '="' + r + '">' + (Number.isInteger(r) ? r.toFixed(1) : r) + '</button>').join('');
    const q = (s) => el.querySelector(s), sq = (s) => sheet.querySelector(s);
    el.className = 'pl-mini';
    el.hidden = true;
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', '작은 재생기');
    el.innerHTML = '<div class="pl-mini-rates" role="group" aria-label="재생 속도" hidden>' + rates('data-m-r') + '</div>' +
      '<div class="pl-seekw"><i class="pl-marks" aria-hidden="true"></i><input type="range" class="pl-mini-seek" min="0" max="1" step="1" value="0" aria-label="재생 위치"></div>' +
      '<div class="pl-mini-row"><button type="button" class="pl-mini-btn" data-m="toggle"></button>' +
      '<button type="button" class="pl-mini-t" data-m="open" aria-haspopup="dialog"><span class="pl-mini-x1"><small></small><b></b></span>' + UP + '</button>' +
      (leg ? '' : '<button type="button" class="pl-mini-next" data-m="next" aria-label="다음 꼭지">' + ICON.next + '</button>') +
      '<button type="button" class="pl-mini-rate" data-m="rate" aria-expanded="false"></button>' +
      '<button type="button" class="pl-mini-x" data-m="close" aria-label="멈추고 닫기">✕</button></div>';
    const unit = ct.unit;
    const row = (i) => '<li class="pl-s-i" data-ch="' + i + '"><button type="button" data-s-pick="' + i + '"><span>' + esc(chs[i].title) + '</span><small>' + mmss(chs[i].end - chs[i].start) + '</small></button></li>';
    const group = (g) => {
      const one = g.first === g.last, t = chs[g.first].title;
      return '<li class="pl-s-g" data-g="' + esc(g.key) + '" data-first="' + g.first + '" data-last="' + g.last + '"><div class="pl-s-h"><button type="button" class="pl-s-go" data-s-pick="' + g.first + '" aria-label="' + esc(g.label) + ' 듣기"><span><b>' + esc(g.label) + '</b>' + (one && t !== g.label ? '<em>' + esc(t) + '</em>' : '') + '</span><small>' + mmss(g.end - g.start) + '</small></button>' +
        (one ? '' : '<button type="button" class="pl-s-fold" data-s-fold aria-expanded="false" aria-label="' + esc(g.label) + ' 꼭지 보기">' + (g.last - g.first + 1) + '꼭지' + UP + '</button>') + '</div>' +
        (one ? '' : '<ol hidden>' + chs.slice(g.first, g.last + 1).map((c) => row(c.i)).join('') + '</ol>') + '</li>';
    };
    const list = leg ? ct.clips.map((c) => '<li class="pl-s-g" data-clip="' + esc(c.key) + '"><div class="pl-s-h"><button type="button" class="pl-s-go" data-s-clip="' + esc(c.key) + '"><span><b>' + esc(c.label) + '</b></span><small>' + (c.sec ? mmss(c.sec) : '') + '</small></button></div></li>').join('')
      : groups.length ? groups.map(group).join('') : chs.map((c) => row(c.i)).join('');
    sheet.className = 'pl-sheet';
    sheet.setAttribute('aria-label', '듣기 목록');
    sheet.innerHTML = '<div class="pl-s-in"><div class="pl-s-top"><button type="button" class="pl-s-x" data-s="close" aria-label="목록 닫기">' + UP + '</button>' +
      '<p class="pl-s-now"><small></small><b></b></p>' +
      '<div class="pl-seekw"><i class="pl-marks" aria-hidden="true"></i><input type="range" class="pl-s-seek" min="0" max="1" step="1" value="0" aria-label="재생 위치"></div><div class="pl-times"><span data-s-at></span><span data-s-left></span></div>' +
      '<div class="pl-ctrl">' + (leg ? '' : '<button type="button" class="pl-btn" data-s="prev" aria-label="이전 꼭지">' + ICON.prev + '</button>') +
        '<button type="button" class="pl-btn" data-s="back" aria-label="10초 뒤로">' + ICON.back + '</button><button type="button" class="pl-btn pl-main" data-s="toggle"></button><button type="button" class="pl-btn" data-s="fwd" aria-label="10초 앞으로">' + ICON.fwd + '</button>' +
        (leg ? '' : '<button type="button" class="pl-btn" data-s="next" aria-label="다음 꼭지">' + ICON.next + '</button>') + '</div>' +
      '<div class="pl-speed" role="group" aria-label="재생 속도">' + rates('data-s-r') + '</div></div>' +
      '<div class="pl-s-list"><div class="pl-s-lh"><h2>' + unit + '별 듣기</h2>' + (leg ? '' : '<label class="pl-only"><input type="checkbox" data-s-only> 고른 ' + unit + '만 듣고 멈추기</label>') + '</div>' +
      (leg ? '' : '<button type="button" class="pl-s-all" data-s="all">처음부터 모두 듣기<small>' + mmss(ct.total()) + '</small></button>') + '<ol>' + list + '</ol></div></div>';
    document.body.append(el, sheet);

    let seen = false, drag = null, shownCh = null, openG = '', marked = '';
    const range = q('.pl-mini-seek'), srange = sq('.pl-s-seek');
    const other = () => ct.ep.date !== dateFromPage();
    function sync() {
      if (bar !== me) return;
      const on = !au.paused, [lo, hi] = ct.range(), at = drag == null ? ct.at() : drag;
      const show = !me.closed && !seen && (on || ct.at() > 0.5);
      if (el.hidden === show) { el.hidden = !show; document.body.classList.toggle('pl-on', show); }
      if (el.hidden && !sheet.open) return;
      const k = leg ? ct.current() : (drag == null ? ct.chapter() : chs.reduce((n, c, i) => (c.start <= at + 0.25 ? i : n), 0)), c = leg ? null : chs[k];
      const title = c ? c.title : ((ct.clips || []).find((x) => x.key === k) || {}).label || ct.ep.title || '', label = c ? c.label : '';
      const now = mmss(Math.max(0, at - lo)), all = hi > lo ? mmss(hi - lo) : '', day = other() ? dayText(ct.ep.date) : '';
      const set = (n, t) => { if (n.textContent !== t) n.textContent = t; };
      set(q('small'), [day, label !== title ? label : '', now + (all ? ' / ' + all : '')].filter(Boolean).join(' · '));
      set(q('.pl-mini-t b'), title);
      [range, srange].forEach((r) => { r.min = String(Math.floor(lo)); r.max = String(Math.max(Math.floor(lo) + 1, Math.round(hi))); r.value = String(Math.round(at)); r.parentNode.style.setProperty('--p', hi > lo ? Math.min(1, Math.max(0, (at - lo) / (hi - lo))).toFixed(5) : '0'); });
      const mk = lo + '-' + hi;
      if (!leg && marked !== mk) { marked = mk; const h = marksHtml(chs, groups, lo, hi); [range, srange].forEach((r) => { r.parentNode.querySelector('.pl-marks').innerHTML = h; }); }
      const nx = q('.pl-mini-next'), more = !leg && chs.some((c) => c.start > at + 0.25 && c.start < hi - 0.5);
      if (nx && nx.disabled === more) nx.disabled = !more;
      [q('[data-m="toggle"]'), sq('[data-s="toggle"]')].forEach((b) => { if (b.dataset.on !== String(on)) { b.dataset.on = String(on); b.innerHTML = on ? ICON.pause : ICON.play; b.setAttribute('aria-label', on ? '일시정지' : '재생'); } });
      const r = ct.rate();
      if (el.dataset.r !== String(r)) {
        el.dataset.r = String(r);
        q('.pl-mini-rate').textContent = rateText(r);
        q('.pl-mini-rate').setAttribute('aria-label', '재생 속도 ' + rateText(r));
        [[el, 'data-m-r'], [sheet, 'data-s-r']].forEach(([n, a]) => n.querySelectorAll('[' + a + ']').forEach((b) => { b.setAttribute('aria-pressed', String(Number(b.getAttribute(a)) === r)); b.setAttribute('aria-label', rateText(Number(b.getAttribute(a)))); }));
      }
      if (!sheet.open) return;
      set(sq('.pl-s-now small'), [day, label !== title ? label : ''].filter(Boolean).join(' · ') || (ct.ep.title || ''));
      set(sq('.pl-s-now b'), title);
      set(sq('[data-s-at]'), now);
      set(sq('[data-s-left]'), all);
      if (k !== shownCh) mark(k);
    }
    function mark(k) {
      shownCh = k;
      sheet.querySelectorAll('.is-now').forEach((n) => n.classList.remove('is-now'));
      if (leg) { sheet.querySelectorAll('[data-clip]').forEach((n) => n.classList.toggle('is-now', n.dataset.clip === k)); return; }
      const i = sq('[data-ch="' + k + '"]'), g = [...sheet.querySelectorAll('.pl-s-g')].find((n) => k >= Number(n.dataset.first) && k <= Number(n.dataset.last));
      if (i) i.classList.add('is-now');
      if (g) { g.classList.add('is-now'); if (openG !== g.dataset.g) { if (openG) fold(openG, false); openG = g.dataset.g; fold(openG, true); } }
    }
    function fold(key, on) {
      const g = [...sheet.querySelectorAll('.pl-s-g')].find((n) => n.dataset.g === key), b = g && g.querySelector('.pl-s-fold'), o = g && g.querySelector('ol');
      if (b) { b.setAttribute('aria-expanded', String(on)); o.hidden = !on; }
    }
    function fill() { shownCh = null; if (!leg) sq('[data-s-only]').checked = ct.only(); q('.pl-mini-rates').hidden = true; q('.pl-mini-rate').setAttribute('aria-expanded', 'false'); }
    function reveal() { sync(); const n = sq('.pl-s-g.is-now') || sq('.pl-s-i.is-now'), box = sq('.pl-s-in'); if (n && box) { const top = n.getBoundingClientRect().top - box.getBoundingClientRect().top, room = box.clientHeight - sq('.pl-s-top').offsetHeight; if (top > box.clientHeight - 120) box.scrollTop += top - sq('.pl-s-top').offsetHeight - room / 5; } }
    const toggle = () => { if (au.paused) { if (leg || ct.at() > 0.5) { au.play().catch(() => {}); } else ct.toggle(); } else au.pause(); };
    const setRate = (v) => { ct.setRate(v); sync(); };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.mR) { setRate(Number(b.dataset.mR)); closeRates(); return; }
      const m = b.dataset.m;
      if (m === 'toggle') toggle();
      else if (m === 'open') openSheet();
      else if (m === 'next') { ct.next(); sync(); }
      else if (m === 'rate') { const o = q('.pl-mini-rates').hidden; q('.pl-mini-rates').hidden = !o; b.setAttribute('aria-expanded', String(o)); }
      else if (m === 'close') close();
    });
    // ✕: 멈추고 재생바를 치운다. 다른 날짜의 음원이었으면 지금 화면의 회차로 바꾼다.
    function close() { closeRates(); au.pause(); me.closed = true; if (sheet.open) sheet.close(); sync(); document.dispatchEvent(new CustomEvent('ddang-listen-free')); }
    const closeRates = () => { q('.pl-mini-rates').hidden = true; q('.pl-mini-rate').setAttribute('aria-expanded', 'false'); };
    const away = (e) => { if (!q('.pl-mini-rates').hidden && !el.contains(e.target)) closeRates(); };
    document.addEventListener('pointerdown', away, true);
    [range, srange].forEach((r) => {
      r.addEventListener('input', () => { drag = Number(r.value); sync(); });
      r.addEventListener('change', () => { const v = dropAt(r, chs); drag = null; ct.seek(v, !au.paused); sync(); });
      // 끌다가 처음 자리에 도로 놓으면 change가 오지 않는다.
      ['pointerup', 'pointercancel'].forEach((t) => r.addEventListener(t, () => setTimeout(() => { if (drag != null) { drag = null; sync(); } }, 60)));
    });
    sheet.addEventListener('click', (e) => {
      if (e.target === sheet) { sheet.close(); return; }
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.sR) setRate(Number(d.sR));
      else if (d.sPick) { ct.pick(Number(d.sPick)); shownCh = null; sync(); }
      else if (d.sClip) { if (ct.current() !== d.sClip) ct.play(d.sClip); else toggle(); }
      else if ('sFold' in d) { const g = b.closest('.pl-s-g').dataset.g; fold(g, b.getAttribute('aria-expanded') !== 'true'); }
      else if (d.s === 'close') sheet.close();
      else if (d.s === 'toggle') toggle();
      else if (d.s === 'back' || d.s === 'fwd') { ct.seek(ct.at() + (d.s === 'back' ? -SKIP : SKIP), !au.paused); sync(); }
      else if (d.s === 'prev') { ct.prev(); sync(); }
      else if (d.s === 'next') { ct.next(); sync(); }
      else if (d.s === 'all') { ct.release(); ct.playGroup('__all'); sync(); }
    });
    if (!leg) sq('[data-s-only]').addEventListener('change', (e) => { const v = e.target.checked; ct.release(); ct.setOnly(v); sync(); });
    // 듣기 칸이 화면에 보이는 동안에는 같은 조작이 두 번 나오지 않게 재생바를 숨긴다.
    const look = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { seen = es[es.length - 1].intersectionRatio >= 0.35; sync(); }, { threshold: [0, 0.35, 0.36] }) : null;
    if (look) look.observe(api.box);
    const onEnd = () => { me.closed = true; if (sheet.open) sheet.close(); sync(); };
    const onPlay = () => { me.closed = false; sync(); };
    const types = ['pause', 'timeupdate', 'loadedmetadata', 'ratechange'];
    types.forEach((t) => au.addEventListener(t, sync));
    au.addEventListener('play', onPlay);
    au.addEventListener('ended', onEnd);
    document.addEventListener('briefing-date-change', sync);
    function stop() {
      if (look) look.disconnect();
      types.forEach((t) => au.removeEventListener(t, sync));
      au.removeEventListener('play', onPlay);
      au.removeEventListener('ended', onEnd);
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('briefing-date-change', sync);
    }
    sync();
  }

  let current = null;
  window.DdangListen = { get current() { return current; }, get ready() { return settled; }, get failed() { return failed; }, get held() { return held(); }, openList: () => openSheet(), marks: (a) => { const [lo, hi] = a.control.range(); return a.chs.length ? marksHtml(a.chs, a.groups, lo, hi) : ''; }, dropAt, close: () => { if (bar) bar.close(); }, retry() {} };
  let settled = '', failed = false;      // 음원이 있는지 확인을 마친 날짜, 연결 때문에 확인하지 못했는지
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
    const whole = Array.isArray(ep.chapters) && ep.chapters.length > 0 && ep.audio ? ep : fromClips(ep);
    const hasCh = !!whole;
    const api = hasCh ? chapterPanel(cfg, whole, kind, onHome ? null : pageCat) : legacyPanel(cfg, ep, kind, onHome ? null : pageCat);
    api.box.dataset.epKey = kind + ':' + ep.date;
    const feed = onHome ? document.querySelector('.home-feed') : null;
    if (old) old.remove();
    // 앱에서 직접 들을 일은 드물어 화면 맨 아래에 둔다(재생 중엔 작은 막대가 따라다님).
    // 새 화면 틀에는 듣기 칸 자리(#listen-slot)가 따로 있다. 없으면 예전처럼 홈 목록 끝이나 본문 끝에 둔다.
    (document.getElementById('listen-slot') || feed || host).appendChild(api.box);
    api.box.dataset.pageCat = pageCat || '';
    current = api;
    dock(api);
    topButton(api);
    announce();
    document.querySelectorAll('.podcast-no').forEach((el) => el.remove());
    if (hasCh) attachItemButtons(api, kind, pageCat, onHome);
    const hash = hashId();
    // 뉴스 앱의 새 화면 틀(BriefingHome)은 주소 끝 #항목을 스스로 연다. 공부 앱 등 예전 틀에서는 여기서 연다.
    if (hash && !window.BriefingHome) openTarget(hash);
  }

  function boot(localCfg) {
    const kind = (localCfg && localCfg.kind) || 'study';
    const listenBase = ((localCfg && localCfg.listenBase) || '').replace(/\/$/, '');
    let timer = null;
    let requestVersion = 0;
    let pendingDate = null;
    let emptyDate = null;
    async function loadForPage() {
      const date = dateFromPage();
      // 재생바가 떠 있는 동안에는 어느 화면, 어느 날짜로 가도 끊지 않는다. ✕로 닫으면 그 화면의 회차로 바꾼다.
      if (held()) {
        ++requestVersion;
        pendingDate = null;
        if (current.chs.length && current.control.ep.date === date && !document.querySelector('.pl-item-btn')) {
          const cat = document.body.getAttribute('data-page');
          attachItemButtons(current, kind, cat, cat === 'home');
        }
        return;
      }
      if (!date) {
        ++requestVersion;
        pendingDate = null;
        if (current) unmount();
        return;
      }
      // 같은 문서 안에서 홈 ↔ 분야 화면이 바뀌면(뉴스 앱 새 틀) 그 화면에 맞는 칸으로 다시 만든다.
      const pageNow = document.body.getAttribute('data-page') || '';
      const mounted = current && current.box.isConnected && current.box.dataset.epKey === kind + ':' + date && current.box.dataset.pageCat === pageNow;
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
      const published = localCfg.episodes && localCfg.episodes[date];
      let cfg = null;
      failed = false;
      try {
        if (published && published.date === date) {
          const episode = Object.assign({}, published, { audio: new URL(published.audio, appRoot).href });
          cfg = { kind, episode };
        } else if (listenBase) {
          // 답이 없는 연결에서 '확인 중'에 멈추지 않게 8초에서 끊는다.
          const stop = new AbortController(), limit = setTimeout(() => stop.abort(), 8000);
          try {
            const response = await fetch(listenBase + '/' + kind + '/' + date + '.json', { cache: 'no-cache', signal: stop.signal });
            if (response.ok) cfg = await response.json();
          } finally { clearTimeout(limit); }
        }
      } catch (_) { failed = true; /* The bundled legacy episode is available when the feed is offline. */ }
      if (version !== requestVersion) return;
      pendingDate = null;
      if (date !== dateFromPage()) return;
      if (!cfg || !cfg.episode || cfg.episode.date !== date) cfg = localCfg;
      settled = date;
      if (cfg.episode && cfg.episode.date === date) mount(Object.assign({ kind }, cfg));
      else { emptyDate = date; announce(); }
      again();
    }
    /* 오늘 음원은 글보다 늦게 올라온다. 화면을 보고 있는 동안 3분마다, 그리고 앱으로 돌아올 때 스스로 다시 확인한다(묻는 것은 작은 목차 파일 하나).
       지난 날짜는 다시 묻지 않는다. 연결 실패는 날짜와 관계없이 다시 본다. */
    let againTimer = null, lastAsk = 0;
    const kst = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    const missing = () => emptyDate && emptyDate === dateFromPage() && (failed || emptyDate === kst());
    function ask() { if (!missing() || document.hidden || navigator.onLine === false || Date.now() - lastAsk < 20000) return again(); lastAsk = Date.now(); emptyDate = null; run(); }
    function again() { clearTimeout(againTimer); if (missing()) againTimer = setTimeout(ask, 180000); }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) ask(); });
    window.addEventListener('online', ask);
    const run = () => { clearTimeout(timer); timer = setTimeout(loadForPage, 30); };
    const observe = (el) => { if (el) new MutationObserver(run).observe(el, { childList: true, subtree: false }); };
    window.DdangListen.retry = () => { emptyDate = null; run(); };
    document.addEventListener('ddang-listen-free', run);
    run();
    setTimeout(run, 80);
    observe(document.getElementById('content'));
    observe(document.getElementById('app'));
    observe(document.getElementById('main'));
    window.addEventListener('hashchange', () => { if (!window.BriefingHome) openTarget(hashId()); });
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
